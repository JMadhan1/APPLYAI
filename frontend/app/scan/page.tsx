'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { previewApplication } from '@/lib/api'
import Link from 'next/link'
import toast from 'react-hot-toast'

type ScanStep = 'form' | 'loading' | 'result'

// ─── Animated loader (same mechanic as apply page) ─────────────────────────
const SCAN_STEPS = [
  { icon: '📋', stream: 'Stream 1', text: 'Checking similar past applications…', done: 'Past outcomes recalled' },
  { icon: '🤔', stream: 'Stream 2', text: 'Loading agent self-corrections…',     done: 'Agent lessons loaded' },
  { icon: '📊', stream: 'Stream 3', text: 'Matching patterns to this JD…',       done: 'Patterns matched' },
  { icon: '🎯', stream: null,       text: 'Calculating fit score…',               done: 'Fit score ready' },
]

function ScanLoader() {
  const [states, setStates] = useState<('hidden'|'active'|'done')[]>(['active','hidden','hidden','hidden'])
  useEffect(() => {
    const t = [
      setTimeout(() => setStates(['done','active','hidden','hidden']), 1200),
      setTimeout(() => setStates(['done','done','active','hidden']),   2300),
      setTimeout(() => setStates(['done','done','done','active']),     3200),
    ]
    return () => t.forEach(clearTimeout)
  }, [])
  return (
    <div className="max-w-md mx-auto py-20 animate-fade-in text-center">
      <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-emerald-500/20 to-brand-500/20 border border-emerald-500/30 flex items-center justify-center text-2xl mx-auto mb-4">🔍</div>
      <h2 className="text-xl font-bold text-white mb-1">Scanning JD…</h2>
      <p className="text-gray-500 text-sm mb-8">Checking against all 3 memory streams</p>
      <div className="space-y-3 text-left">
        {SCAN_STEPS.map((s, i) => {
          const st = states[i]
          if (st === 'hidden') return null
          return (
            <div key={i} className="flex items-center gap-4 p-3.5 rounded-xl border animate-fade-in transition-all"
              style={{
                background:   st === 'done' ? 'rgba(16,185,129,0.04)' : 'rgba(79,110,247,0.06)',
                borderColor:  st === 'done' ? 'rgba(16,185,129,0.2)'  : 'rgba(79,110,247,0.2)',
              }}>
              <span className="text-lg shrink-0">{s.icon}</span>
              <div className="flex-1">
                {s.stream && <p className="text-[10px] font-bold uppercase tracking-widest text-gray-600 mb-0.5">{s.stream}</p>}
                <p className={`text-sm font-medium ${st === 'done' ? 'text-gray-400' : 'text-white'}`}>
                  {st === 'done' ? s.done : s.text}
                </p>
              </div>
              {st === 'done'
                ? <div className="w-5 h-5 rounded-full bg-emerald-900/60 border border-emerald-700/50 flex items-center justify-center shrink-0">
                    <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.5" className="text-emerald-400"><polyline points="20 6 9 17 4 12"/></svg>
                  </div>
                : <div className="w-5 h-5 rounded-full border-2 border-brand-500 border-t-transparent animate-spin shrink-0"/>
              }
            </div>
          )
        })}
      </div>
    </div>
  )
}

