'use client'

import { useState, useEffect } from 'react'
import { useRouter, useParams } from 'next/navigation'
import { updateOutcome, getApplication, STATUS_CONFIG, timeAgo, type ApplicationStatus } from '@/lib/api'
import toast from 'react-hot-toast'

const OUTCOME_OPTIONS: {
  status: ApplicationStatus
  icon: string
  label: string
  desc: string
  color: string
  activeBg: string
}[] = [
  { status: 'no_response', icon: '✉️', label: 'No Response',  desc: 'Heard nothing back',    color: 'text-gray-300',    activeBg: 'bg-gray-800/80 border-gray-500' },
  { status: 'rejected',    icon: '✗',  label: 'Rejected',     desc: 'Got a rejection',       color: 'text-red-300',     activeBg: 'bg-red-950/60 border-red-600' },
  { status: 'interview',   icon: '📅', label: 'Interview',    desc: 'Called for an interview',color: 'text-emerald-300', activeBg: 'bg-emerald-950/60 border-emerald-600' },
  { status: 'offer',       icon: '🎉', label: 'Offer!',       desc: 'Received an offer',     color: 'text-green-300',   activeBg: 'bg-green-950/60 border-green-500' },
]

// ─── Animated "Agent Learning" screen ─────────────────────────────────────

type LearningStep = 'hidden' | 'active' | 'done'

const LEARNING_STEPS = [
  { icon: '📋', stream: 'Stream 1', text: 'Storing outcome in applications memory…', done: 'Outcome stored' },
  { icon: '🤔', stream: 'Stream 2', text: 'Evaluating my own recommendation quality…', done: 'Self-reflection written' },
  { icon: '📊', stream: 'Stream 3', text: 'Checking for new patterns…', done: 'Pattern analysis complete' },
]

function AgentLearningScreen({ outcome }: { outcome: ApplicationStatus }) {
  const [states, setStates] = useState<LearningStep[]>(['active', 'hidden', 'hidden'])

  useEffect(() => {
    const timers = [
      setTimeout(() => setStates(['done', 'active', 'hidden']), 1200),
      setTimeout(() => setStates(['done', 'done', 'active']), 2400),
    ]
    return () => timers.forEach(clearTimeout)
  }, [])

  const isPositive = outcome === 'interview' || outcome === 'offer'
  const outcomeLabel: Record<ApplicationStatus, string> = {
    interview:   '📅 Interview received',
    offer:       '🎉 Offer received',
    rejected:    '✗ Rejection',
    no_response: '✉️ No response',
    pending:     '⏳ Pending',
  }
  const outcomeLabelStr = outcomeLabel[outcome]

  return (
    <div className="max-w-md mx-auto py-16 animate-fade-in">
      <div className="text-center mb-10">
        <div className={`w-16 h-16 rounded-2xl flex items-center justify-center text-3xl mx-auto mb-4 border ${
          isPositive
            ? 'bg-emerald-500/10 border-emerald-500/20'
            : 'bg-violet-500/10 border-violet-500/20'
        }`}>
          {isPositive ? '🚀' : '🧠'}
        </div>
        <h2 className="text-xl font-bold text-white">Agent is processing…</h2>
        <div className={`inline-flex items-center gap-2 mt-2 px-3 py-1 rounded-full text-xs font-medium border ${
          isPositive
            ? 'bg-emerald-950/40 border-emerald-700/40 text-emerald-300'
            : 'bg-gray-800/60 border-gray-600/40 text-gray-300'
        }`}>
          {outcomeLabelStr}
        </div>
        <p className="text-gray-500 text-sm mt-3">
          {isPositive
            ? 'The agent is updating its strategy with what worked'
            : 'The agent is learning from this to improve its next recommendation'}
        </p>
      </div>

      <div className="space-y-3">
        {LEARNING_STEPS.map((s, i) => {
          const state = states[i]
          if (state === 'hidden') return null
          return (
            <div
              key={i}
              className="flex items-center gap-4 p-4 rounded-xl border transition-all duration-500 animate-fade-in"
              style={{
                background: state === 'done' ? 'rgba(139,92,246,0.05)' : 'rgba(139,92,246,0.08)',
                borderColor: state === 'done' ? 'rgba(139,92,246,0.2)' : 'rgba(139,92,246,0.3)',
              }}
            >
              <span className="text-xl shrink-0">{s.icon}</span>
              <div className="flex-1 min-w-0">
                <p className="text-[10px] font-semibold uppercase tracking-widest text-gray-600 mb-0.5">{s.stream}</p>
                <p className={`text-sm font-medium ${state === 'done' ? 'text-gray-400' : 'text-white'}`}>
                  {state === 'done' ? s.done : s.text}
                </p>
              </div>
              {state === 'done' ? (
                <div className="w-6 h-6 rounded-full bg-violet-900/60 border border-violet-700/50 flex items-center justify-center shrink-0">
                  <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" className="text-violet-400">
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                </div>
              ) : (
                <div className="w-6 h-6 rounded-full border-2 border-violet-500 border-t-transparent animate-spin shrink-0" />
              )}
            </div>
          )
        })}
      </div>

      <p className="text-center text-xs text-gray-700 mt-8">
        {isPositive
          ? 'What worked is being locked into memory to guide future applications'
          : 'Every rejection makes the agent smarter — your loss is its lesson'}
      </p>
    </div>
  )
}

