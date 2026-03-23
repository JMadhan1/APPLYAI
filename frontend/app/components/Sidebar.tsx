'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { getUserId, setUserId } from '@/lib/api'

// ─── Inline SVG icons ─────────────────────────────────────────────
function IconGrid() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="3" width="7" height="7" /><rect x="14" y="3" width="7" height="7" />
      <rect x="14" y="14" width="7" height="7" /><rect x="3" y="14" width="7" height="7" />
    </svg>
  )
}
function IconPlus() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" />
    </svg>
  )
}
function IconList() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <line x1="8" y1="6" x2="21" y2="6" /><line x1="8" y1="12" x2="21" y2="12" />
      <line x1="8" y1="18" x2="21" y2="18" />
      <line x1="3" y1="6" x2="3.01" y2="6" /><line x1="3" y1="12" x2="3.01" y2="12" />
      <line x1="3" y1="18" x2="3.01" y2="18" />
    </svg>
  )
}
function IconTrending() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="23 6 13.5 15.5 8.5 10.5 1 18" />
      <polyline points="17 6 23 6 23 12" />
    </svg>
  )
}
function IconSettings() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
    </svg>
  )
}
function IconMenu() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <line x1="3" y1="12" x2="21" y2="12" /><line x1="3" y1="6" x2="21" y2="6" />
      <line x1="3" y1="18" x2="21" y2="18" />
    </svg>
  )
}
function IconX() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
    </svg>
  )
}
function IconScan() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2"/>
      <circle cx="12" cy="12" r="3"/>
    </svg>
  )
}

// ─── Nav items ────────────────────────────────────────────────────
const NAV_ITEMS = [
  { href: '/',               label: 'Dashboard',       icon: IconGrid },
  { href: '/scan',           label: 'Quick Scan',      icon: IconScan },
  { href: '/apply',          label: 'Log Application', icon: IconPlus },
  { href: '/applications',   label: 'Applications',    icon: IconList },
  { href: '/intelligence',   label: 'Intelligence',    icon: IconTrending },
] as const

const BOTTOM_ITEMS = [
  { href: '/settings', label: 'Settings', icon: IconSettings },
] as const

// ─── User identity block ──────────────────────────────────────────
function UserBlock({ onClose }: { onClose?: () => void }) {
  const router = useRouter()
  const [userId, setUserIdState] = useState('...')
  const [editing, setEditing] = useState(false)
  const [newName, setNewName] = useState('')

  useEffect(() => { setUserIdState(getUserId()) }, [])

  const save = () => {
    if (!newName.trim()) return
    setUserId(newName.trim())
    window.location.reload()
  }

  return (
    <div className="p-3 border-t border-white/[0.06]">
      {editing ? (
        <div className="flex items-center gap-2">
          <input
            className="input text-xs py-1 px-2 flex-1"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder={userId}
            onKeyDown={(e) => { if (e.key === 'Enter') save(); if (e.key === 'Escape') setEditing(false) }}
            autoFocus
          />
          <button onClick={save} className="text-brand-400 hover:text-brand-300 text-xs px-1">✓</button>
          <button onClick={() => setEditing(false)} className="text-gray-600 hover:text-gray-400 text-xs px-1">✕</button>
        </div>
      ) : (
        <button
          onClick={() => { setEditing(true); setNewName('') }}
          className="flex items-center gap-2.5 w-full text-left hover:bg-white/[0.04] rounded-lg p-2 transition-all group"
        >
          <div className="w-7 h-7 rounded-full bg-gradient-to-br from-brand-500 to-violet-500 flex items-center justify-center text-white text-xs font-bold shrink-0">
            {userId.slice(0, 1).toUpperCase()}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-xs font-medium text-gray-300 truncate">{userId}</p>
            <p className="text-[10px] text-gray-600 group-hover:text-gray-500 transition-colors">Click to switch</p>
          </div>
        </button>
      )}
    </div>
  )
}

// ─── Sidebar content ──────────────────────────────────────────────
function SidebarContent({ onClose }: { onClose?: () => void }) {
  const pathname = usePathname()

  const isActive = (href: string) => {
    if (href === '/') return pathname === '/'
    return pathname.startsWith(href)
  }

  return (
    <div className="flex flex-col h-full">
      {/* Logo */}
      <div className="px-4 py-5 flex items-center justify-between">
        <Link href="/" onClick={onClose} className="flex items-center gap-2.5 group">
          <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-brand-500 to-violet-500 flex items-center justify-center text-sm">
            🧠
          </div>
          <span className="font-bold text-white text-sm tracking-tight">ApplyAI</span>
        </Link>
        {onClose && (
          <button onClick={onClose} className="text-gray-500 hover:text-gray-300 lg:hidden">
            <IconX />
          </button>
        )}
      </div>

      {/* Divider */}
      <div className="mx-3 h-px bg-white/[0.05] mb-2" />

      {/* Main nav */}
      <nav className="px-2 flex-1 space-y-0.5">
        {NAV_ITEMS.map(({ href, label, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            onClick={onClose}
            className={isActive(href) ? 'sidebar-link-active' : 'sidebar-link'}
          >
            <Icon />
            {label}
          </Link>
        ))}
      </nav>

      {/* Bottom nav */}
      <div className="px-2 pb-2 space-y-0.5">
        {BOTTOM_ITEMS.map(({ href, label, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            onClick={onClose}
            className={isActive(href) ? 'sidebar-link-active' : 'sidebar-link'}
          >
            <Icon />
            {label}
          </Link>
        ))}
      </div>

      {/* User identity */}
      <UserBlock onClose={onClose} />
    </div>
  )
}

// ─── Main export ──────────────────────────────────────────────────
export default function Sidebar() {
  const [mobileOpen, setMobileOpen] = useState(false)

  return (
    <>
      {/* Mobile hamburger (top-left, outside sidebar) */}
      <button
        onClick={() => setMobileOpen(true)}
        className="lg:hidden fixed top-4 left-4 z-50 p-2 rounded-lg bg-[#161625] border border-white/[0.07] text-gray-400 hover:text-white transition-colors"
        aria-label="Open menu"
      >
        <IconMenu />
      </button>

      {/* Mobile overlay */}
      {mobileOpen && (
        <div
          className="lg:hidden fixed inset-0 z-40 bg-black/60 backdrop-blur-sm"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Mobile drawer */}
      <div className={`lg:hidden fixed top-0 left-0 z-50 h-full w-56 bg-[#0f0f1a] border-r border-white/[0.06] transition-transform duration-200 ${mobileOpen ? 'translate-x-0' : '-translate-x-full'}`}>
        <SidebarContent onClose={() => setMobileOpen(false)} />
      </div>

      {/* Desktop sidebar */}
      <div className="hidden lg:flex flex-col w-56 shrink-0 h-screen bg-[#0f0f1a] border-r border-white/[0.06] sticky top-0">
        <SidebarContent />
      </div>
    </>
  )
}