// ─── Fit Score Ring ─────────────────────────────────────────────────────────
function FitRing({ score, verdict, recommendation }: { score: number; verdict: string; recommendation: string }) {
  const r = 52
  const circ = 2 * Math.PI * r
  const dash = (score / 100) * circ

  const ringColor =
    recommendation === 'apply'   ? '#10b981' :
    recommendation === 'caution' ? '#f59e0b' : '#ef4444'

  const textColor =
    recommendation === 'apply'   ? 'text-emerald-400' :
    recommendation === 'caution' ? 'text-amber-400'   : 'text-red-400'

  const bgColor =
    recommendation === 'apply'   ? 'bg-emerald-950/30 border-emerald-800/40' :
    recommendation === 'caution' ? 'bg-amber-950/30 border-amber-800/40'    : 'bg-red-950/30 border-red-800/40'

  const icon =
    recommendation === 'apply'   ? '✓' :
    recommendation === 'caution' ? '!' : '✕'

  return (
    <div className={`rounded-2xl border p-6 flex flex-col items-center gap-3 ${bgColor}`}>
      {/* SVG ring */}
      <div className="relative w-36 h-36">
        <svg className="w-36 h-36 -rotate-90" viewBox="0 0 120 120">
          {/* Track */}
          <circle cx="60" cy="60" r={r} fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="10"/>
          {/* Progress */}
          <circle
            cx="60" cy="60" r={r}
            fill="none"
            stroke={ringColor}
            strokeWidth="10"
            strokeLinecap="round"
            strokeDasharray={`${dash} ${circ}`}
            style={{ filter: `drop-shadow(0 0 6px ${ringColor}60)` }}
          />
        </svg>
        {/* Center text */}
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className={`text-3xl font-black leading-none ${textColor}`}>{score}%</span>
          <span className="text-[10px] text-gray-500 mt-0.5 font-medium">FIT SCORE</span>
        </div>
      </div>

      <div className="text-center">
        <p className={`text-lg font-bold tracking-tight ${textColor}`}>{verdict}</p>
        <div className={`mt-2 inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-sm font-bold border ${
          recommendation === 'apply'   ? 'bg-emerald-900/50 border-emerald-600 text-emerald-200' :
          recommendation === 'caution' ? 'bg-amber-900/50 border-amber-600 text-amber-200'      :
                                         'bg-red-900/50 border-red-600 text-red-200'
        }`}>
          <span>{icon}</span>
          {recommendation === 'apply'   ? 'APPLY'              :
           recommendation === 'caution' ? 'PROCEED WITH CAUTION' : 'SKIP THIS ONE'}
        </div>
      </div>
    </div>
  )
}

// ─── Main ───────────────────────────────────────────────────────────────────

