'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { listApplications, checkHealth, getUserId, getMemoryStreams, type Application } from '@/lib/api'
import AgentChat from './components/AgentChat'

// ─── Helpers ───────────────────────────────────────────────────────────────
function getGreeting() {
  const h = new Date().getHours()
  if (h < 12) return 'Good morning'
  if (h < 17) return 'Good afternoon'
  return 'Good evening'
}

function getDateString() {
  return new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })
}

// ─── KPI Card ──────────────────────────────────────────────────────────────
function KPICard({
  label, value, sub, loading, accent = 'brand', icon,
}: {
  label: string
  value: string | number
  sub?: string
  loading: boolean
  accent?: 'brand' | 'green' | 'amber' | 'violet'
  icon: React.ReactNode
}) {
  const bar: Record<string, string> = {
    brand:  'from-brand-500 to-brand-600',
    green:  'from-emerald-500 to-green-500',
    amber:  'from-amber-400 to-orange-500',
    violet: 'from-violet-500 to-purple-600',
  }
  const chip: Record<string, string> = {
    brand:  'bg-brand-500/15 text-brand-400',
    green:  'bg-emerald-500/15 text-emerald-400',
    amber:  'bg-amber-500/15 text-amber-400',
    violet: 'bg-violet-500/15 text-violet-400',
  }
  return (
    <div className="stat-card">
      <div className={`absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r ${bar[accent]}`} />
      <div className={`w-9 h-9 rounded-lg flex items-center justify-center mb-4 ${chip[accent]}`}>
        {icon}
      </div>
      {loading
        ? <div className="skeleton h-8 w-16 rounded mb-1" />
        : <p className="text-3xl font-bold text-white tracking-tight leading-none">{value}</p>
      }
      <p className="text-[11px] text-gray-500 mt-2 font-medium uppercase tracking-wider">{label}</p>
      {sub && !loading && <p className="text-[11px] text-gray-600 mt-0.5">{sub}</p>}
    </div>
  )
}

// ─── Pipeline bar ──────────────────────────────────────────────────────────
function PipelineStage({
  label, count, pct, color, last = false,
}: { label: string; count: number; pct: number; color: string; last?: boolean }) {
  return (
    <div className="flex items-center flex-1 min-w-0">
      <div className="flex-1 min-w-0">
        <div
          className={`h-1.5 rounded-full ${color} opacity-80 transition-all duration-700`}
          style={{ width: `${Math.max(pct, 6)}%` }}
        />
        <div className="mt-2.5 flex items-baseline gap-1.5">
          <span className="text-2xl font-bold text-white leading-none">{count}</span>
          {pct > 0 && pct < 100 && (
            <span className="text-[11px] text-gray-500">{Math.round(pct)}%</span>
          )}
        </div>
        <p className="text-[10px] text-gray-500 font-semibold uppercase tracking-widest mt-1">{label}</p>
      </div>
      {!last && (
        <svg className="shrink-0 text-gray-700 mx-3" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
          <path d="M9 18l6-6-6-6" />
        </svg>
      )}
    </div>
  )
}

