'use client'

import Link from 'next/link'
import { Application, STATUS_CONFIG, timeAgo } from '@/lib/api'

interface Props { app: Application }

const STATUS_BAR: Record<string, string> = {
  pending:     'bg-yellow-500',
  no_response: 'bg-gray-600',
  rejected:    'bg-red-500',
  interview:   'bg-emerald-500',
  offer:       'bg-green-400',
}

export default function ApplicationCard({ app }: Props) {
  const status = STATUS_CONFIG[app.response_status] || STATUS_CONFIG.pending
  const barColor = STATUS_BAR[app.response_status] || 'bg-gray-600'

  return (
    <Link href={`/application/${app.application_id}`} className="block group">
      <div className="card hover:border-white/[0.14] transition-all cursor-pointer animate-fade-in flex gap-3 py-4 px-4 relative overflow-hidden">
        {/* Left status bar */}
        <div className={`absolute left-0 top-0 bottom-0 w-[3px] ${barColor} opacity-70 rounded-l-xl`} />

        <div className="flex-1 min-w-0 ml-2">
          <div className="flex items-center gap-1.5 mb-1 flex-wrap">
            <span className={`status-badge ${status.bg} ${status.color}`}>{status.label}</span>
            {app.company_type && app.company_type !== 'unknown' && (
              <span className="badge capitalize">{app.company_type}</span>
            )}
          </div>
          <h3 className="font-semibold text-white truncate group-hover:text-brand-400 transition-colors text-sm">
            {app.company_name}
          </h3>
          <p className="text-xs text-gray-500 truncate mt-0.5">{app.role}</p>

          {app.cover_letter_angle && (
            <p className="text-xs text-gray-700 mt-1.5 truncate">
              <span className="text-gray-600">Angle: </span>
              <span className="text-gray-500">{app.cover_letter_angle}</span>
            </p>
          )}

          {app.jd_signals && app.jd_signals.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1">
              {app.jd_signals.slice(0, 3).map((s) => (
                <span key={s} className="text-[10px] bg-white/[0.04] text-gray-600 px-1.5 py-0.5 rounded border border-white/[0.04]">
                  {s}
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Right: confidence + date */}
        <div className="flex flex-col items-end gap-1.5 shrink-0 justify-between">
          <div className="flex gap-0.5" title={`Agent confidence: ${app.agent_confidence}/5`}>
            {[1, 2, 3, 4, 5].map((i) => (
              <span key={i} className={`text-xs ${i <= app.agent_confidence ? 'text-yellow-400' : 'text-gray-800'}`}>★</span>
            ))}
          </div>
          <span className="text-[11px] text-gray-600">{timeAgo(app.apply_date)}</span>
          <span className="text-[10px] text-brand-500/60 opacity-0 group-hover:opacity-100 transition-opacity font-medium">
            View →
          </span>
        </div>
      </div>
    </Link>
  )
}
