export type FitLevel = 'strong' | 'good' | 'stretch' | 'exploratory'

export interface RoleMatchResult {
  fit: FitLevel
  roleTitle: string
  headline: string
  summary: string
  strengths: string[]
  project: { title: string; reason: string }
  gaps: string[]
  nextStep: string
}

export type RoleMatchError = 'unavailable' | 'quota' | 'rate_limited' | 'too_short' | 'not_a_job_ad' | 'bad_request' | 'network'
