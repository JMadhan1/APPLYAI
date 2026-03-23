'use client'

import { useState, useEffect, useCallback } from 'react'
import { getIntelligenceReport, type IntelligenceReport } from '@/lib/api'
import PatternCard from '../components/PatternCard'
import StrategyEvolution from '../components/StrategyEvolution'
import ResponseRateChart from '../components/ResponseRateChart'
import toast from 'react-hot-toast'

function SectionNumber({ n, color }: { n: number; color: string }) {
  return (
    <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${color}`}>
      {n}
    </div>
  )
}

export default function IntelligencePage() {
  const [data, setData] = useState<IntelligenceReport | null>(null)
  const [loading, setLoading] = useState(true)
  const [lastFetched, setLastFetched] = useState<Date | null>(null)

  useEffect(() => {
    document.title = 'Intelligence — ApplyAI'
    return () => { document.title = 'ApplyAI — Job Application Intelligence' }
  }, [])

  const fetchReport = useCallback(async () => {
    setLoading(true)
    try {
      const res = await getIntelligenceReport()
      setData(res)
      setLastFetched(new Date())
    } catch (e: any) {
      toast.error(e.message || 'Failed to load intelligence report')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { fetchReport() }, [fetchReport])

  const report      = data?.report
  const working     = report?.whats_working    || []
  const notWorking  = report?.whats_not_working || []
  const corrections = report?.agent_corrections || []
  const actionItems = data?.action_items || report?.action_items || []
  const rateByAngle  = report?.response_rate_by_angle || {}
  const rateByTiming = report?.response_rate_by_timing || {}
  const rateByCo     = report?.response_rate_by_company_type || {}
  const totalApps    = data?.total_applications || 0

  // Not enough data
  if (!loading && data && totalApps < 3 && working.length === 0 && notWorking.length === 0) {
    return (
      <div className="max-w-lg mx-auto text-center py-20 space-y-4 animate-fade-in">
        <div className="text-5xl">🧠</div>
        <h1 className="page-title">Almost there!</h1>
        <p className="text-gray-400">
          Log <span className="text-brand-400 font-medium">3+ applications</span> with outcomes to unlock your intelligence report.
        </p>
        <p className="text-gray-600 text-sm">
          You have <span className="text-gray-400">{totalApps}</span> application{totalApps !== 1 ? 's' : ''} so far.
        </p>
        <div className="flex gap-3 justify-center mt-4">
          <a href="/apply" className="btn-primary">Log Application</a>
          <a href="/" className="btn-secondary">Dashboard</a>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-8 animate-fade-in">

      {/* Page header */}
      <div className="flex items-start justify-between flex-wrap gap-4">
        <div>
          <h1 className="page-title">Intelligence Report</h1>
          <p className="page-subtitle">
            Synthesised from 3 Hindsight memory streams
            {lastFetched && ` · updated ${lastFetched.toLocaleTimeString()}`}
          </p>
        </div>
        <div className="flex gap-2">
          <button onClick={fetchReport} className="btn-secondary text-sm" disabled={loading}>
            {loading ? 'Refreshing...' : '↻ Refresh'}
          </button>
          <button onClick={() => window.print()} className="btn-ghost text-sm">
            Print
          </button>
        </div>
      </div>

      {/* Summary card */}
      {(loading || data?.summary) && (
        <div className="card border border-brand-800/40 bg-brand-950/10">
          {loading ? (
            <div className="space-y-2">
              <div className="skeleton h-4 w-3/4 rounded" />
              <div className="skeleton h-4 w-1/2 rounded" />
            </div>
          ) : (
            <div className="flex items-center gap-5 flex-wrap">
              <div className="text-center shrink-0">
                <p className="text-4xl font-bold text-brand-400">
                  {Math.round((data?.overall_response_rate || 0) * 100)}%
                </p>
                <p className="text-xs text-gray-500 mt-0.5">Response rate</p>
              </div>
              <div className="h-10 w-px bg-white/[0.08] hidden sm:block" />
              <div className="text-center shrink-0">
                <p className="text-4xl font-bold text-white">{data?.total_applications || 0}</p>
                <p className="text-xs text-gray-500 mt-0.5">Applications</p>
              </div>
              <div className="h-10 w-px bg-white/[0.08] hidden sm:block" />
              <p className="text-sm text-gray-300 leading-relaxed flex-1">{data?.summary}</p>
            </div>
          )}
        </div>
      )}

      {/* Section 1: What's Working */}
      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <SectionNumber n={1} color="bg-emerald-900/60 text-emerald-400" />
          <div>
            <h2 className="text-base font-bold text-white">What&apos;s Working</h2>
            <p className="text-xs text-gray-500">Evidence-backed patterns with positive outcomes</p>
          </div>
        </div>
        {loading ? (
          Array.from({ length: 2 }).map((_, i) => <div key={i} className="skeleton h-20 rounded-xl" />)
        ) : working.length === 0 ? (
          <div className="card border-dashed border-white/10 text-center py-8">
            <p className="text-gray-500 text-sm">Not enough data yet. Log 2+ applications with outcomes.</p>
          </div>
        ) : (
          working.map((p, i) => (
            <PatternCard key={i} insight={p.insight} evidence_count={p.evidence_count}
              response_rate={p.response_rate} example={p.example} variant="positive" />
          ))
        )}
      </section>

      {/* Section 2: What's Not Working */}
      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <SectionNumber n={2} color="bg-red-900/60 text-red-400" />
          <div>
            <h2 className="text-base font-bold text-white">What&apos;s Not Working</h2>
            <p className="text-xs text-gray-500">Patterns with low or zero response rates</p>
          </div>
        </div>
        {loading ? (
          Array.from({ length: 2 }).map((_, i) => <div key={i} className="skeleton h-20 rounded-xl" />)
        ) : notWorking.length === 0 ? (
          <div className="card border-dashed border-white/10 text-center py-8">
            <p className="text-gray-500 text-sm">No negative patterns identified yet.</p>
          </div>
        ) : (
          notWorking.map((p, i) => (
            <PatternCard key={i} insight={p.insight} evidence_count={p.evidence_count}
              response_rate={p.response_rate} example={p.example} variant="negative" />
          ))
        )}
      </section>

      {/* Section 3: Agent Self-Correction Log */}
      <section className="space-y-3">
        <div className="flex items-start gap-2">
          <SectionNumber n={3} color="bg-violet-900/60 text-violet-400" />
          <div>
            <h2 className="text-base font-bold text-white">Agent Self-Correction Log</h2>
            <p className="text-xs text-gray-500 mt-0.5">
              Where the agent changed its own strategy — not because you failed, but because{' '}
              <span className="text-violet-400">it</span> was wrong.
            </p>
            <div className="mt-2 p-3 bg-violet-950/20 border border-violet-800/30 rounded-xl">
              <p className="text-xs text-violet-300/80 leading-relaxed">
                <span className="font-semibold text-violet-200">What makes ApplyAI different.</span>{' '}
                This agent tracks where its OWN recommendations were wrong and commits to doing better. Stored in Stream 2.
              </p>
            </div>
          </div>
        </div>
        <StrategyEvolution corrections={corrections} loading={loading} />
      </section>

      {/* Section 4: Response Rate Charts */}
      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <SectionNumber n={4} color="bg-brand-900/60 text-brand-400" />
          <div>
            <h2 className="text-base font-bold text-white">Response Rate Analysis</h2>
            <p className="text-xs text-gray-500">Visualised from Stream 1 application history</p>
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <ResponseRateChart data={rateByAngle}  title="By Angle Used"    color="#4f6ef7" />
          <ResponseRateChart data={rateByTiming} title="By Timing"        color="#10b981" />
          <ResponseRateChart data={rateByCo}     title="By Company Type"  color="#f59e0b" />
        </div>
      </section>

      {/* Section 5: Action Items */}
      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <SectionNumber n={5} color="bg-emerald-900/60 text-emerald-400" />
          <div>
            <h2 className="text-base font-bold text-white">Next Application Recommendations</h2>
            <p className="text-xs text-gray-500">3 specific, evidence-backed actions</p>
          </div>
        </div>
        {loading ? (
          Array.from({ length: 3 }).map((_, i) => <div key={i} className="skeleton h-16 rounded-xl" />)
        ) : actionItems.length === 0 ? (
          <div className="card border-dashed border-white/10 text-center py-8">
            <p className="text-gray-500 text-sm">Log applications with outcomes to get action items.</p>
          </div>
        ) : (
          actionItems.slice(0, 3).map((item: any, i: number) => (
            <div key={i} className="card flex gap-4 items-start animate-fade-in">
              <span className="w-7 h-7 rounded-full bg-emerald-900/50 border border-emerald-700/40 text-emerald-400 flex items-center justify-center text-sm font-bold shrink-0 mt-0.5">
                {item.priority || i + 1}
              </span>
              <div>
                <p className="text-white font-medium text-sm">{item.action}</p>
                <p className="text-xs text-gray-500 mt-0.5 leading-relaxed">{item.evidence}</p>
              </div>
            </div>
          ))
        )}
      </section>

      {/* Footer */}
      <div className="text-center py-6 border-t border-white/[0.05]">
        <p className="text-xs text-gray-700">
          Generated by synthesising 3 Hindsight memory streams.{' '}
          <a href="https://hindsight.vectorize.io" target="_blank" rel="noopener noreferrer" className="text-brand-500 hover:text-brand-400 transition-colors">
            Learn about Hindsight
          </a>
        </p>
      </div>
    </div>
  )
}
