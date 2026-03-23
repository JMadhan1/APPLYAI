'use client'

import { useState, useEffect } from 'react'
import { listApplications, checkHealth, type Application, type ApplicationStatus } from '@/lib/api'
import ApplicationCard from '@/app/components/ApplicationCard'
import Link from 'next/link'

const STATUS_FILTERS: { label: string; value: string }[] = [
  { label: 'All',         value: 'all' },
  { label: 'Pending',     value: 'pending' },
  { label: 'Interview',   value: 'interview' },
  { label: 'Offer',       value: 'offer' },
  { label: 'No Response', value: 'no_response' },
  { label: 'Rejected',    value: 'rejected' },
]

const COMPANY_TYPES = ['all', 'startup', 'scaleup', 'enterprise']

type SortBy = 'date_desc' | 'date_asc' | 'confidence_desc' | 'status'

export default function ApplicationsPage() {
  const [applications, setApplications] = useState<Application[]>([])
  const [loading, setLoading] = useState(true)
  const [offline, setOffline] = useState(false)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [typeFilter, setTypeFilter] = useState('all')
  const [sortBy, setSortBy] = useState<SortBy>('date_desc')

  useEffect(() => {
    document.title = 'Applications — ApplyAI'
    async function load() {
      const healthy = await checkHealth()
      if (!healthy) { setOffline(true); setLoading(false); return }
      try {
        const res = await listApplications()
        setApplications(res.applications || [])
      } catch { /* empty */ }
      finally { setLoading(false) }
    }
    load()
  }, [])

  const filtered = applications
    .filter((a) => {
      if (statusFilter !== 'all' && a.response_status !== statusFilter) return false
      if (typeFilter !== 'all' && a.company_type !== typeFilter) return false
      if (search) {
        const q = search.toLowerCase()
        return a.company_name.toLowerCase().includes(q) || a.role.toLowerCase().includes(q)
      }
      return true
    })
    .sort((a, b) => {
      if (sortBy === 'date_desc') return new Date(b.apply_date).getTime() - new Date(a.apply_date).getTime()
      if (sortBy === 'date_asc')  return new Date(a.apply_date).getTime() - new Date(b.apply_date).getTime()
      if (sortBy === 'confidence_desc') return b.agent_confidence - a.agent_confidence
      // status: interview/offer first, then pending, then rejected/no_response
      const rank: Record<string, number> = { offer: 0, interview: 1, pending: 2, rejected: 3, no_response: 4 }
      return (rank[a.response_status] ?? 5) - (rank[b.response_status] ?? 5)
    })

  return (
    <div className="space-y-5 animate-fade-in">

      {/* Header */}
      <div className="flex items-end justify-between flex-wrap gap-3">
        <div>
          <h1 className="page-title">Applications</h1>
          <p className="page-subtitle">
            {loading ? 'Loading...' : `${applications.length} total · ${filtered.length} shown`}
          </p>
        </div>
        <Link href="/apply" className="btn-primary text-sm">
          + Log Application
        </Link>
      </div>

      {/* Filters */}
      <div className="card py-3.5 px-4 space-y-3">
        {/* Search */}
        <input
          className="input text-sm"
          placeholder="Search company or role..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />

        <div className="flex flex-wrap gap-4">
          {/* Status filter */}
          <div>
            <p className="text-[10px] text-gray-600 uppercase tracking-wider mb-1.5">Status</p>
            <div className="flex flex-wrap gap-1">
              {STATUS_FILTERS.map((f) => (
                <button
                  key={f.value}
                  onClick={() => setStatusFilter(f.value)}
                  className={`text-xs px-2.5 py-1 rounded-md transition-all border ${
                    statusFilter === f.value
                      ? 'bg-brand-500/20 text-brand-300 border-brand-500/30'
                      : 'bg-white/[0.04] text-gray-500 border-white/[0.05] hover:text-gray-300 hover:bg-white/[0.08]'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {/* Company type filter */}
          <div>
            <p className="text-[10px] text-gray-600 uppercase tracking-wider mb-1.5">Company type</p>
            <div className="flex flex-wrap gap-1">
              {COMPANY_TYPES.map((t) => (
                <button
                  key={t}
                  onClick={() => setTypeFilter(t)}
                  className={`text-xs px-2.5 py-1 rounded-md transition-all border capitalize ${
                    typeFilter === t
                      ? 'bg-violet-500/20 text-violet-300 border-violet-500/30'
                      : 'bg-white/[0.04] text-gray-500 border-white/[0.05] hover:text-gray-300 hover:bg-white/[0.08]'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          {/* Sort */}
          <div>
            <p className="text-[10px] text-gray-600 uppercase tracking-wider mb-1.5">Sort by</p>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortBy)}
              className="text-xs bg-[#1e1e30] border border-white/[0.08] rounded-lg px-2.5 py-1.5 text-gray-400 focus:outline-none focus:ring-1 focus:ring-brand-500/50"
            >
              <option value="date_desc">Newest first</option>
              <option value="date_asc">Oldest first</option>
              <option value="confidence_desc">Highest confidence</option>
              <option value="status">By status</option>
            </select>
          </div>
        </div>
      </div>

      {/* Results */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="skeleton h-[100px] rounded-xl" />
          ))}
        </div>
      ) : offline ? (
        <div className="card text-center py-12">
          <p className="text-gray-500">Start the backend to see your applications.</p>
        </div>
      ) : filtered.length === 0 ? (
        <div className="card text-center py-12 space-y-2">
          <div className="text-3xl">🔍</div>
          <p className="text-gray-400 font-medium">No applications match these filters</p>
          <button onClick={() => { setSearch(''); setStatusFilter('all'); setTypeFilter('all') }}
            className="text-sm text-brand-400 hover:text-brand-300 transition-colors">
            Clear all filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {filtered.map((app) => (
            <ApplicationCard key={app.application_id} app={app} />
          ))}
        </div>
      )}
    </div>
  )
}
