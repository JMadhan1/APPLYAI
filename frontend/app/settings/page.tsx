'use client'

import { useState, useEffect } from 'react'
import { getUserId, setUserId, checkHealth, getMemoryStreams } from '@/lib/api'
import toast from 'react-hot-toast'

const ORG_ID = '3da3a906-6bfb-4d7b-8ce8-869bf3cf5a51'

function buildBankId(userId: string, stream: string) {
  const normalized = userId.toLowerCase().replace(/\s+/g, '_')
  return `${ORG_ID}-${normalized}-${stream}`
}

export default function SettingsPage() {
  const [userId, setUserIdState] = useState('...')
  const [newName, setNewName] = useState('')
  const [editingId, setEditingId] = useState(false)
  const [healthy, setHealthy] = useState<boolean | null>(null)
  const [streamCounts, setStreamCounts] = useState({ s1: 0, s2: 0, s3: 0 })

  useEffect(() => {
    document.title = 'Settings — ApplyAI'
    const id = getUserId()
    setUserIdState(id)
    checkHealth().then(setHealthy)
    getMemoryStreams().then((data) => {
      setStreamCounts({
        s1: data.stream1_applications?.length || 0,
        s2: data.stream2_reflections?.length || 0,
        s3: data.stream3_patterns?.length || 0,
      })
    }).catch(() => {})
  }, [])

  const handleSaveId = () => {
    const trimmed = newName.trim()
    if (!trimmed) { toast.error('Name cannot be empty'); return }
    setUserId(trimmed)
    toast.success('Identity updated — reloading...')
    setTimeout(() => window.location.reload(), 800)
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6 animate-fade-in">
      <div>
        <h1 className="page-title">Settings</h1>
        <p className="page-subtitle">Manage your identity, memory streams, and backend connection.</p>
      </div>

      {/* ── Identity ─────────────────────────────────────────────── */}
      <div className="card space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-white">Identity</h2>
          <span className="badge text-[10px]">Memory-isolated</span>
        </div>

        <div className="flex items-center gap-3 p-3 bg-[#1e1e30] rounded-xl border border-white/[0.06]">
          <div className="w-10 h-10 rounded-full bg-gradient-to-br from-brand-500 to-violet-500 flex items-center justify-center text-white font-bold shrink-0">
            {userId.slice(0, 1).toUpperCase()}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold text-white truncate">{userId}</p>
            <p className="text-xs text-gray-600">Current identity</p>
          </div>
          <button
            onClick={() => { setEditingId(true); setNewName('') }}
            className="btn-ghost text-xs"
          >
            Change
          </button>
        </div>

        {editingId && (
          <div className="space-y-2 animate-fade-in">
            <label className="block text-xs text-gray-500 uppercase tracking-wider">New identity</label>
            <div className="flex gap-2">
              <input
                className="input text-sm flex-1"
                placeholder="New name (e.g. madhan)"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') handleSaveId() }}
                autoFocus
              />
              <button onClick={handleSaveId} className="btn-primary text-sm px-4">Save</button>
              <button onClick={() => setEditingId(false)} className="btn-secondary text-sm px-3">✕</button>
            </div>
            <p className="text-xs text-gray-600">
              Changing identity switches your memory — different name = separate Hindsight banks.
            </p>
          </div>
        )}

        <div className="p-3 bg-amber-950/20 border border-amber-800/30 rounded-lg">
          <p className="text-xs text-amber-400/80 leading-relaxed">
            <span className="font-semibold text-amber-300">Tip: </span>
            Use <code className="bg-amber-950/50 px-1 rounded font-mono">demo_user</code> to see 8 seeded sample applications.
          </p>
        </div>
      </div>

      {/* ── Memory Streams ───────────────────────────────────────── */}
      <div className="card space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-white">Memory Streams</h2>
          <span className="badge text-[10px] text-emerald-400 bg-emerald-900/30 border-emerald-700/30">
            3 streams active
          </span>
        </div>

        <div className="space-y-2">
          {[
            { label: 'Stream 1 — Applications', icon: '📋', count: streamCounts.s1, bank: buildBankId(userId, 's1-apps'), color: 'text-brand-400' },
            { label: 'Stream 2 — Agent Reflections', icon: '🤔', count: streamCounts.s2, bank: buildBankId(userId, 's2-reflect'), color: 'text-violet-400' },
            { label: 'Stream 3 — Patterns', icon: '📊', count: streamCounts.s3, bank: buildBankId(userId, 's3-patterns'), color: 'text-emerald-400' },
          ].map((s) => (
            <div key={s.bank} className="flex items-start gap-3 p-3 bg-[#1e1e30] rounded-xl border border-white/[0.05]">
              <span className="text-lg shrink-0">{s.icon}</span>
              <div className="flex-1 min-w-0">
                <p className={`text-sm font-medium ${s.color}`}>{s.label}</p>
                <p className="text-[10px] text-gray-700 font-mono truncate mt-0.5">{s.bank}</p>
              </div>
              <span className="text-xs text-gray-500 shrink-0 mt-0.5">
                {s.count} entries
              </span>
            </div>
          ))}
        </div>

        <p className="text-xs text-gray-600 leading-relaxed">
          Each stream is a separate Hindsight bank. Entries are retrieved semantically — the agent recalls the most relevant memories for each task.
        </p>
      </div>

      {/* ── Backend Status ───────────────────────────────────────── */}
      <div className="card space-y-3">
        <h2 className="text-sm font-semibold text-white">Backend Status</h2>
        <div className="flex items-center gap-3">
          <div className={`w-2 h-2 rounded-full ${healthy === null ? 'bg-gray-500' : healthy ? 'bg-emerald-400' : 'bg-red-400'}`} />
          <span className={`text-sm font-medium ${healthy === null ? 'text-gray-500' : healthy ? 'text-emerald-300' : 'text-red-300'}`}>
            {healthy === null ? 'Checking...' : healthy ? 'Connected' : 'Offline'}
          </span>
          <code className="text-xs text-gray-600 font-mono ml-auto">http://localhost:8000</code>
        </div>
        {!healthy && healthy !== null && (
          <div className="p-3 bg-red-950/20 border border-red-800/30 rounded-lg">
            <p className="text-xs text-red-400">
              Start the backend:{' '}
              <code className="font-mono bg-red-950/50 px-1.5 rounded">cd backend && py -3.13 -m uvicorn main:app --reload</code>
            </p>
          </div>
        )}
      </div>

      {/* ── Tech stack ───────────────────────────────────────────── */}
      <div className="card space-y-3">
        <h2 className="text-sm font-semibold text-white">About</h2>
        <div className="flex flex-wrap gap-2">
          {[
            { label: 'Next.js 14', color: 'text-gray-300 bg-gray-800/60' },
            { label: 'FastAPI',   color: 'text-green-300 bg-green-900/30' },
            { label: 'Hindsight', color: 'text-brand-300 bg-brand-900/30' },
            { label: 'Groq llama-3.3-70b', color: 'text-violet-300 bg-violet-900/30' },
          ].map((t) => (
            <span key={t.label} className={`text-xs font-medium px-2.5 py-1 rounded-full border border-white/[0.06] ${t.color}`}>
              {t.label}
            </span>
          ))}
        </div>
        <p className="text-xs text-gray-600">
          ApplyAI uses Hindsight semantic memory to store and recall job application patterns across 3 streams,
          enabling the AI agent to learn from past applications and improve recommendations over time.
        </p>
      </div>
    </div>
  )
}