export default function ScanPage() {
  const router = useRouter()
  const [step, setStep]   = useState<ScanStep>('form')
  const [form, setForm]   = useState({ company: '', role: '', jd_text: '' })
  const [result, setResult] = useState<any>(null)
  const [copied, setCopied] = useState(false)

  useEffect(() => { document.title = 'Quick Scan — ApplyAI' }, [])

  const handleScan = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.jd_text.trim()) { toast.error('Paste a job description to scan'); return }
    setStep('loading')
    try {
      const res = await previewApplication({ company: form.company || 'Unknown', role: form.role || 'Unknown', jd_text: form.jd_text })
      setResult(res)
      setStep('result')
    } catch (err: any) {
      toast.error(err.message || 'Scan failed')
      setStep('form')
    }
  }

  const copyFollowUp = () => {
    const msg = `Hi,\n\nI'm very interested in the ${form.role || 'role'} position${form.company ? ` at ${form.company}` : ''}. Based on your focus on ${result?.jd_analysis?.what_they_value_most || 'the described requirements'}, I believe my background is a strong fit.\n\nI'd love to discuss this further.\n\nBest regards`
    navigator.clipboard.writeText(msg).then(() => { setCopied(true); setTimeout(() => setCopied(false), 2000) })
    toast.success('Copied to clipboard')
  }

  if (step === 'loading') return <ScanLoader />

  if (step === 'result' && result) {
    const jd = result.jd_analysis || {}
    const evidenceCount = result.evidence_references?.length || 0

    return (
      <div className="max-w-2xl mx-auto space-y-5 animate-fade-in">

        {/* Header */}
        <div>
          <button onClick={() => { setStep('form'); setResult(null) }}
            className="flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-300 transition-colors mb-3">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="15 18 9 12 15 6"/></svg>
            Scan another
          </button>
          <h1 className="page-title">Scan Result</h1>
          {form.company && <p className="page-subtitle">{form.company}{form.role ? ` — ${form.role}` : ''}</p>}
        </div>

        {/* Fit score + verdict */}
        <FitRing score={result.fit_score} verdict={result.verdict} recommendation={result.recommendation} />

        {/* Recommended angle */}
        <div className="card space-y-2">
          <div className="flex items-center justify-between">
            <p className="section-header">Recommended Angle</p>
            <div className="flex gap-0.5">
              {[1,2,3,4,5].map(i => (
                <div key={i} className={`h-1.5 w-4 rounded-full ${i <= result.agent_confidence ? 'bg-brand-500' : 'bg-white/[0.08]'}`}/>
              ))}
            </div>
          </div>
          <p className="text-white font-semibold">{result.recommended_angle}</p>
          <p className="text-gray-400 text-sm leading-relaxed">{result.agent_reasoning}</p>
          {result.what_to_avoid && (
            <div className="p-2.5 bg-amber-950/20 border border-amber-800/30 rounded-lg">
              <p className="text-xs text-amber-400"><span className="font-semibold">Avoid: </span>{result.what_to_avoid}</p>
            </div>
          )}
        </div>

        {/* Memory citations */}
        {evidenceCount > 0 && (
          <div className="card space-y-2">
            <div className="flex items-center gap-2">
              <p className="section-header">Memory Citations</p>
              <span className="ml-auto text-[10px] text-brand-500/60 font-mono">{evidenceCount} from Stream 1</span>
            </div>
            {result.evidence_references.map((e: string, i: number) => (
              <div key={i} className="flex items-start gap-3 p-3 bg-brand-950/15 rounded-lg border border-brand-900/30">
                <div className="w-5 h-5 rounded-md bg-brand-500/15 flex items-center justify-center text-[10px] font-bold text-brand-400 shrink-0 mt-0.5">{i+1}</div>
                <p className="text-xs text-gray-400 leading-relaxed">{e}</p>
              </div>
            ))}
          </div>
        )}

        {/* JD breakdown */}
        <div className="card space-y-4">
          <p className="section-header">JD Breakdown</p>
          <div className="grid grid-cols-2 gap-3">
            <div className="p-3 bg-[#1e1e30] rounded-xl">
              <p className="text-[10px] text-gray-600 uppercase tracking-wider mb-1">Company Type</p>
              <p className="text-sm font-semibold text-gray-200 capitalize">{jd.company_type || '—'}</p>
            </div>
            <div className="p-3 bg-[#1e1e30] rounded-xl">
              <p className="text-[10px] text-gray-600 uppercase tracking-wider mb-1">Values Most</p>
              <p className="text-sm font-semibold text-gray-200 leading-tight">{jd.what_they_value_most || '—'}</p>
            </div>
          </div>

          {jd.jd_keywords?.length > 0 && (
            <div>
              <p className="text-[10px] text-gray-600 uppercase tracking-wider mb-2">Keywords</p>
              <div className="flex flex-wrap gap-1.5">
                {jd.jd_keywords.map((k: string) => <span key={k} className="badge">{k}</span>)}
              </div>
            </div>
          )}

          {jd.culture_signals?.length > 0 && (
            <div>
              <p className="text-[10px] text-gray-600 uppercase tracking-wider mb-2">Culture Signals</p>
              <div className="flex flex-wrap gap-1.5">
                {jd.culture_signals.map((k: string) => (
                  <span key={k} className="text-[10px] px-2 py-0.5 rounded-md bg-violet-500/10 text-violet-400 border border-violet-500/20">{k}</span>
                ))}
              </div>
            </div>
          )}

          {jd.red_flags?.length > 0 && (
            <div className="p-3 bg-red-950/20 border border-red-800/40 rounded-lg">
              <p className="text-[10px] text-red-500 uppercase tracking-wider font-semibold mb-1">
                ⚠ {jd.red_flags.length} Red Flag{jd.red_flags.length > 1 ? 's' : ''} detected
              </p>
              <p className="text-xs text-red-400">{jd.red_flags.join(' · ')}</p>
            </div>
          )}
        </div>

        {/* Action row */}
        <div className="grid grid-cols-1 gap-3">
          {result.recommendation !== 'skip' ? (
            <Link
              href={`/apply?company=${encodeURIComponent(form.company)}&role=${encodeURIComponent(form.role)}&jd=${encodeURIComponent(form.jd_text)}`}
              className="btn-primary py-3.5 text-center font-semibold text-base"
            >
              Log This Application →
            </Link>
          ) : (
            <button
              onClick={() => { setStep('form'); setResult(null) }}
              className="btn-secondary py-3.5 font-semibold"
            >
              Skip — Scan another JD
            </button>
          )}

          <button
            onClick={copyFollowUp}
            className={`py-2.5 rounded-lg border font-medium text-sm transition-all ${
              copied
                ? 'bg-emerald-900/40 border-emerald-700/50 text-emerald-300'
                : 'bg-white/[0.04] border-white/[0.08] text-gray-400 hover:bg-white/[0.08] hover:text-gray-200'
            }`}
          >
            {copied ? '✓ Follow-up email copied' : '✉ Copy follow-up email template'}
          </button>
        </div>

        {/* Memory note */}
        <p className="text-center text-xs text-gray-700">
          This scan used your memory but did not log the application.
          {result.recommendation !== 'skip' && ' Click "Log This Application" to store it and get a draft paragraph.'}
        </p>
      </div>
    )
  }

  // ── Form ────────────────────────────────────────────────────────────────
  return (
    <div className="max-w-2xl mx-auto animate-fade-in">
      <div className="mb-6">
        <div className="flex items-center gap-2 mb-2">
          <div className="w-8 h-8 rounded-lg bg-emerald-500/15 border border-emerald-500/20 flex items-center justify-center text-sm">🔍</div>
          <h1 className="page-title">Quick Scan</h1>
        </div>
        <p className="page-subtitle">
          Paste any JD to get an instant <span className="text-brand-400 font-medium">fit score</span> from your memory —
          without logging the application.
        </p>
      </div>

      {/* How it's different from /apply */}
      <div className="grid grid-cols-2 gap-3 mb-6">
        {[
          { icon: '🔍', label: 'Quick Scan', points: ['Instant fit score', 'No application logged', 'Should I even apply?'] },
          { icon: '📋', label: 'Log Application', points: ['Full analysis + draft', 'Stored in Stream 1', 'Triggers full flow'] },
        ].map((c) => (
          <div key={c.label} className="p-3 rounded-xl border border-white/[0.06] bg-white/[0.02]">
            <p className="text-sm font-semibold text-white mb-2">{c.icon} {c.label}</p>
            {c.points.map(p => (
              <p key={p} className="text-[11px] text-gray-500 leading-relaxed">· {p}</p>
            ))}
          </div>
        ))}
      </div>

      <form onSubmit={handleScan} className="space-y-4">
        <div className="card space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-gray-500 mb-1.5 font-medium uppercase tracking-wider">
                Company <span className="text-gray-700 normal-case font-normal tracking-normal">(optional)</span>
              </label>
              <input className="input" placeholder="e.g. Stripe" value={form.company}
                onChange={e => setForm({...form, company: e.target.value})} />
            </div>
            <div>
              <label className="block text-xs text-gray-500 mb-1.5 font-medium uppercase tracking-wider">
                Role <span className="text-gray-700 normal-case font-normal tracking-normal">(optional)</span>
              </label>
              <input className="input" placeholder="e.g. SWE Intern" value={form.role}
                onChange={e => setForm({...form, role: e.target.value})} />
            </div>
          </div>

          <div>
            <label className="block text-xs text-gray-500 mb-1.5 font-medium uppercase tracking-wider">
              Job Description *
            </label>
            <textarea
              className="input resize-none"
              rows={10}
              placeholder="Paste the job description here. The agent will scan it against your 3 memory streams and return a fit score + recommended angle — without logging anything."
              value={form.jd_text}
              onChange={e => setForm({...form, jd_text: e.target.value})}
              required
            />
          </div>
        </div>

        <div className="rounded-xl border border-emerald-900/40 bg-emerald-950/10 p-4">
          <p className="text-xs font-semibold text-emerald-300 mb-1.5">What you get (without logging)</p>
          <div className="grid grid-cols-2 gap-1">
            {[
              '🎯 Fit score (0–100%)',
              '✅ Apply / Skip verdict',
              '📋 Memory citations from Stream 1',
              '⚠ Red flags from your history',
              '💡 Recommended angle',
              '🔍 JD keyword breakdown',
            ].map(l => <p key={l} className="text-[11px] text-emerald-400/70">{l}</p>)}
          </div>
        </div>

        <button type="submit" className="btn-primary w-full py-3.5 text-base font-semibold">
          🔍 Scan JD — Get Fit Score
        </button>
      </form>
    </div>
  )
}
