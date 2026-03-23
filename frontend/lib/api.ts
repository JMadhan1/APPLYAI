// On Vercel: NEXT_PUBLIC_API_URL is '' (relative), so /api/* hits the same domain.
// Locally:   NEXT_PUBLIC_API_URL is 'http://localhost:8000' (set in .env.local).
const API_URL =
  process.env.NEXT_PUBLIC_API_URL !== undefined
    ? process.env.NEXT_PUBLIC_API_URL
    : 'http://localhost:8000'


// ---------------------------------------------------------------------------
// Dynamic user identity — stored in localStorage
// ---------------------------------------------------------------------------

export function getUserId(): string {
  if (typeof window === 'undefined') return 'demo_user'
  return localStorage.getItem('applyai_user') || 'demo_user'
}

export function setUserId(name: string): void {
  if (typeof window === 'undefined') return
  const normalized = name.trim().toLowerCase().replace(/\s+/g, '_') || 'demo_user'
  localStorage.setItem('applyai_user', normalized)
}

export function hasUserId(): boolean {
  if (typeof window === 'undefined') return true
  return !!localStorage.getItem('applyai_user')
}

// Keep for backward-compat (seed.py, legacy code)
export const USER_ID = 'demo_user'

// ---------------------------------------------------------------------------
// Base fetch — attaches x-user-id header on every request
// ---------------------------------------------------------------------------

async function apiFetch(path: string, opts?: RequestInit) {
  const userId = getUserId()
  const res = await fetch(`${API_URL}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      'x-user-id': userId,
    },
    ...opts,
    // opts.headers override content-type but we keep x-user-id
    ...(opts?.headers ? { headers: { 'Content-Type': 'application/json', 'x-user-id': userId, ...(opts.headers as Record<string, string>) } } : {}),
  })
  if (!res.ok) {
    const err = await res.text()
    throw new Error(err || `HTTP ${res.status}`)
  }
  return res.json()
}

// ---------------------------------------------------------------------------
// Health check
// ---------------------------------------------------------------------------

export async function checkHealth(): Promise<boolean> {
  try {
    const res = await fetch(`${API_URL}/api/health`, { method: 'GET' })
    return res.ok
  } catch {
    return false
  }
}

// ---------------------------------------------------------------------------
// Application APIs
// ---------------------------------------------------------------------------

export async function createApplication(data: {
  company: string
  role: string
  jd_text: string
  notes?: string
  apply_lag_days?: number
}) {
  return apiFetch('/api/application/new', {
    method: 'POST',
    body: JSON.stringify({ user_id: getUserId(), ...data }),
  })
}

export async function previewApplication(data: {
  company: string
  role: string
  jd_text: string
}) {
  return apiFetch('/api/application/preview', {
    method: 'POST',
    body: JSON.stringify({ user_id: getUserId(), ...data }),
  })
}

export async function updateOutcome(
  applicationId: string,
  data: { status: string; days_to_response?: number }
) {
  return apiFetch(`/api/application/${applicationId}/outcome`, {
    method: 'POST',
    body: JSON.stringify({ user_id: getUserId(), ...data }),
  })
}

export async function listApplications() {
  return apiFetch(`/api/applications/${getUserId()}`)
}

export async function getApplication(applicationId: string) {
  return apiFetch(`/api/application/${applicationId}`)
}

// ---------------------------------------------------------------------------
// Intelligence APIs
// ---------------------------------------------------------------------------

export async function getIntelligenceReport() {
  return apiFetch(`/api/intelligence/${getUserId()}`)
}

// ---------------------------------------------------------------------------
// Cover Letter APIs
// ---------------------------------------------------------------------------

export async function generateCoverLetter(data: {
  company: string
  role: string
  jd_text: string
}) {
  return apiFetch('/api/coverletter/generate', {
    method: 'POST',
    body: JSON.stringify({ user_id: getUserId(), ...data }),
  })
}

// ---------------------------------------------------------------------------
// Chat API — free-form Q&A grounded in memory
// ---------------------------------------------------------------------------

export async function chatWithAgent(question: string) {
  return apiFetch('/api/chat', {
    method: 'POST',
    body: JSON.stringify({ user_id: getUserId(), question }),
  })
}

// ---------------------------------------------------------------------------
// Memory Streams
// ---------------------------------------------------------------------------

export async function getMemoryStreams() {
  return apiFetch(`/api/memory/streams/${getUserId()}`)
}

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type ApplicationStatus = 'pending' | 'no_response' | 'rejected' | 'interview' | 'offer'

export interface Application {
  application_id: string
  company_name: string
  role: string
  apply_date: string
  company_type: string
  cover_letter_angle: string
  response_status: ApplicationStatus
  days_to_response: number | null
  agent_confidence: number
  jd_signals: string[]
  notes: string
}

export interface Pattern {
  insight: string
  evidence_count: number
  response_rate: number
  example: string
}

export interface AgentCorrection {
  session: string
  what_i_got_wrong: string
  lesson: string
  confidence_change: number
}

export interface ActionItem {
  action: string
  evidence: string
  priority: number
}

export interface IntelligenceReport {
  report: {
    whats_working: Pattern[]
    whats_not_working: Pattern[]
    agent_corrections: AgentCorrection[]
    action_items: ActionItem[]
    response_rate_by_angle: Record<string, number>
    response_rate_by_timing: Record<string, number>
    response_rate_by_company_type: Record<string, number>
    overall_response_rate: number
    total_applications: number
    summary: string
  }
  action_items: ActionItem[]
  summary: string
  overall_response_rate: number
  total_applications: number
}

export const STATUS_CONFIG: Record<ApplicationStatus, { label: string; color: string; bg: string }> = {
  pending:     { label: 'Pending',     color: 'text-yellow-300', bg: 'bg-yellow-900/40' },
  no_response: { label: 'No Response', color: 'text-gray-400',   bg: 'bg-gray-800'      },
  rejected:    { label: 'Rejected',    color: 'text-red-300',    bg: 'bg-red-900/40'    },
  interview:   { label: 'Interview',   color: 'text-green-300',  bg: 'bg-green-900/40'  },
  offer:       { label: 'Offer!',      color: 'text-emerald-300',bg: 'bg-emerald-900/40'},
}

// ---------------------------------------------------------------------------
// Utility: "3 days ago" formatter
// ---------------------------------------------------------------------------

export function timeAgo(iso: string): string {
  try {
    const diff = Date.now() - new Date(iso).getTime()
    const mins  = Math.floor(diff / 60_000)
    const hours = Math.floor(diff / 3_600_000)
    const days  = Math.floor(diff / 86_400_000)
    if (mins < 1)    return 'just now'
    if (mins < 60)   return `${mins}m ago`
    if (hours < 24)  return `${hours}h ago`
    if (days < 30)   return `${days}d ago`
    return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
  } catch {
    return ''
  }
}
