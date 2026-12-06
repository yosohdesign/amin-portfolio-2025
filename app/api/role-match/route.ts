import { NextResponse } from 'next/server'
import profile from '@/profile.json'
import type { RoleMatchResult, FitLevel } from '@/lib/role-match-types'

// Runs on the server only. The API key never reaches the browser.
// GOOGLE_GEMINI_API_KEY is preferred; the old NEXT_PUBLIC_ name is read as a
// fallback so the site keeps working until the variable is renamed in Vercel.
const API_KEY =
  process.env.GOOGLE_GEMINI_API_KEY || process.env.NEXT_PUBLIC_GOOGLE_GEMINI_API_KEY || ''

// Current Gemini Flash models (the 1.5 models this used before are shut down).
// Tried in order. Flash gives the best answers but is sometimes overloaded
// (503) or very slow; Flash-Lite is quick and rarely busy, so it is the
// fallback. Each try has its own time limit, and the whole call stays under
// the function's limit. (2.5 Flash is closed to new API users.)
const MODELS: { id: string; timeoutMs: number }[] = [
  { id: 'gemini-3.8-flash', timeoutMs: 14000 },
  { id: 'gemini-3.5-flash-lite', timeoutMs: 12000 },
  { id: 'gemini-3.1-flash-lite', timeoutMs: 12000 },
  { id: 'gemini-3.6-flash', timeoutMs: 14000 },
]
const TOTAL_BUDGET_MS = 50000
// Allow time for the model on Vercel (the default limit can cut a slow call off).
export const maxDuration = 60

const MAX_AD_CHARS = 12000
const MIN_AD_CHARS = 250

// Best-effort per-instance rate limit so the key's quota can't be drained by one visitor.
const WINDOW_MS = 60 * 60 * 1000
const MAX_PER_WINDOW = 8
const hits = new Map<string, number[]>()

function rateLimited(ip: string) {
  const now = Date.now()
  const recent = (hits.get(ip) || []).filter((t) => now - t < WINDOW_MS)
  recent.push(now)
  hits.set(ip, recent)
  return recent.length > MAX_PER_WINDOW
}

// What the model may know about Amin: experiences, projects and his own rules.
// Phone number and email are left out on purpose.
function candidateFacts() {
  const p = profile as any
  return {
    name: p.personalInfo?.name,
    title: p.personalInfo?.title,
    summary: p.personalInfo?.summary,
    location: p.personalInfo?.location,
    languages: p.languages,
    education: p.education,
    experiences: p.experiences,
    projects: p.projects,
    experienceType: p.experienceType,
  }
}

function buildPrompt(jobAd: string) {
  const p = profile as any
  return `You write a short first-person "role match" note on the portfolio of ${p.personalInfo?.name}, a ${p.personalInfo?.title}. A recruiter or hiring manager has pasted a job ad and wants an honest read on how well he fits.

CANDIDATE FACTS (the ONLY facts you may use about the candidate):
${JSON.stringify(candidateFacts())}

VOICE AND RULES (written by the candidate):
${JSON.stringify({
  tone: { voice: p.tone?.voice, style: p.tone?.style, principles: p.tone?.principles, guardrails: p.tone?.guardrails },
  location_responses: p.tone?.location_responses,
  rules: p.rules,
  fit_policy: p.fit_policy,
  consulting_policy: p.consulting_policy,
  communication_style: p.communication_style,
  evidence_style: p.evidence_style,
})}

JOB AD:
"""
${jobAd}
"""

HOW TO ANSWER
- First decide if the text is really a job ad or role description for a design/product/UX-adjacent role. If it is not a job ad at all, set is_job_ad=false and leave the other fields short.
- fit: one of strong, good, stretch, exploratory. Be honest: a role that needs skills, seniority or a domain the facts do not show is not "strong".
- Keep everything short and easy to skim. A recruiter should get it in 20 seconds.
- headline: one sentence, max 14 words, first person, in the candidate's tone. No hype.
- summary: 2 sentences, max 45 words in total, first person. Quote the ad once (max 6 words, wrapped as **"quote"**) and tie it to a named experience or project from the facts.
- strengths: exactly 3 items. Each item is "**Short label** – one short sentence", max 16 words, tied to something in the facts.
- project_id: the id of the ONE project from the facts that is the best evidence, and project_reason: one sentence, max 18 words, on why.
- gaps: 0-2 honest gaps, max 16 words each (missing skills, domain, seniority, location or on-site requirements vs his remote preference). Never invent experience to close a gap.
- next_step: one inviting closing line in his voice, max 16 words (an invitation, not an application). Use the consulting phrasing if the ad is a consulting/contract role.
- Never claim tools, domains, employers, years or results that are not in the facts. Do not use phrases from rules.ban_phrases or tone.guardrails.avoid.
- Write in the same language as the job ad (English or Swedish).`
}

