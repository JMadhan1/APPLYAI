'use client'

import { useState, useEffect, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { createApplication } from '@/lib/api'
import toast from 'react-hot-toast'

type Step = 'form' | 'loading' | 'result'
type ResultTab = 'recommendation' | 'analysis' | 'draft'
type StepState = 'hidden' | 'active' | 'done'

// ─── Animated Loading Screen ───────────────────────────────────────────────

const LOADING_STEPS = [
  { icon: '📋', stream: 'Stream 1', text: 'Recalling past applications…', done: 'Past applications recalled' },
  { icon: '🤔', stream: 'Stream 2', text: 'Reviewing agent self-corrections…', done: 'Lessons applied' },
  { icon: '📊', stream: 'Stream 3', text: 'Matching discovered patterns…', done: 'Patterns matched' },
  { icon: '✨', stream: null,       text: 'Generating tailored recommendation…', done: 'Recommendation ready' },
]

function AnimatedLoader() {
  const [states, setStates] = useState<StepState[]>(['active', 'hidden', 'hidden', 'hidden'])

  useEffect(() => {
    const timers = [
      setTimeout(() => setStates(['done', 'active', 'hidden', 'hidden']), 1400),
      setTimeout(() => setStates(['done', 'done', 'active', 'hidden']), 2600),
      setTimeout(() => setStates(['done', 'done', 'done', 'active']), 3600),
    ]
    return () => timers.forEach(clearTimeout)
  }, [])

  return (
    <div className="max-w-md mx-auto py-20 animate-fade-in">
      {/* Brain icon + heading */}
      <div className="text-center mb-10">
        <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-brand-500/20 to-violet-500/20 border border-brand-500/30 flex items-center justify-center text-3xl mx-auto mb-4">
          🧠
        </div>
        <h2 className="text-xl font-bold text-white">Consulting your memory…</h2>
        <p className="text-gray-500 text-sm mt-1">The agent is searching all 3 Hindsight streams</p>
      </div>

      {/* Steps */}
      <div className="space-y-3">
        {LOADING_STEPS.map((s, i) => {
          const state = states[i]
          if (state === 'hidden') return null
          return (
            <div
              key={i}
              className="flex items-center gap-4 p-4 rounded-xl border transition-all duration-500 animate-fade-in"
              style={{
                background: state === 'done' ? 'rgba(16,185,129,0.04)' : 'rgba(79,110,247,0.06)',
                borderColor: state === 'done' ? 'rgba(16,185,129,0.2)' : 'rgba(79,110,247,0.2)',
              }}
            >
              {/* Icon */}
              <span className="text-xl shrink-0">{s.icon}</span>

              {/* Text */}
              <div className="flex-1 min-w-0">
                {s.stream && (
                  <p className="text-[10px] font-semibold uppercase tracking-widest text-gray-600 mb-0.5">{s.stream}</p>
                )}
                <p className={`text-sm font-medium ${state === 'done' ? 'text-gray-400' : 'text-white'}`}>
                  {state === 'done' ? s.done : s.text}
                </p>
              </div>

              {/* Status indicator */}
              {state === 'done' ? (
                <div className="w-6 h-6 rounded-full bg-emerald-900/60 border border-emerald-700/50 flex items-center justify-center shrink-0">
                  <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" className="text-emerald-400">
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                </div>
              ) : (
                <div className="w-6 h-6 rounded-full border-2 border-brand-500 border-t-transparent animate-spin shrink-0" />
              )}
            </div>
          )
        })}
      </div>

      {/* Tagline */}
      <p className="text-center text-xs text-gray-700 mt-8">
        Every application you've ever logged is informing this recommendation
      </p>
    </div>
  )
}

// ─── Stream Pill ───────────────────────────────────────────────────────────

function StreamPill({ icon, label, sub, color }: { icon: string; label: string; sub: string; color: string }) {
  const colors: Record<string, string> = {
    brand:   'bg-brand-500/10 border-brand-500/20 text-brand-400',
    violet:  'bg-violet-500/10 border-violet-500/20 text-violet-400',
    emerald: 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400',
  }
  return (
    <div className={`rounded-xl border p-3 text-center ${colors[color]}`}>
      <p className="text-lg mb-1">{icon}</p>
      <p className="text-[10px] font-bold uppercase tracking-wider">{label}</p>
      <p className="text-[10px] mt-0.5 opacity-70">{sub}</p>
    </div>
  )
}

// ─── Main page ─────────────────────────────────────────────────────────────

export default function ApplyPage() {
  const router = useRouter()
  const [step, setStep]   = useState<Step>('form')
  const [form, setForm]   = useState({ company: '', role: '', jd_text: '', notes: '', apply_lag_days: '' })
  const [result, setResult] = useState<any>(null)
  const [tab, setTab]     = useState<ResultTab>('recommendation')
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    document.title = 'Log Application — ApplyAI'
    // Pre-fill form from query params (e.g. coming from /scan page)
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search)
      const co = params.get('company') || ''
      const ro = params.get('role') || ''
      const jd = params.get('jd') || ''
      if (co || ro || jd) {
        setForm(prev => ({ ...prev, company: co || prev.company, role: ro || prev.role, jd_text: jd || prev.jd_text }))
      }
    }
    return () => { document.title = 'ApplyAI — Job Application Intelligence' }
  }, [])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.company || !form.role || !form.jd_text) {
      toast.error('Company, role, and job description are required')
      return
    }
    setStep('loading')
    try {
      const res = await createApplication({
        company: form.company,
        role: form.role,
        jd_text: form.jd_text,
        notes: form.notes,
        apply_lag_days: form.apply_lag_days ? parseInt(form.apply_lag_days) : undefined,
      })
      setResult(res)
      setTab('recommendation')
      setStep('result')
      toast.success('Application logged ✓ All 3 streams updated')
    } catch (err: any) {
      toast.error(err.message || 'Failed to create application')
      setStep('form')
    }
  }

  const handleCopy = () => {
    if (result?.draft_opening_paragraph) {
      navigator.clipboard.writeText(result.draft_opening_paragraph).then(() => {
        setCopied(true)
        setTimeout(() => setCopied(false), 2000)
        toast.success('Copied to clipboard')
      })
    }
  }

  // ── Loading ─────────────────────────────────────────────────────────────
  if (step === 'loading') return <AnimatedLoader />

  // ── Result ──────────────────────────────────────────────────────────────
  if (step === 'result' && result) {
    const TABS: { id: ResultTab; label: string; icon: string }[] = [
      { id: 'recommendation', label: 'Recommendation', icon: '🎯' },
      { id: 'analysis',       label: 'JD Analysis',    icon: '🔍' },
      { id: 'draft',          label: 'Draft Paragraph', icon: '✍️' },
    ]
    const evidenceCount = result.evidence_references?.length || 0

    return (
      <div className="max-w-2xl mx-auto space-y-5 animate-fade-in">

        {/* ── Success header ─────────────────────────────────────── */}
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-900/50 border border-emerald-700/40 flex items-center justify-center text-lg">
            ✓
          </div>
          <div>
            <h1 className="text-xl font-bold text-white">Application Logged</h1>
            <p className="text-gray-500 text-sm">
              ID: <code className="text-brand-400 font-mono text-xs">{result.application_id}</code>
              {' '}— memory updated across all 3 streams
            </p>
          </div>
        </div>

        {/* ── Memory Consulted Banner ─────────────────────────────── */}
        <div className="rounded-xl border border-violet-800/30 bg-violet-950/10 p-4">
          <div className="flex items-center gap-2 mb-3">
            <div className="w-5 h-5 rounded-md bg-violet-500/20 flex items-center justify-center text-[11px]">🧠</div>
            <span className="text-xs font-bold text-violet-300 uppercase tracking-wider">Memory Consulted</span>
            <span className="ml-auto text-[10px] text-violet-600 font-mono">hindsight.vectorize.io</span>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <StreamPill
              icon="📋" label="Stream 1" color="brand"
              sub={evidenceCount > 0 ? `${evidenceCount} apps recalled` : 'searched'}
            />
            <StreamPill
              icon="🤔" label="Stream 2" color="violet"
              sub="lessons applied"
            />
            <StreamPill
              icon="📊" label="Stream 3" color="emerald"
              sub="patterns matched"
            />
          </div>
          {result.what_to_avoid && (
            <div className="mt-3 flex items-start gap-2 p-2 bg-amber-950/20 border border-amber-800/30 rounded-lg">
              <span className="text-amber-400 text-xs shrink-0 mt-0.5">⚠</span>
              <p className="text-xs text-amber-400/80 leading-relaxed">
                <span className="font-semibold text-amber-300">Avoid: </span>{result.what_to_avoid}
              </p>
            </div>
          )}
        </div>

        {/* ── Tab bar ────────────────────────────────────────────── */}
        <div className="flex gap-1 p-1 bg-white/[0.04] rounded-xl border border-white/[0.06]">
          {TABS.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`flex-1 flex items-center justify-center gap-1.5 text-sm font-medium py-2 rounded-lg transition-all ${
                tab === t.id
                  ? 'bg-[#161625] text-white shadow-sm'
                  : 'text-gray-500 hover:text-gray-300'
              }`}
            >
              <span className="text-sm">{t.icon}</span>
              {t.label}
            </button>
          ))}
        </div>

        {/* ── Recommendation Tab ─────────────────────────────────── */}
        {tab === 'recommendation' && (
          <div className="space-y-4 animate-fade-in">

            {/* Confidence score */}
            <div className="flex items-center gap-4 p-4 card bg-brand-950/10 border-brand-800/50">
              <div className="shrink-0 text-center">
                <p className="text-4xl font-black text-white leading-none">{result.agent_confidence}</p>
                <p className="text-[9px] text-gray-600 uppercase tracking-widest mt-1">/ 5 confidence</p>
              </div>
              <div className="w-px h-10 bg-white/[0.07]" />
              <div className="flex-1 min-w-0">
                <div className="flex gap-0.5 mb-1.5">
                  {[1,2,3,4,5].map((i) => (
                    <div key={i} className={`h-1.5 rounded-full flex-1 transition-all ${
                      i <= result.agent_confidence ? 'bg-brand-500' : 'bg-white/[0.08]'
                    }`} />
                  ))}
                </div>
                <p className="text-xs text-gray-500">
                  {result.agent_confidence >= 4 ? 'High confidence — strong historical evidence'
                  : result.agent_confidence >= 3 ? 'Moderate confidence — some prior evidence'
                  : 'Low confidence — limited data, first-time pattern'}
                </p>
              </div>
            </div>

            {/* Recommended angle */}
            <div className="card space-y-3">
              <p className="section-header">Recommended Angle</p>
              <p className="text-white font-bold text-lg leading-snug">{result.recommended_angle}</p>
              <p className="text-gray-400 text-sm leading-relaxed">{result.agent_reasoning}</p>
            </div>

            {/* Memory citations */}
            {evidenceCount > 0 && (
              <div className="card space-y-3">
                <div className="flex items-center gap-2">
                  <p className="section-header">Memory Citations</p>
                  <span className="ml-auto text-[10px] text-brand-500/60 font-mono">Stream 1 recall</span>
                </div>
                <div className="space-y-2">
                  {result.evidence_references.map((e: string, i: number) => (
                    <div key={i} className="flex items-start gap-3 p-3 bg-brand-950/15 rounded-lg border border-brand-900/30">
                      <div className="w-5 h-5 rounded-md bg-brand-500/15 flex items-center justify-center text-[10px] font-bold text-brand-400 shrink-0 mt-0.5">
                        {i + 1}
                      </div>
                      <p className="text-xs text-gray-400 leading-relaxed">{e}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ── JD Analysis Tab ────────────────────────────────────── */}
        {tab === 'analysis' && result.jd_analysis && (
          <div className="space-y-4 animate-fade-in">
            <div className="card">
              <p className="section-header mb-4">JD Analysis</p>

              <div className="grid grid-cols-2 gap-4 mb-4">
                <div className="p-3 bg-[#1e1e30] rounded-xl">
                  <p className="text-[10px] text-gray-600 uppercase tracking-wider mb-1">Company Type</p>
                  <p className="text-sm font-semibold text-gray-200 capitalize">{result.jd_analysis.company_type || '—'}</p>
                </div>
                <div className="p-3 bg-[#1e1e30] rounded-xl">
                  <p className="text-[10px] text-gray-600 uppercase tracking-wider mb-1">Values Most</p>
                  <p className="text-sm font-semibold text-gray-200">{result.jd_analysis.what_they_value_most || '—'}</p>
                </div>
              </div>

              {result.jd_analysis.jd_keywords?.length > 0 && (
                <div className="mb-4">
                  <p className="text-[10px] text-gray-600 uppercase tracking-wider mb-2">Keywords Extracted</p>
                  <div className="flex flex-wrap gap-1.5">
                    {result.jd_analysis.jd_keywords.map((k: string) => (
                      <span key={k} className="badge">{k}</span>
                    ))}
                  </div>
                </div>
              )}

              {result.jd_analysis.culture_signals?.length > 0 && (
                <div className="mb-4">
                  <p className="text-[10px] text-gray-600 uppercase tracking-wider mb-2">Culture Signals</p>
                  <div className="flex flex-wrap gap-1.5">
                    {result.jd_analysis.culture_signals.map((k: string) => (
                      <span key={k} className="text-[10px] px-2 py-0.5 rounded-md bg-violet-500/10 text-violet-400 border border-violet-500/20">{k}</span>
                    ))}
                  </div>
                </div>
              )}

              {result.jd_analysis.red_flags?.length > 0 && (
                <div className="p-3 bg-red-950/20 border border-red-800/40 rounded-lg">
                  <p className="text-[10px] text-red-500 uppercase tracking-wider font-semibold mb-1">Red Flags</p>
                  <p className="text-xs text-red-400">{result.jd_analysis.red_flags.join(' · ')}</p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ── Draft Paragraph Tab ────────────────────────────────── */}
        {tab === 'draft' && (
          <div className="animate-fade-in">
            {result.draft_opening_paragraph ? (
              <div className="card space-y-4">
                <div className="flex items-center justify-between">
                  <p className="section-header">AI-Drafted Opening Paragraph</p>
                  <button
                    onClick={handleCopy}
                    className={`flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg transition-all font-medium border ${
                      copied
                        ? 'bg-emerald-900/50 text-emerald-300 border-emerald-700/50'
                        : 'bg-white/[0.06] text-gray-400 hover:bg-white/[0.1] hover:text-white border-white/[0.06]'
                    }`}
                  >
                    {copied ? (
                      <>
                        <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><polyline points="20 6 9 17 4 12" /></svg>
                        Copied!
                      </>
                    ) : (
                      <>⎘ Copy</>
                    )}
                  </button>
                </div>

                <div className="p-4 bg-[#1e1e30] rounded-xl border border-white/[0.06]">
                  <p className="text-gray-200 text-sm leading-relaxed">
                    &ldquo;{result.draft_opening_paragraph}&rdquo;
                  </p>
                </div>

                <div className="flex items-start gap-2 p-3 bg-brand-950/10 rounded-lg border border-brand-900/30">
                  <span className="text-brand-400 text-xs mt-0.5">🎯</span>
                  <p className="text-xs text-brand-400/80 leading-relaxed">
                    Tuned to the recommended angle using your memory-backed strategy. Paste as your cover letter opener.
                  </p>
                </div>
              </div>
            ) : (
              <div className="card text-center py-8 text-gray-500 text-sm">
                No draft paragraph returned for this application.
              </div>
            )}
          </div>
        )}

        {/* ── Actions ────────────────────────────────────────────── */}
        <div className="flex gap-3">
          <button
            onClick={() => {
              setStep('form')
              setForm({ company: '', role: '', jd_text: '', notes: '', apply_lag_days: '' })
              setResult(null)
            }}
            className="btn-secondary flex-1 py-2.5"
          >
            Log another
          </button>
          <button onClick={() => router.push(`/outcome/${result.application_id}`)} className="btn-primary flex-1 py-2.5">
            Record Outcome →
          </button>
        </div>
      </div>
    )
  }

  // ── Form ────────────────────────────────────────────────────────────────
  return (
    <div className="max-w-2xl mx-auto animate-fade-in">
      <div className="mb-6">
        <h1 className="page-title">Log New Application</h1>
        <p className="page-subtitle">
          The agent searches your{' '}
          <span className="text-brand-400 font-medium">3 memory streams</span>
          {' '}and recommends the angle most likely to get a response.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="card space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-gray-500 mb-1.5 font-medium uppercase tracking-wider">Company *</label>
              <input
                className="input"
                placeholder="e.g. Razorpay"
                value={form.company}
                onChange={(e) => setForm({ ...form, company: e.target.value })}
                required
              />
            </div>
            <div>
              <label className="block text-xs text-gray-500 mb-1.5 font-medium uppercase tracking-wider">Role *</label>
              <input
                className="input"
                placeholder="e.g. Software Engineer Intern"
                value={form.role}
                onChange={(e) => setForm({ ...form, role: e.target.value })}
                required
              />
            </div>
          </div>

          <div>
            <label className="block text-xs text-gray-500 mb-1.5 font-medium uppercase tracking-wider">
              Days since posted{' '}
              <span className="text-gray-700 normal-case font-normal tracking-normal">(optional)</span>
            </label>
            <input
              className="input"
              type="number"
              min="0"
              placeholder="e.g. 2"
              value={form.apply_lag_days}
              onChange={(e) => setForm({ ...form, apply_lag_days: e.target.value })}
            />
          </div>

          <div>
            <label className="block text-xs text-gray-500 mb-1.5 font-medium uppercase tracking-wider">
              Job Description *{' '}
              <span className="text-gray-700 normal-case font-normal tracking-normal">(paste from job posting)</span>
            </label>
            <textarea
              className="input resize-none"
              rows={9}
              placeholder="Paste the job description here. The agent will extract signals, keywords, and culture indicators to tailor its recommendation using your memory..."
              value={form.jd_text}
              onChange={(e) => setForm({ ...form, jd_text: e.target.value })}
              required
            />
          </div>

          <div>
            <label className="block text-xs text-gray-500 mb-1.5 font-medium uppercase tracking-wider">
              Notes{' '}
              <span className="text-gray-700 normal-case font-normal tracking-normal">(optional)</span>
            </label>
            <input
              className="input"
              placeholder="e.g. Referred by a friend, found via LinkedIn"
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
            />
          </div>
        </div>

        {/* How it works card */}
        <div className="rounded-xl border border-brand-900/40 bg-brand-950/10 p-4">
          <p className="text-xs font-semibold text-brand-300 mb-2">What happens next</p>
          <div className="space-y-1.5">
            {[
              '📋 Stream 1 — Agent recalls your past applications and outcomes',
              '🤔 Stream 2 — Agent reviews its own past mistakes and lessons',
              '📊 Stream 3 — Agent matches discovered patterns to this JD',
            ].map((line) => (
              <p key={line} className="text-xs text-brand-400/70 leading-relaxed">{line}</p>
            ))}
          </div>
        </div>

        <button type="submit" className="btn-primary w-full py-3.5 text-base font-semibold">
          Analyse JD + Get Angle Recommendation →
        </button>
      </form>
    </div>
  )
}
