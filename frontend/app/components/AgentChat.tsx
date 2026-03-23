'use client'

import { useState, useRef, useEffect } from 'react'
import { chatWithAgent } from '@/lib/api'

interface Message { role: 'user' | 'agent'; text: string }

const SUGGESTED = [
  'What angle works best for me?',
  'Which company type responds most?',
  'What should I do differently?',
]

export default function AgentChat() {
  const [messages, setMessages] = useState<Message[]>([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const bottomRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  const send = async (question: string) => {
    if (!question.trim() || loading) return
    const q = question.trim()
    setInput('')
    setMessages((prev) => [...prev, { role: 'user', text: q }])
    setLoading(true)
    try {
      const res = await chatWithAgent(q)
      setMessages((prev) => [...prev, { role: 'agent', text: res.answer || 'No answer returned.' }])
    } catch (e: any) {
      setMessages((prev) => [...prev, { role: 'agent', text: `Error: ${e.message || 'Something went wrong.'}` }])
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="card flex flex-col gap-3">
      {/* Header */}
      <div className="flex items-center gap-2">
        <div className="w-6 h-6 rounded-lg bg-gradient-to-br from-brand-500 to-violet-500 flex items-center justify-center text-xs shrink-0">
          💬
        </div>
        <h3 className="text-sm font-semibold text-white">Ask the Agent</h3>
        <span className="text-[10px] text-gray-600 ml-1">grounded in your memory</span>
      </div>

      {/* Suggested questions — shown when no messages */}
      {messages.length === 0 && (
        <div className="flex flex-wrap gap-1.5">
          {SUGGESTED.map((q) => (
            <button
              key={q}
              onClick={() => send(q)}
              className="text-xs px-2.5 py-1.5 rounded-lg bg-[#1e1e30] text-gray-400 hover:bg-white/[0.08] hover:text-gray-200 transition-all border border-white/[0.06]"
            >
              {q}
            </button>
          ))}
        </div>
      )}

      {/* Message thread */}
      {messages.length > 0 && (
        <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
          {messages.map((m, i) => (
            <div key={i} className={`rounded-xl px-3 py-2.5 text-sm leading-relaxed ${
              m.role === 'user'
                ? 'bg-brand-500/10 border border-brand-500/20 text-brand-200 ml-8'
                : 'bg-[#1e1e30] border border-white/[0.06] text-gray-300 mr-8'
            }`}>
              {m.role === 'agent' && (
                <span className="text-[10px] text-violet-400 block mb-1 font-semibold uppercase tracking-wider">Agent</span>
              )}
              {m.text}
            </div>
          ))}
          {loading && (
            <div className="bg-[#1e1e30] border border-white/[0.06] rounded-xl px-3 py-2.5 mr-8">
              <span className="text-[10px] text-violet-400 block mb-1 font-semibold uppercase tracking-wider">Agent</span>
              <span className="text-gray-600 text-sm">
                Thinking<span className="animate-pulse text-brand-400">...</span>
              </span>
            </div>
          )}
          <div ref={bottomRef} />
        </div>
      )}

      {/* Input */}
      <form
        onSubmit={(e) => { e.preventDefault(); send(input) }}
        className="flex gap-2"
      >
        <input
          className="input text-sm flex-1 py-2"
          placeholder="Ask anything about your job search..."
          value={input}
          onChange={(e) => setInput(e.target.value)}
          disabled={loading}
        />
        <button
          type="submit"
          disabled={loading || !input.trim()}
          className="btn-primary text-sm px-3 py-2 shrink-0"
        >
          {loading ? (
            <span className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent block" />
          ) : (
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <line x1="22" y1="2" x2="11" y2="13" /><polygon points="22 2 15 22 11 13 2 9 22 2" />
            </svg>
          )}
        </button>
      </form>
    </div>
  )
}
