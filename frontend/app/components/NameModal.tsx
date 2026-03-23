'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { hasUserId, setUserId } from '@/lib/api'

type Step = 1 | 2 | 3

function ProgressDots({ step }: { step: Step }) {
  return (
    <div className="flex items-center justify-center gap-2 mb-6">
      {([1, 2, 3] as Step[]).map((s) => (
        <div
          key={s}
          className={`rounded-full transition-all duration-300 ${
            s === step
              ? 'w-6 h-2 bg-brand-500'
              : s < step
              ? 'w-2 h-2 bg-brand-500/50'
              : 'w-2 h-2 bg-white/10'
          }`}
        />
      ))}
    </div>
  )
}

export default function NameModal() {
  const router = useRouter()
  const [open, setOpen]   = useState(false)
  const [step, setStep]   = useState<Step>(1)
  const [name, setName]   = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    if (!hasUserId()) setOpen(true)
  }, [])

  const handleNext = (e: React.FormEvent) => {
    e.preventDefault()
    const trimmed = name.trim()
    if (!trimmed) { setError('Please enter your name'); return }
    setUserId(trimmed)
    setStep(2)
  }

  const handleDemo = () => {
    setUserId('demo_user')
    setStep(2)
  }

  if (!open) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md animate-fade-in px-4">
      <div className="bg-[#161625] border border-white/[0.1] rounded-2xl w-full max-w-md shadow-2xl overflow-hidden animate-scale-in">

        {/* Top gradient bar */}
        <div className="h-1 bg-gradient-to-r from-brand-500 via-violet-500 to-brand-500" />

        <div className="p-8">
          <ProgressDots step={step} />

          {/* ── Step 1: Identity ─────────────────────────────────── */}
          {step === 1 && (
            <div className="animate-fade-in">
              <div className="text-center mb-6">
                <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-brand-500 to-violet-500 flex items-center justify-center text-2xl mx-auto mb-4 shadow-lg">
                  🧠
                </div>
                <h2 className="text-2xl font-bold text-white tracking-tight">Welcome to ApplyAI</h2>
                <p className="text-gray-400 text-sm mt-2 leading-relaxed">
                  Your AI-powered job application intelligence engine.
                </p>
              </div>

              <form onSubmit={handleNext} className="space-y-4">
                <div>
                  <label className="block text-xs text-gray-500 mb-1.5 font-medium">YOUR NAME</label>
                  <input
                    autoFocus
                    className="input text-center text-base"
                    placeholder="e.g. Madhan"
                    value={name}
                    onChange={(e) => { setName(e.target.value); setError('') }}
                    maxLength={40}
                  />
                  {error && <p className="text-red-400 text-xs mt-1.5 text-center">{error}</p>}
                  <p className="text-gray-600 text-xs mt-2 text-center">
                    Different names = separate memory banks
                  </p>
                </div>
                <button type="submit" className="btn-primary w-full py-3">
                  Continue →
                </button>
              </form>

              <div className="mt-4 text-center">
                <button
                  onClick={handleDemo}
                  className="text-xs text-gray-600 hover:text-gray-400 transition-colors underline underline-offset-2"
                >
                  Skip — use demo_user to see example data
                </button>
              </div>
            </div>
          )}

          {/* ── Step 2: How it works ──────────────────────────────── */}
          {step === 2 && (
            <div className="animate-fade-in">
              <div className="text-center mb-6">
                <h2 className="text-xl font-bold text-white tracking-tight">How ApplyAI learns</h2>
                <p className="text-gray-500 text-sm mt-1.5">Three memory streams work together</p>
              </div>

              <div className="space-y-3 mb-6">
                {[
                  {
                    icon: '📋',
                    label: 'Stream 1 — Applications',
                    desc: 'Every application you log is stored with JD signals, angle used, and outcome.',
                    color: 'bg-brand-500/10 border-brand-500/20',
                    text: 'text-brand-400',
                  },
                  {
                    icon: '🤔',
                    label: 'Stream 2 — Agent Lessons',
                    desc: 'After each outcome, the agent self-corrects and stores what it got right or wrong.',
                    color: 'bg-violet-500/10 border-violet-500/20',
                    text: 'text-violet-400',
                  },
                  {
                    icon: '📊',
                    label: 'Stream 3 — Patterns',
                    desc: 'Once patterns emerge (2+ apps), the agent stores actionable rules it discovered.',
                    color: 'bg-emerald-500/10 border-emerald-500/20',
                    text: 'text-emerald-400',
                  },
                ].map((s) => (
                  <div key={s.label} className={`flex items-start gap-3 p-3 rounded-xl border ${s.color}`}>
                    <span className="text-xl shrink-0 mt-0.5">{s.icon}</span>
                    <div>
                      <p className={`text-sm font-semibold ${s.text}`}>{s.label}</p>
                      <p className="text-xs text-gray-500 mt-0.5 leading-relaxed">{s.desc}</p>
                    </div>
                  </div>
                ))}
              </div>

              <p className="text-xs text-gray-600 text-center mb-4">
                Every action improves the agent's advice
              </p>

              <button onClick={() => setStep(3)} className="btn-primary w-full py-3">
                Got it →
              </button>
            </div>
          )}

          {/* ── Step 3: Ready ─────────────────────────────────────── */}
          {step === 3 && (
            <div className="animate-fade-in text-center">
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-emerald-500/20 to-brand-500/20 border border-emerald-500/30 flex items-center justify-center text-3xl mx-auto mb-4">
                🚀
              </div>
              <h2 className="text-xl font-bold text-white tracking-tight">
                You&apos;re all set{name ? `, ${name.split('_').join(' ')}` : ''}!
              </h2>
              <p className="text-gray-500 text-sm mt-2 mb-6">
                The agent is ready to learn from your job search.
              </p>

              <div className="space-y-2">
                <button
                  onClick={() => { setOpen(false); window.location.href = '/apply' }}
                  className="btn-primary w-full py-3"
                >
                  Log my first application →
                </button>
                <button
                  onClick={() => {
                    setUserId('demo_user')
                    setOpen(false)
                    window.location.reload()
                  }}
                  className="btn-secondary w-full py-2.5 text-sm"
                >
                  Show me example data (demo_user)
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