// ─── Quick action tile ─────────────────────────────────────────────────────
function QuickAction({
  href, icon, label, desc, chip,
}: { href: string; icon: React.ReactNode; label: string; desc: string; chip: string }) {
  return (
    <Link
      href={href}
      className="flex items-center gap-3 px-4 py-3.5 rounded-xl border border-white/[0.06] bg-white/[0.02]
                 hover:bg-white/[0.06] hover:border-white/[0.1] transition-all group"
    >
      <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${chip}`}>
        {icon}
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold text-white group-hover:text-brand-300 transition-colors leading-none mb-0.5">{label}</p>
        <p className="text-xs text-gray-500 truncate">{desc}</p>
      </div>
      <svg className="shrink-0 text-gray-700 group-hover:text-gray-400 transition-colors" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M9 18l6-6-6-6" />
      </svg>
    </Link>
  )
}

// ─── Recent app row (compact) ──────────────────────────────────────────────
function RecentRow({ app }: { app: Application }) {
  const STATUS_DOT: Record<string, string> = {
    pending:     'bg-yellow-400',
    no_response: 'bg-gray-500',
    rejected:    'bg-red-400',
    interview:   'bg-emerald-400',
    offer:       'bg-green-400',
  }
  const STATUS_LABEL: Record<string, string> = {
    pending:     'Pending',
    no_response: 'No response',
    rejected:    'Rejected',
    interview:   'Interview',
    offer:       'Offer',
  }
  return (
    <Link
      href={`/application/${app.application_id}`}
      className="flex items-center gap-3 px-4 py-3 rounded-xl border border-white/[0.05]
                 bg-white/[0.02] hover:bg-white/[0.05] hover:border-white/[0.09] transition-all group"
    >
      <div className="w-8 h-8 rounded-lg bg-[#1e1e30] border border-white/[0.06] flex items-center justify-center text-sm font-bold text-gray-400 shrink-0">
        {app.company_name.slice(0, 1).toUpperCase()}
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold text-white leading-none truncate">{app.company_name}</p>
        <p className="text-xs text-gray-500 truncate mt-0.5">{app.role}</p>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        <div className={`w-1.5 h-1.5 rounded-full ${STATUS_DOT[app.response_status]}`} />
        <span className="text-xs text-gray-500">{STATUS_LABEL[app.response_status]}</span>
      </div>
      <div className="flex gap-0.5 shrink-0">
        {[1,2,3,4,5].map(i => (
          <span key={i} className={`text-[10px] ${i <= app.agent_confidence ? 'text-yellow-400' : 'text-gray-700'}`}>★</span>
        ))}
      </div>
    </Link>
  )
}

// ─── Follow-Up Tracker ─────────────────────────────────────────────────────
function FollowUpTracker({ apps }: { apps: Application[] }) {
  const [copiedId, setCopiedId] = useState<string | null>(null)

  const followUps = apps
    .filter(a => a.response_status === 'pending')
    .map(a => {
      const days = Math.floor((Date.now() - new Date(a.apply_date).getTime()) / 86_400_000)
      return { ...a, days_waiting: days }
    })
    .filter(a => a.days_waiting >= 7)
    .sort((a, b) => b.days_waiting - a.days_waiting)

  if (followUps.length === 0) return null

  const copyEmail = (company: string, role: string, days: number, id: string) => {
    const email = `Subject: Following up – ${role} Application\n\nHi ${company} Team,\n\nI applied for the ${role} position ${days} days ago and wanted to follow up on my application status. I remain very enthusiastic about this opportunity and would love to discuss how my background aligns with what you're looking for.\n\nLooking forward to hearing from you.\n\nBest regards`
    navigator.clipboard.writeText(email)
    setCopiedId(id)
    setTimeout(() => setCopiedId(null), 2000)
  }

  return (
    <div className="space-y-2.5 mt-5">
      <div className="flex items-center gap-2 mb-0.5">
        <h2 className="section-header">Follow-Up Tracker</h2>
        <span className="ml-auto text-[10px] text-amber-500 font-semibold bg-amber-500/10 px-2 py-0.5 rounded-full border border-amber-500/20">
          {followUps.length} need attention
        </span>
      </div>
      <div className="space-y-2">
        {followUps.slice(0, 4).map(app => {
          const urgent = app.days_waiting >= 14
          return (
            <div
              key={app.application_id}
              className={`flex items-center gap-3 px-4 py-3 rounded-xl border transition-all ${
                urgent ? 'border-red-800/40 bg-red-950/10' : 'border-amber-800/30 bg-amber-950/10'
              }`}
            >
              <div className={`w-8 h-8 rounded-lg flex items-center justify-center text-xs font-bold shrink-0 ${urgent ? 'bg-red-900/40 text-red-300' : 'bg-amber-900/40 text-amber-300'}`}>
                {app.company_name.slice(0, 1).toUpperCase()}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-white truncate">{app.company_name}</p>
                <p className="text-xs text-gray-500 truncate">{app.role}</p>
              </div>
              <div className="text-right shrink-0 mr-2">
                <p className={`text-xs font-bold ${urgent ? 'text-red-400' : 'text-amber-400'}`}>{app.days_waiting}d waiting</p>
                <p className={`text-[9px] font-semibold uppercase tracking-wide ${urgent ? 'text-red-600' : 'text-amber-700'}`}>{urgent ? 'overdue' : 'follow up'}</p>
              </div>
              <button
                onClick={() => copyEmail(app.company_name, app.role, app.days_waiting, app.application_id)}
                title="Copy follow-up email template"
                className={`shrink-0 w-7 h-7 rounded-lg flex items-center justify-center text-xs transition-all font-medium ${
                  copiedId === app.application_id
                    ? 'bg-emerald-900/40 text-emerald-400'
                    : 'bg-white/[0.05] text-gray-600 hover:text-white hover:bg-white/[0.1]'
                }`}
              >
                {copiedId === app.application_id ? '✓' : '✉'}
              </button>
            </div>
          )
        })}
      </div>
      <p className="text-[10px] text-gray-700">
        Click ✉ to copy a ready-to-send follow-up email · {followUps.length > 4 ? `+${followUps.length - 4} more` : 'all shown'}
      </p>
    </div>
  )
}