// ─── Main ──────────────────────────────────────────────────────────────────

export default function OutcomePage() {
  const router = useRouter()
  const { id } = useParams() as { id: string }
  const [status, setStatus] = useState<ApplicationStatus>('no_response')
  const [days, setDays] = useState('')
  const [loading, setLoading] = useState(false)
  const [processing, setProcessing] = useState(false)
  const [result, setResult] = useState<any>(null)
  const [appDetails, setAppDetails] = useState<any>(null)

  useEffect(() => {
    document.title = 'Update Outcome — ApplyAI'
    getApplication(id)
      .then(setAppDetails)
      .catch(() => {})
  }, [id])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setProcessing(true)
    try {
      const res = await updateOutcome(id, {
        status,
        days_to_response: days ? parseInt(days) : undefined,
      })
      // Keep the animation visible for a moment before showing result
      setTimeout(() => {
        setResult(res)
        setProcessing(false)
        toast.success('Memory updated ✓ Agent reflection stored in Stream 2')
      }, 3200)
    } catch (err: any) {
      toast.error(err.message || 'Failed to update outcome')
      setLoading(false)
      setProcessing(false)
    }
  }

  // ── Processing animation ────────────────────────────────────────────────
  if (processing) return <AgentLearningScreen outcome={status} />

  // ── Result view ─────────────────────────────────────────────────────────
  if (result) {
    const isPositive = status === 'interview' || status === 'offer'
    return (
      <div className="max-w-xl mx-auto space-y-5 animate-fade-in">

        {/* Header */}
        <div className="flex items-center gap-3">
          <div className={`w-10 h-10 rounded-xl flex items-center justify-center text-xl border ${
            isPositive
              ? 'bg-emerald-900/50 border-emerald-700/40'
              : 'bg-violet-900/50 border-violet-700/40'
          }`}>
            {isPositive ? '🚀' : '🧠'}
          </div>
          <div>
            <h1 className="text-xl font-bold text-white">
              {isPositive ? 'Agent strategy reinforced' : 'Agent self-reflection stored'}
            </h1>
            <p className="text-gray-500 text-sm">Stream 2 updated with new lesson</p>
          </div>
        </div>

        {/* Application context */}
        {(result.company_name || appDetails) && (
          <div className="card py-3 px-4 flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-[#1e1e30] border border-white/[0.06] flex items-center justify-center text-sm font-bold text-gray-400 shrink-0">
              {(result.company_name || appDetails?.company_name || '?').slice(0, 1).toUpperCase()}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-white truncate">
                {result.company_name || appDetails?.company_name || 'Unknown'}
              </p>
              <p className="text-xs text-gray-500 truncate">{appDetails?.role || ''}</p>
            </div>
            <span className={`text-xs font-medium px-2.5 py-1 rounded-full border ${
              isPositive
                ? 'bg-emerald-900/40 text-emerald-300 border-emerald-700/40'
                : status === 'rejected'
                ? 'bg-red-900/40 text-red-300 border-red-700/40'
                : 'bg-gray-800/60 text-gray-300 border-gray-600/40'
            }`}>
              {STATUS_CONFIG[status]?.label}
            </span>
          </div>
        )}

        {/* Lesson learned */}
        <div className="card border border-violet-800/40 bg-violet-950/10 space-y-2">
          <div className="flex items-center gap-2">
            <span className="text-violet-400 text-sm">🤔</span>
            <p className="section-header text-violet-400/80">Lesson Stored in Stream 2</p>
          </div>
          <p className="text-white leading-relaxed">{result.lesson_learned}</p>
        </div>

        {/* Agent self-assessment */}
        <div className="card space-y-3">
          <p className="section-header">Agent Self-Assessment</p>
          <div className="flex items-center gap-2 flex-wrap">
            <span className={`text-xs font-medium px-3 py-1.5 rounded-full border ${
              result.was_correct
                ? 'bg-emerald-900/40 text-emerald-300 border-emerald-700/40'
                : 'bg-red-900/40 text-red-300 border-red-700/40'
            }`}>
              {result.was_correct ? '✓ Recommendation was sound' : '✗ Agent recommendation missed'}
            </span>
            {result.agent_confidence_change !== 0 && (
              <span className={`text-xs font-medium px-3 py-1.5 rounded-full border ${
                result.agent_confidence_change < 0
                  ? 'bg-amber-900/40 text-amber-300 border-amber-700/40'
                  : 'bg-brand-900/40 text-brand-300 border-brand-700/40'
              }`}>
                Confidence {result.agent_confidence_change > 0 ? '+' : ''}{result.agent_confidence_change} for next similar role
              </span>
            )}
          </div>
          {result.where_i_was_wrong && result.where_i_was_wrong !== 'recommendation was sound' && (
            <div className="p-3 bg-red-950/20 border border-red-900/40 rounded-lg">
              <p className="text-xs text-red-400">
                <span className="font-semibold text-red-300">Was wrong about: </span>
                {result.where_i_was_wrong}
              </p>
            </div>
          )}
        </div>

        {/* Pattern discovered */}
        {result.pattern_discovered && (
          <div className="card border border-emerald-800/40 bg-emerald-950/10 space-y-2">
            <div className="flex items-center gap-2">
              <span className="text-emerald-400 text-sm">✨</span>
              <p className="section-header text-emerald-400/80">New Pattern Stored in Stream 3</p>
            </div>
            <p className="text-sm text-gray-300">{result.pattern_discovered.pattern_description}</p>
            {result.pattern_discovered.action && (
              <p className="text-xs text-gray-500">
                <span className="text-emerald-500">Action: </span>{result.pattern_discovered.action}
              </p>
            )}
          </div>
        )}

        {/* Stream update summary */}
        <div className="rounded-xl border border-white/[0.05] bg-white/[0.02] p-4">
          <p className="text-[10px] font-semibold text-gray-600 uppercase tracking-widest mb-3">Streams Updated</p>
          <div className="flex items-center gap-4">
            {[
              { stream: 'Stream 1', label: 'Outcome stored', done: true, color: 'text-brand-400' },
              { stream: 'Stream 2', label: 'Lesson written', done: true, color: 'text-violet-400' },
              { stream: 'Stream 3', label: result.pattern_discovered ? 'Pattern added' : 'Patterns checked', done: true, color: 'text-emerald-400' },
            ].map((s) => (
              <div key={s.stream} className="flex-1 text-center">
                <div className={`text-[10px] font-bold uppercase tracking-widest ${s.color} mb-1`}>{s.stream}</div>
                <div className={`text-[10px] text-gray-600`}>{s.label}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="flex gap-3">
          <button onClick={() => router.push('/intelligence')} className="btn-secondary flex-1 py-2.5">
            Intelligence Report
          </button>
          <button onClick={() => router.push('/')} className="btn-primary flex-1 py-2.5">
            Back to Dashboard
          </button>
        </div>
      </div>
    )
  }

  // ── Form view ───────────────────────────────────────────────────────────
  return (
    <div className="max-w-lg mx-auto animate-fade-in">
      <div className="mb-6">
        <button
          onClick={() => router.back()}
          className="flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-300 transition-colors mb-4"
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <polyline points="15 18 9 12 15 6" />
          </svg>
          Back
        </button>
        <h1 className="page-title">Record Outcome</h1>
        <p className="page-subtitle">
          Triggers agent self-reflection → stores lesson in Stream 2 → extracts patterns into Stream 3.
        </p>

        {appDetails ? (
          <div className="mt-4 p-4 bg-[#1e1e30] border border-white/[0.07] rounded-xl">
            <p className="text-sm font-semibold text-white">{appDetails.company_name}</p>
            <p className="text-xs text-gray-400 mt-0.5">{appDetails.role}</p>
            {appDetails.cover_letter_angle && (
              <p className="text-xs text-gray-600 mt-1">
                Angle used: <span className="text-gray-500">{appDetails.cover_letter_angle}</span>
              </p>
            )}
            <p className="text-xs text-gray-700 mt-0.5">Applied {timeAgo(appDetails.apply_date)}</p>
          </div>
        ) : (
          <p className="text-xs text-gray-700 mt-2 font-mono">ID: {id}</p>
        )}
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">
        <div className="card space-y-4">
          <label className="block text-xs text-gray-500 font-medium uppercase tracking-wider">What happened?</label>
          <div className="grid grid-cols-2 gap-2">
            {OUTCOME_OPTIONS.map((opt) => (
              <button
                key={opt.status}
                type="button"
                onClick={() => setStatus(opt.status)}
                className={`flex flex-col items-center gap-1.5 p-4 rounded-xl border-2 transition-all ${
                  status === opt.status
                    ? opt.activeBg
                    : 'bg-[#1e1e30] border-white/[0.07] hover:border-white/[0.14]'
                }`}
              >
                <span className="text-2xl">{opt.icon}</span>
                <span className={`text-sm font-semibold ${status === opt.status ? opt.color : 'text-gray-400'}`}>
                  {opt.label}
                </span>
                <span className="text-[10px] text-gray-600">{opt.desc}</span>
              </button>
            ))}
          </div>

          {status !== 'no_response' && (
            <div>
              <label className="block text-xs text-gray-500 mb-1.5 font-medium uppercase tracking-wider">
                Days to response{' '}
                <span className="text-gray-700 normal-case font-normal tracking-normal">(optional)</span>
              </label>
              <input
                className="input"
                type="number"
                min="1"
                placeholder="e.g. 5"
                value={days}
                onChange={(e) => setDays(e.target.value)}
              />
            </div>
          )}
        </div>

        {/* Info card */}
        <div className="rounded-xl border border-violet-900/40 bg-violet-950/10 p-4">
          <p className="text-xs font-semibold text-violet-300 mb-2">What the agent does with this</p>
          <div className="space-y-1.5">
            {[
              '🤔 Stream 2 — Evaluates whether its own recommendation was correct',
              '📋 Stream 1 — Updates your application with the real outcome',
              '📊 Stream 3 — Checks if a new pattern can be extracted',
            ].map((line) => (
              <p key={line} className="text-xs text-violet-400/70">{line}</p>
            ))}
          </div>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="btn-primary w-full py-3.5 text-base font-semibold"
        >
          {loading ? (
            <span className="flex items-center justify-center gap-2">
              <span className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent" />
              Agent reflecting…
            </span>
          ) : (
            'Update & Trigger Agent Reflection'
          )}
        </button>
      </form>
    </div>
  )
}
