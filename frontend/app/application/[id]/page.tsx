'use client'

import { useState, useEffect } from 'react'
import { useRouter, useParams } from 'next/navigation'
import { getApplication, STATUS_CONFIG, timeAgo, type Application } from '@/lib/api'
import Link from 'next/link'

const STATUS_BAR: Record<string, string> = {
  pending:     'border-yellow-600/40 bg-yellow-950/20',
  no_response: 'border-gray-700/40 bg-gray-900/20',
  rejected:    'border-red-700/40 bg-red-950/20',
  interview:   'border-emerald-700/40 bg-emerald-950/20',
  offer:       'border-green-600/40 bg-green-950/20',
}

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false)
  const handle = () => {
    navigator.clipboard.writeText(text).then(() => {
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    })
  }
  return (
    <button
      onClick={handle}
      className={`text-xs px-3 py-1.5 rounded-lg transition-all font-medium ${
        copied ? 'bg-emerald-900/50 text-emerald-300 border border-emerald-700/50'
               : 'bg-white/[0.06] text-gray-400 hover:bg-white/[0.1] hover:text-white border border-white/[0.06]'
      }`}
    >
      {copied ? '✓ Copied' : '⎘ Copy'}
    </button>
  )
}

export default function ApplicationDetailPage() {
  const router = useRouter()
  const { id } = useParams() as { id: string }
  const [app, setApp] = useState<Application | null>(null)
  const [loading, setLoading] = useState(true)
  const [notFound, setNotFound] = useState(false)

  useEffect(() => {
    document.title = 'Application — ApplyAI'
    getApplication(id)
      .then((data) => { setApp(data); setLoading(false) })
      .catch(() => { setNotFound(true); setLoading(false) })
  }, [id])

  if (loading) {
    return (
      <div className="max-w-3xl mx-auto space-y-4 animate-fade-in">
        <div className="skeleton h-6 w-32 rounded" />
        <div className="skeleton h-12 w-2/3 rounded-xl" />
        <div className="skeleton h-48 w-full rounded-xl" />
        <div className="skeleton h-32 w-full rounded-xl" />
      </div>
    )
  }

  if (notFound || !app) {
    return (
      <div className="max-w-3xl mx-auto text-center py-20">
        <div className="text-5xl mb-4">🔍</div>
        <h1 className="page-title mb-2">Application not found</h1>
        <p className="text-gray-500 mb-6">This application may have been removed or the ID is invalid.</p>
        <Link href="/" className="btn-primary">Back to Dashboard</Link>
      </div>
    )
  }

  const status = STATUS_CONFIG[app.response_status] || STATUS_CONFIG.pending
  const statusBorder = STATUS_BAR[app.response_status] || STATUS_BAR.pending
  const isPending = app.response_status === 'pending'

  return (
    <div className="max-w-3xl mx-auto space-y-5 animate-fade-in">

      {/* Back link */}
      <button
        onClick={() => router.back()}
        className="flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-300 transition-colors"
      >
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          <polyline points="15 18 9 12 15 6" />
        </svg>
        Back
      </button>

      {/* Header */}
      <div className={`card border ${statusBorder} space-y-3`}>
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div>
            <div className="flex items-center gap-2 mb-2 flex-wrap">
              <span className={`status-badge ${status.bg} ${status.color}`}>{status.label}</span>
              {app.company_type && app.company_type !== 'unknown' && (
                <span className="badge capitalize">{app.company_type}</span>
              )}
              <span className="text-[11px] text-gray-600">{timeAgo(app.apply_date)}</span>
            </div>
            <h1 className="text-2xl font-bold text-white tracking-tight">{app.company_name}</h1>
            <p className="text-gray-400 mt-0.5">{app.role}</p>
          </div>

          {/* Confidence */}
          <div className="flex flex-col items-end gap-1">
            <div className="flex gap-0.5" title={`Agent confidence: ${app.agent_confidence}/5`}>
              {[1, 2, 3, 4, 5].map((i) => (
                <span key={i} className={`text-lg ${i <= app.agent_confidence ? 'text-yellow-400' : 'text-gray-800'}`}>★</span>
              ))}
            </div>
            <span className="text-xs text-gray-600">Agent confidence</span>
          </div>
        </div>

        {app.days_to_response && (
          <div className="flex items-center gap-2 text-sm">
            <span className="text-gray-600">Response time:</span>
            <span className="text-gray-300 font-medium">{app.days_to_response} days</span>
          </div>
        )}
      </div>

      {/* Recommended angle */}
      {app.cover_letter_angle && (
        <div className="card border border-brand-800/50 bg-brand-950/10">
          <div className="flex items-center gap-2 mb-3">
            <span className="text-xs font-semibold text-brand-400 uppercase tracking-widest">Recommended Angle</span>
          </div>
          <p className="text-white font-medium text-lg leading-snug">{app.cover_letter_angle}</p>
          {app.notes && (
            <p className="text-gray-500 text-sm mt-2 leading-relaxed">{app.notes}</p>
          )}
        </div>
      )}

      {/* JD keywords / signals */}
      {app.jd_signals && app.jd_signals.length > 0 && (
        <div className="card">
          <h2 className="section-header mb-3">JD Signals</h2>
          <div className="flex flex-wrap gap-2">
            {app.jd_signals.map((s) => (
              <span key={s} className="badge text-xs px-2.5 py-1">{s}</span>
            ))}
          </div>
        </div>
      )}

      {/* Timeline / outcome section */}
      <div className="card space-y-3">
        <h2 className="section-header">Application Timeline</h2>

        <div className="space-y-2">
          {/* Applied */}
          <div className="flex items-center gap-3">
            <div className="w-6 h-6 rounded-full bg-brand-500/20 border border-brand-500/30 flex items-center justify-center shrink-0">
              <div className="w-2 h-2 rounded-full bg-brand-400" />
            </div>
            <div>
              <p className="text-sm text-gray-300 font-medium">Applied</p>
              <p className="text-xs text-gray-600">{new Date(app.apply_date).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}</p>
            </div>
          </div>

          {/* Response */}
          {app.response_status !== 'pending' && (
            <div className="flex items-center gap-3">
              <div className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 ${
                ['interview', 'offer'].includes(app.response_status)
                  ? 'bg-emerald-500/20 border border-emerald-500/30'
                  : 'bg-red-500/20 border border-red-500/30'
              }`}>
                <div className={`w-2 h-2 rounded-full ${
                  ['interview', 'offer'].includes(app.response_status) ? 'bg-emerald-400' : 'bg-red-400'
                }`} />
              </div>
              <div>
                <p className="text-sm font-medium" style={{ color: status.color.replace('text-', '') }}>
                  {status.label}
                </p>
                {app.days_to_response && (
                  <p className="text-xs text-gray-600">After {app.days_to_response} days</p>
                )}
              </div>
            </div>
          )}

          {/* Pending indicator */}
          {isPending && (
            <div className="flex items-center gap-3">
              <div className="w-6 h-6 rounded-full bg-yellow-500/10 border border-yellow-600/20 flex items-center justify-center shrink-0">
                <div className="w-2 h-2 rounded-full bg-yellow-500 animate-pulse" />
              </div>
              <p className="text-sm text-yellow-400/70">Awaiting response...</p>
            </div>
          )}
        </div>
      </div>

      {/* Action row */}
      <div className="flex gap-3 flex-wrap">
        {isPending ? (
          <Link href={`/outcome/${app.application_id}`} className="btn-primary flex-1 text-center py-3">
            Record Outcome →
          </Link>
        ) : (
          <Link href={`/outcome/${app.application_id}`} className="btn-secondary flex-1 text-center py-3">
            Update Outcome
          </Link>
        )}
        <Link href="/intelligence" className="btn-secondary flex-1 text-center py-3">
          View Intelligence Report
        </Link>
      </div>

      {/* Application ID */}
      <p className="text-[11px] text-gray-700 text-center">
        Application ID: <code className="font-mono text-gray-600">{app.application_id}</code>
      </p>
    </div>
  )
}