// ─── Skills Gap Widget ─────────────────────────────────────────────────────
function SkillsGapWidget({ apps }: { apps: Application[] }) {
  const skillMap = new Map<string, { total: number; resolved: number; successes: number }>()

  for (const app of apps) {
    if (!app.jd_signals?.length) continue
    const isSuccess = ['interview', 'offer'].includes(app.response_status)
    const isResolved = app.response_status !== 'pending'
    for (const sig of app.jd_signals) {
      const key = sig.toLowerCase().trim()
      if (key.length < 2) continue
      const e = skillMap.get(key) || { total: 0, resolved: 0, successes: 0 }
      skillMap.set(key, {
        total: e.total + 1,
        resolved: e.resolved + (isResolved ? 1 : 0),
        successes: e.successes + (isResolved && isSuccess ? 1 : 0),
      })
    }
  }

  const skills = [...skillMap.entries()]
    .filter(([, v]) => v.total >= 2)
    .map(([skill, v]) => ({
      skill,
      total: v.total,
      rate: v.resolved > 0 ? Math.round((v.successes / v.resolved) * 100) : null,
    }))
    .sort((a, b) => b.total - a.total)
    .slice(0, 5)

  if (skills.length === 0) return null

  return (
    <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-4">
      <div className="flex items-center gap-2 mb-3">
        <div className="w-1.5 h-1.5 rounded-full bg-amber-400" />
        <p className="text-[10px] font-bold text-gray-500 uppercase tracking-widest">Skills Gap</p>
        <span className="ml-auto text-[10px] text-gray-700">% = response rate</span>
      </div>
      <div className="space-y-2.5">
        {skills.map(({ skill, total, rate }) => {
          const pct = rate ?? 0
          const barColor = rate === null ? 'bg-gray-700' : rate >= 50 ? 'bg-emerald-500' : rate >= 20 ? 'bg-amber-400' : 'bg-red-500'
          const textColor = rate === null ? 'text-gray-600' : rate >= 50 ? 'text-emerald-400' : rate >= 20 ? 'text-amber-400' : 'text-red-400'
          return (
            <div key={skill}>
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs text-gray-300 capitalize truncate mr-2">{skill}</span>
                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="text-[9px] text-gray-700">{total}×</span>
                  <span className={`text-[10px] font-bold ${textColor}`}>{rate !== null ? `${rate}%` : '—'}</span>
                </div>
              </div>
              <div className="h-1 bg-white/[0.06] rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full ${barColor} opacity-80 transition-all duration-500`}
                  style={{ width: `${Math.max(pct, rate !== null ? 4 : 0)}%` }}
                />
              </div>
            </div>
          )
        })}
      </div>
      <p className="text-[9px] text-gray-700 mt-3">Top skills from JDs · red = low rate = skill gap to close</p>
    </div>
  )
}

