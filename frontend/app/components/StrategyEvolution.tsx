'use client'

interface AgentCorrection {
  session: string
  what_i_got_wrong: string
  lesson: string
  confidence_change: number
}

interface Props {
  corrections: AgentCorrection[]
  loading?: boolean
}

export default function StrategyEvolution({ corrections, loading }: Props) {
  if (loading) {
    return (
      <div className="space-y-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="skeleton h-16 rounded-xl" />
        ))}
      </div>
    )
  }

  if (!corrections || corrections.length === 0) {
    return (
      <div className="card border-dashed border-white/[0.08] text-center py-8">
        <p className="text-gray-500 text-sm">No agent self-corrections yet.</p>
        <p className="text-gray-600 text-xs mt-2 leading-relaxed max-w-xs mx-auto">
          After you update application outcomes, the agent evaluates its own advice here.
        </p>
      </div>
    )
  }

  return (
    <div className="relative">
      <div className="absolute left-4 top-0 bottom-0 w-px bg-white/[0.05]" />

      <div className="space-y-3">
        {corrections.map((c, i) => {
          const isOverconfident  = c.confidence_change < 0
          const isUnderestimate = c.confidence_change > 0

          return (
            <div key={i} className="flex gap-4 pl-10 relative animate-fade-in">
              <div className={`absolute left-[13px] top-3 w-2.5 h-2.5 rounded-full border-2 ${
                isOverconfident  ? 'border-amber-500 bg-amber-900/50' :
                isUnderestimate  ? 'border-brand-500 bg-brand-900/50' :
                                   'border-gray-600 bg-gray-800'
              }`} />

              <div className="flex-1 card py-3">
                <div className="flex items-start justify-between gap-2 mb-2">
                  <span className="text-xs font-medium text-gray-500">{c.session}</span>
                  {c.confidence_change !== 0 && (
                    <span className={`text-xs font-medium px-2 py-0.5 rounded-md border ${
                      isOverconfident
                        ? 'bg-amber-900/30 text-amber-300 border-amber-700/40'
                        : 'bg-brand-900/30 text-brand-300 border-brand-700/40'
                    }`}>
                      Confidence {c.confidence_change > 0 ? '+' : ''}{c.confidence_change}
                    </span>
                  )}
                </div>

                {c.what_i_got_wrong && c.what_i_got_wrong !== 'recommendation was sound' && (
                  <p className="text-xs text-red-400 mb-2">
                    <span className="text-red-600 font-medium">Was wrong: </span>
                    {c.what_i_got_wrong}
                  </p>
                )}

                <p className="text-sm text-gray-300 leading-relaxed">
                  <span className="text-gray-600 font-medium">Lesson: </span>
                  {c.lesson}
                </p>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