const schema = {
  type: 'OBJECT',
  properties: {
    is_job_ad: { type: 'BOOLEAN' },
    fit: { type: 'STRING', enum: ['strong', 'good', 'stretch', 'exploratory'] },
    role_title: { type: 'STRING' },
    headline: { type: 'STRING' },
    summary: { type: 'STRING' },
    strengths: { type: 'ARRAY', items: { type: 'STRING' } },
    project_id: { type: 'STRING' },
    project_reason: { type: 'STRING' },
    gaps: { type: 'ARRAY', items: { type: 'STRING' } },
    next_step: { type: 'STRING' },
  },
  required: ['is_job_ad', 'fit', 'headline', 'summary', 'strengths', 'project_id', 'project_reason', 'next_step'],
}

async function callGemini(model: string, prompt: string, timeoutMs: number) {
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': API_KEY },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: {
          maxOutputTokens: 4096,
          responseMimeType: 'application/json',
          responseSchema: schema,
          // Gemini 3 thinks at "high" by default, which made answers take many
          // seconds. This task is short and grounded, so low thinking is enough.
          // Gemini 3 should keep its default temperature (1.0).
          ...(model.startsWith('gemini-3')
            ? { thinkingConfig: { thinkingLevel: 'low' } }
            : { temperature: 0.4, thinkingConfig: { thinkingBudget: 0 } }),
        },
      }),
      signal: AbortSignal.timeout(timeoutMs),
    }
  )
  if (!res.ok) {
    const body = await res.text().catch(() => '')
    const err: any = new Error(`Gemini ${model} ${res.status}: ${body.slice(0, 300)}`)
    err.status = res.status
    throw err
  }
  const data = await res.json()
  const cand = data?.candidates?.[0]
  const text = cand?.content?.parts?.filter((p: any) => !p.thought).map((p: any) => p.text || '').join('') || ''
  try {
    return JSON.parse(text)
  } catch {
    const err: any = new Error(`Gemini ${model} unparsable (finish: ${cand?.finishReason || 'none'})`)
    err.status = 502
    throw err
  }
}

export async function POST(req: Request) {
  if (!API_KEY) {
    return NextResponse.json({ error: 'unavailable' }, { status: 503 })
  }

  const ip = (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'unknown'
  if (rateLimited(ip)) {
    return NextResponse.json({ error: 'rate_limited' }, { status: 429 })
  }

  let jobAd = ''
  try {
    const body = await req.json()
    jobAd = String(body?.jobAd || '').trim()
  } catch {
    return NextResponse.json({ error: 'bad_request' }, { status: 400 })
  }

  if (jobAd.length < MIN_AD_CHARS) {
    return NextResponse.json({ error: 'too_short' }, { status: 422 })
  }
  jobAd = jobAd.slice(0, MAX_AD_CHARS)

  const prompt = buildPrompt(jobAd)
  let raw: any = null
  let lastError: any = null
  const attempts: { model: string; status: number | string; ms: number; info?: string }[] = []
  const started = Date.now()
  for (const { id: model, timeoutMs } of MODELS) {
    const left = TOTAL_BUDGET_MS - (Date.now() - started)
    if (left < 3000) break
    const t0 = Date.now()
    try {
      raw = await callGemini(model, prompt, Math.min(timeoutMs, left))
      attempts.push({ model, status: 200, ms: Date.now() - t0 })
      break
    } catch (e: any) {
      lastError = e
      attempts.push({ model, status: e?.status ?? e?.name ?? 'error', ms: Date.now() - t0, info: String(e?.message || '').slice(0, 160) })
      console.error('[role-match]', e?.message)
      // Auth problems won't be fixed by another model.
      if (e?.status === 401 || e?.status === 403) break
    }
  }

  if (!raw) {
    const quota = lastError?.status === 429
    // `attempts` holds only model names, HTTP codes, timings and Google's short
    // error text, so problems can be diagnosed from the browser's network tab.
    return NextResponse.json({ error: quota ? 'quota' : 'unavailable', attempts }, { status: 503 })
  }

  if (raw.is_job_ad === false) {
    return NextResponse.json({ error: 'not_a_job_ad' }, { status: 422 })
  }

  const projects = ((profile as any).projects || []) as any[]
  const project = projects.find((p) => p.id === raw.project_id) || projects[0]
  const fit: FitLevel = ['strong', 'good', 'stretch', 'exploratory'].includes(raw.fit) ? raw.fit : 'good'

  const result: RoleMatchResult = {
    fit,
    roleTitle: typeof raw.role_title === 'string' ? raw.role_title.slice(0, 120) : '',
    headline: String(raw.headline || ''),
    summary: String(raw.summary || ''),
    strengths: (Array.isArray(raw.strengths) ? raw.strengths : []).slice(0, 3).map(String),
    project: { title: project?.title || '', reason: String(raw.project_reason || '') },
    gaps: (Array.isArray(raw.gaps) ? raw.gaps : []).slice(0, 2).map(String),
    nextStep: String(raw.next_step || ''),
  }

  return NextResponse.json(result)
}