// ─── Dashboard ─────────────────────────────────────────────────────────────
export default function Dashboard() {
  const [applications, setApplications] = useState<Application[]>([])
  const [loading, setLoading] = useState(true)
  const [offline, setOffline] = useState(false)
  const [userId, setUserIdState] = useState('...')
  const [memoryTotals, setMemoryTotals] = useState({ s1: 0, s2: 0, s3: 0 })

  useEffect(() => {
    setUserIdState(getUserId())
    async function load() {
      const ok = await checkHealth()
      if (!ok) { setOffline(true); setLoading(false); return }
      try {
        const [appsRes, memRes] = await Promise.allSettled([
          listApplications(),
          getMemoryStreams(),
        ])
        if (appsRes.status === 'fulfilled') setApplications(appsRes.value.applications || [])
        if (memRes.status === 'fulfilled') {
          const m = memRes.value
          setMemoryTotals({
            s1: m.stream1_applications?.length || 0,
            s2: m.stream2_reflections?.length  || 0,
            s3: m.stream3_patterns?.length     || 0,
          })
        }
      } catch { /* empty */ }
      finally { setLoading(false) }
    }
    load()
  }, [])

  // Derived stats
  const total      = applications.length
  const pending    = applications.filter(a => a.response_status === 'pending').length
  const interviews = applications.filter(a => ['interview', 'offer'].includes(a.response_status)).length
  const rejected   = applications.filter(a => a.response_status === 'rejected').length
  const resolved   = total - pending
  const rate       = resolved > 0 ? Math.round((interviews / resolved) * 100) : 0
  const avgConf    = total > 0
    ? (applications.reduce((s, a) => s + a.agent_confidence, 0) / total).toFixed(1)
    : null

  return (
    <div className="space-y-6 animate-fade-in">

      {/* ── Offline banner ──────────────────────────────────────────── */}
      {offline && (
        <div className="rounded-xl border border-red-900/50 bg-red-950/20 px-4 py-3 flex items-center gap-3">
          <span className="w-6 h-6 rounded-full bg-red-900/60 flex items-center justify-center text-red-400 text-xs shrink-0">⚠</span>
          <p className="text-red-300 text-sm font-medium">
            Backend offline —{' '}
            <code className="text-red-400/80 font-mono text-xs">
              cd backend &amp;&amp; py -3.13 -m uvicorn main:app --reload
            </code>
          </p>
        </div>
      )}

      {/* ── Header ──────────────────────────────────────────────────── */}
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <div className="flex items-center gap-2 mb-1.5">
            <span className={`w-1.5 h-1.5 rounded-full ${offline ? 'bg-red-500' : 'bg-emerald-500'} shadow-[0_0_6px_1px] ${offline ? 'shadow-red-500/50' : 'shadow-emerald-500/50'}`} />
            <span className="text-xs text-gray-500">{offline ? 'Backend offline' : 'Live'} · {getDateString()}</span>
          </div>
          <h1 className="text-2xl font-bold text-white tracking-tight">
            {getGreeting()},{' '}
            <span className="bg-gradient-to-r from-brand-400 to-violet-400 bg-clip-text text-transparent">
              {userId.replace(/_/g, ' ')}
            </span>
          </h1>
          <p className="text-sm text-gray-500 mt-1">
            {total > 0
              ? `${total} application${total !== 1 ? 's' : ''} tracked · ${rate}% interview conversion · avg confidence ${avgConf}/5`
              : 'Your AI-powered job application intelligence hub'}
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <Link href="/intelligence" className="btn-secondary text-sm flex items-center gap-1.5 py-2">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="23 6 13.5 15.5 8.5 10.5 1 18" /><polyline points="17 6 23 6 23 12" />
            </svg>
            Intelligence
          </Link>
          <Link href="/apply" className="btn-primary text-sm flex items-center gap-1.5 py-2">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
              <line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" />
            </svg>
            Log Application
          </Link>
        </div>
      </div>

      {/* ── KPI Row ─────────────────────────────────────────────────── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <KPICard
          label="Total Applied" value={loading ? '—' : total} loading={loading} accent="brand"
          sub={avgConf ? `avg agent confidence ${avgConf}/5` : undefined}
          icon={
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
              <polyline points="14 2 14 8 20 8" /><line x1="16" y1="13" x2="8" y2="13" /><line x1="16" y1="17" x2="8" y2="17" /><polyline points="10 9 9 9 8 9" />
            </svg>
          }
        />
        <KPICard
          label="Interviews & Offers" value={loading ? '—' : interviews} loading={loading} accent="green"
          sub={resolved > 0 ? `${rate}% of resolved apps` : undefined}
          icon={
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" /><polyline points="22 4 12 14.01 9 11.01" />
            </svg>
          }
        />
        <KPICard
          label="Awaiting Response" value={loading ? '—' : pending} loading={loading} accent="amber"
          sub={pending > 0 ? `${pending} still open` : 'none pending'}
          icon={
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="10" /><polyline points="12 6 12 12 16 14" />
            </svg>
          }
        />
        <KPICard
          label="Interview Rate" value={loading ? '—' : `${rate}%`} loading={loading} accent="violet"
          sub={resolved > 0 ? `${resolved} resolved total` : 'no resolved apps yet'}
          icon={
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="18" y1="20" x2="18" y2="10" /><line x1="12" y1="20" x2="12" y2="4" />
              <line x1="6" y1="20" x2="6" y2="14" />
            </svg>
          }
        />
      </div>

      {/* ── Pipeline (only when data exists) ────────────────────────── */}
      {!loading && !offline && total > 0 && (
        <div className="card">
          <p className="text-[11px] font-semibold text-gray-500 uppercase tracking-widest mb-5">
            Application Pipeline
          </p>
          <div className="flex items-start">
            <PipelineStage label="Applied"   count={total}      pct={100}                                   color="bg-brand-500" />
            <PipelineStage label="Responded" count={resolved}   pct={total ? (resolved / total) * 100 : 0}  color="bg-violet-500" />
            <PipelineStage label="Interview" count={interviews} pct={total ? (interviews / total) * 100 : 0} color="bg-emerald-500" />
            <PipelineStage label="Rejected"  count={rejected}   pct={total ? (rejected / total) * 100 : 0}  color="bg-red-500" last />
          </div>
        </div>
      )}

      {/* ── Main grid ───────────────────────────────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-5">

        {/* Left: Recent applications */}
        <div className="lg:col-span-3 space-y-2.5">
          <div className="flex items-center justify-between mb-0.5">
            <h2 className="section-header">Recent Applications</h2>
            {total > 0 && (
              <Link href="/applications" className="text-xs text-brand-400 hover:text-brand-300 transition-colors">
                View all {total} →
              </Link>
            )}
          </div>

          {loading ? (
            Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="skeleton h-14 rounded-xl" />
            ))
          ) : offline ? (
            <div className="card text-center py-10">
              <p className="text-gray-500 text-sm">Start the backend to see your applications.</p>
            </div>
          ) : applications.length === 0 ? (
            <div className="card text-center py-14 space-y-4">
              <div className="w-16 h-16 rounded-2xl bg-brand-500/10 border border-brand-500/20 flex items-center justify-center mx-auto">
                <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="text-brand-400">
                  <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                  <polyline points="14 2 14 8 20 8" /><line x1="12" y1="18" x2="12" y2="12" /><line x1="9" y1="15" x2="15" y2="15" />
                </svg>
              </div>
              <div>
                <p className="text-white font-semibold">No applications yet</p>
                <p className="text-gray-500 text-sm mt-1 max-w-xs mx-auto">
                  Log your first application to start building intelligence, or run{' '}
                  <code className="text-brand-400 font-mono text-xs">py -3.13 seed.py</code> for demo data.
                </p>
              </div>
              <Link href="/apply" className="btn-primary text-sm inline-flex items-center gap-1.5">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                  <line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" />
                </svg>
                Log first application
              </Link>
            </div>
          ) : (
            applications.slice(0, 8).map(app => (
              <RecentRow key={app.application_id} app={app} />
            ))
          )}

          {/* Follow-Up Tracker */}
          {!loading && !offline && <FollowUpTracker apps={applications} />}
        </div>

        {/* Right: Quick actions + Agent */}
        <div className="lg:col-span-2 space-y-4">

          {/* Quick actions */}
          <div>
            <h2 className="section-header mb-2.5">Quick Actions</h2>
            <div className="space-y-1.5">
              <QuickAction
                href="/scan"
                label="Quick Scan"
                desc="Instant fit score without logging"
                chip="bg-emerald-500/15 text-emerald-400"
                icon={
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2"/>
                    <circle cx="12" cy="12" r="3"/>
                  </svg>
                }
              />
              <QuickAction
                href="/apply"
                label="Log Application"
                desc="Analyse JD · get angle recommendation"
                chip="bg-brand-500/15 text-brand-400"
                icon={
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                    <line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" />
                  </svg>
                }
              />
              <QuickAction
                href="/intelligence"
                label="Intelligence Report"
                desc="Patterns, lessons, action items"
                chip="bg-violet-500/15 text-violet-400"
                icon={
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="23 6 13.5 15.5 8.5 10.5 1 18" /><polyline points="17 6 23 6 23 12" />
                  </svg>
                }
              />
              <QuickAction
                href="/applications"
                label="All Applications"
                desc="Search, filter and sort history"
                chip="bg-amber-500/15 text-amber-400"
                icon={
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <line x1="8" y1="6" x2="21" y2="6" /><line x1="8" y1="12" x2="21" y2="12" /><line x1="8" y1="18" x2="21" y2="18" />
                    <line x1="3" y1="6" x2="3.01" y2="6" /><line x1="3" y1="12" x2="3.01" y2="12" /><line x1="3" y1="18" x2="3.01" y2="18" />
                  </svg>
                }
              />
            </div>
          </div>

          {/* Memory Health */}
          {!offline && (
            <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-4">
              <div className="flex items-center gap-2 mb-3">
                <div className="w-1.5 h-1.5 rounded-full bg-violet-500 shadow-[0_0_6px_1px] shadow-violet-500/50" />
                <p className="text-[10px] font-bold text-gray-500 uppercase tracking-widest">Memory Health</p>
                <span className="ml-auto text-[10px] text-gray-700">Hindsight</span>
              </div>
              <div className="grid grid-cols-3 gap-2 mb-3">
                {[
                  { icon: '📋', label: 'Stream 1', count: memoryTotals.s1, color: 'text-brand-400', sub: 'applications' },
                  { icon: '🤔', label: 'Stream 2', count: memoryTotals.s2, color: 'text-violet-400', sub: 'lessons' },
                  { icon: '📊', label: 'Stream 3', count: memoryTotals.s3, color: 'text-emerald-400', sub: 'patterns' },
                ].map((s) => (
                  <div key={s.label} className="text-center p-2 rounded-lg bg-white/[0.03]">
                    <p className="text-lg mb-0.5">{s.icon}</p>
                    {loading
                      ? <div className="skeleton h-5 w-6 rounded mx-auto mb-1" />
                      : <p className={`text-lg font-bold leading-none ${s.color}`}>{s.count}</p>
                    }
                    <p className="text-[9px] text-gray-600 mt-1">{s.sub}</p>
                  </div>
                ))}
              </div>
              {!loading && (memoryTotals.s1 + memoryTotals.s2 + memoryTotals.s3) === 0 ? (
                <p className="text-[10px] text-gray-600 text-center">Log your first application to start building memory</p>
              ) : (
                <p className="text-[10px] text-gray-600 text-center">
                  {memoryTotals.s1 + memoryTotals.s2 + memoryTotals.s3} total memories · agent gets smarter with each application
                </p>
              )}
            </div>
          )}

          {/* Skills Gap Widget */}
          {!loading && !offline && applications.length > 0 && (
            <SkillsGapWidget apps={applications} />
          )}

          {/* Agent chat */}
          <AgentChat />
        </div>
      </div>
    </div>
  )
}
