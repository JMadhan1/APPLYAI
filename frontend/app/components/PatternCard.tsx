'use client'

interface Props {
  insight: string
  evidence_count: number
  response_rate?: number
  example?: string
  variant?: 'positive' | 'negative' | 'neutral'
}

export default function PatternCard({ insight, evidence_count, response_rate, example, variant = 'neutral' }: Props) {
  const styles = {
    positive: { border: 'border-emerald-800/40 bg-emerald-950/10', badge: 'bg-emerald-900/40 text-emerald-300 border-emerald-700/40', bar: 'bg-emerald-500', icon: '✓', iconBg: 'bg-emerald-900/40 text-emerald-400' },
    negative: { border: 'border-red-900/40 bg-red-950/10',         badge: 'bg-red-900/40 text-red-300 border-red-700/40',         bar: 'bg-red-500',     icon: '✗', iconBg: 'bg-red-900/40 text-red-400' },
    neutral:  { border: 'border-white/[0.08]',                      badge: 'bg-white/[0.06] text-gray-400 border-white/[0.06]',   bar: 'bg-brand-500',   icon: '◆', iconBg: 'bg-brand-900/40 text-brand-400' },
  }

  const s = styles[variant]

  return (
    <div className={`card border ${s.border} animate-fade-in`}>
      <div className="flex items-start gap-3">
        <div className={`w-7 h-7 rounded-lg flex items-center justify-center text-sm font-bold shrink-0 ${s.iconBg}`}>
          {s.icon}
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm text-gray-200 leading-relaxed">{insight}</p>
          {example && <p className="text-xs text-gray-600 mt-1 italic">&ldquo;{example}&rdquo;</p>}

          <div className="mt-3 flex items-center gap-3">
            <span className={`text-xs font-medium px-2 py-0.5 rounded-md border ${s.badge}`}>
              {evidence_count} app{evidence_count !== 1 ? 's' : ''}
            </span>
            {response_rate !== undefined && (
              <div className="flex items-center gap-2 flex-1">
                <div className="flex-1 bg-white/[0.05] rounded-full h-1.5">
                  <div className={`h-1.5 rounded-full ${s.bar} transition-all duration-700`} style={{ width: `${Math.round(response_rate * 100)}%` }} />
                </div>
                <span className="text-xs text-gray-400 shrink-0">{Math.round(response_rate * 100)}%</span>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
