'use client'

import { useState, useEffect } from 'react'
import { getMemoryStreams } from '@/lib/api'

interface MemoryEntry { text: string; score?: number }

interface StreamData {
  stream1_applications: MemoryEntry[]
  stream2_reflections:  MemoryEntry[]
  stream3_patterns:     MemoryEntry[]
}

const TABS = [
  { key: 'stream1_applications' as const, label: 'Apps',       icon: '📋', color: 'text-brand-400',   emptyTitle: 'No applications yet',      emptyDesc: 'Every application you log is stored here.' },
  { key: 'stream2_reflections'  as const, label: 'Lessons',    icon: '🤔', color: 'text-violet-400',  emptyTitle: 'No agent reflections yet', emptyDesc: 'After each outcome, the agent logs lessons here.' },
  { key: 'stream3_patterns'     as const, label: 'Patterns',   icon: '📊', color: 'text-emerald-400', emptyTitle: 'No patterns yet',          emptyDesc: 'Patterns emerge after 2+ resolved applications.' },
]

export default function MemoryStream() {
  const [tab, setTab] = useState<(typeof TABS)[number]['key']>('stream1_applications')
  const [data, setData] = useState<StreamData | null>(null)
  const [loading, setLoading] = useState(true)
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null)

  const fetch = async () => {
    try {
      const res = await getMemoryStreams()
      setData(res)
      setLastUpdated(new Date())
    } catch { /* silent */ }
    finally { setLoading(false) }
  }

  useEffect(() => {
    fetch()
    const iv = setInterval(fetch, 15000)
    return () => clearInterval(iv)
  }, [])

  const active = TABS.find((t) => t.key === tab)!
  const entries: MemoryEntry[] = data?.[tab] || []

  return (
    <div className="card flex flex-col gap-3">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <h2 className="text-sm font-semibold text-white">Memory</h2>
          <span className="text-[10px] text-gray-600">3 streams</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse-fast" />
          <span className="text-[10px] text-gray-600">
            {lastUpdated ? 'Live' : 'Connecting...'}
          </span>
        </div>
      </div>

      {/* Pill tabs */}
      <div className="flex gap-1">
        {TABS.map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium transition-all border ${
              tab === t.key
                ? `${t.color} bg-white/[0.06] border-white/[0.12]`
                : 'text-gray-600 hover:text-gray-400 bg-transparent border-transparent'
            }`}
          >
            <span>{t.icon}</span>
            {t.label}
          </button>
        ))}
      </div>

      {/* Entries */}
      <div className="space-y-2 max-h-[240px] overflow-y-auto pr-0.5">
        {loading ? (
          Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="skeleton h-12 rounded-lg" />
          ))
        ) : entries.length === 0 ? (
          <div className="py-5 text-center px-2">
            <p className={`text-sm font-medium ${active.color}`}>{active.emptyTitle}</p>
            <p className="text-gray-700 text-xs mt-1.5 leading-relaxed">{active.emptyDesc}</p>
          </div>
        ) : (
          entries.map((entry, i) => (
            <div key={i} className="bg-[#1e1e30] border border-white/[0.05] rounded-lg p-3">
              <p className="text-xs text-gray-400 leading-relaxed line-clamp-3 font-mono">{entry.text}</p>
              {entry.score != null && (
                <p className="text-[10px] text-gray-700 mt-1.5">
                  relevance: <span className="text-gray-600">{entry.score.toFixed(3)}</span>
                </p>
              )}
            </div>
          ))
        )}
      </div>

      {/* Footer */}
      <div className="text-[10px] text-gray-700 text-right">
        Powered by{' '}
        <a href="https://hindsight.vectorize.io" target="_blank" rel="noopener noreferrer" className="text-brand-500/70 hover:text-brand-400 transition-colors">
          Hindsight
        </a>
      </div>
    </div>
  )
}
