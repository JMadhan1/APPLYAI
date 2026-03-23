import type { Metadata } from 'next'
import './globals.css'
import { Toaster } from 'react-hot-toast'
import NameModal from './components/NameModal'
import Sidebar from './components/Sidebar'

export const metadata: Metadata = {
  title: {
    template: '%s — ApplyAI',
    default: 'ApplyAI — Job Application Intelligence',
  },
  description: "ApplyAI learns from your job rejections so you don't repeat the same mistakes.",
  icons: {
    icon: "data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><text y='.9em' font-size='90'>🧠</text></svg>",
  },
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body suppressHydrationWarning>
        <NameModal />
        <Toaster
          position="top-right"
          toastOptions={{
            style: { background: '#161625', color: '#f1f5f9', border: '1px solid rgba(255,255,255,0.08)' },
            success: { iconTheme: { primary: '#10b981', secondary: '#fff' } },
          }}
        />
        <div className="flex h-screen overflow-hidden">
          <Sidebar />
          <main className="flex-1 overflow-y-auto">
            <div className="max-w-7xl mx-auto px-6 py-8 lg:pl-8 pl-16">
              {children}
            </div>
          </main>
        </div>
      </body>
    </html>
  )
}
