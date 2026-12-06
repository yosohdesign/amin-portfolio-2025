// Which passages of each case study belong to which tag.
// Each pattern was picked by reading the case text: a sentence or bullet that
// matches one of a tag's patterns is highlighted when that tag is selected.
export const TAG_PATTERNS: Record<string, Record<string, RegExp>> = {
  'Engaging health tracking': {
    'Behavioral design': /behavior|motivat|habit|burden|streak|rewarding|repetitive/i,
    'Healthcare UX': /dialysis|renal|clinician|healthcare|nurse|safe intake|patient care/i,
    Gamification: /gamification|streak/i,
    Accessibility: /accessibility|elderly|digital literacy|contrast/i,
    'Remote testing': /remote|nurse-facilitated|usability testing|feedback sessions/i,
    'Design systems': /design system|consistency/i,
  },
  'Smarter customer portal': {
    'Design sprint': /sprint/i,
    'B2B UX': /portal|spare parts|after-sales|customers? (?:faced|struggled|rely)|relationship with customers/i,
    'Service design': /service|support/i,
    'Stakeholder workshops': /stakeholder|facilitat|workshop/i,
    'Concept design': /concept|PoC\b|hypothes|MVP|prototyp/i,
    'Enterprise UX': /global leader|technical and regulated|compliance|traceability|production pipeline|scalable/i,
  },
  'Tool rentals made digital': {
    'Rental platform': /rental|booking|book tools/i,
    'Staff interface': /staff/i,
    'Rapid prototyping': /hi-fi|prototyp|within days|fast feedback|quickly|tight timelines/i,
    'Multi-stakeholder': /stakeholder|product managers/i,
    'E-commerce': /online|add-on sales|KPI|customer booking|rental volume/i,
    'Service design': /service|in-store|store processes|journey|pilot/i,
  },
  'Simplifying energy reports': {
    'Data visualization': /report|breakdown|scannable|overviews?\b|clear(?:er)?,? /i,
    'Financial UX': /invoice|reconcil|purchase outcome|energy trad|electricity/i,
    'Domain research': /domain|research/i,
    'User stories': /user stor|interview/i,
    'Technical design': /wireframe|modular|structure|engineers|requirements/i,
    'B2B analytics': /analys|portfolio report|tracking purchase|compare/i,
  },
}

// A sentence ends at . ! or ? followed by a capital letter or the end of the
// text, so abbreviations such as "e.g." stay inside their sentence.
const SENTENCE = /(?:[^.!?]|[.!?](?!["”]?\s+[A-Z"“•]|["”]?\s*$))+(?:[.!?]+["”]?)?/g

/** Ranges covering every sentence or bullet in `root` that matches `pattern`. */
export function findTagRanges(root: HTMLElement, pattern: RegExp): Range[] {
  const ranges: Range[] = []
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  let node: Node | null
  while ((node = walker.nextNode())) {
    const text = node.textContent ?? ''
    if (!pattern.test(text)) continue
    for (const m of Array.from(text.matchAll(SENTENCE))) {
      const sentence = m[0]
      if (!pattern.test(sentence)) continue
      const lead = sentence.length - sentence.trimStart().length
      const trail = sentence.length - sentence.trimEnd().length
      let start = (m.index ?? 0) + lead
      const end = (m.index ?? 0) + sentence.length - trail
      if (text[start] === '•') start = Math.min(end, start + 1 + (text.slice(start + 1).length - text.slice(start + 1).trimStart().length))
      if (end <= start) continue
      const r = document.createRange()
      r.setStart(node, start)
      r.setEnd(node, end)
      // Skip copies that are hidden at this screen size.
      if (r.getClientRects().length === 0) continue
      ranges.push(r)
    }
  }
  return ranges
}
