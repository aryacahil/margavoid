'use client'

import { useTheme, t } from '@/lib/theme'

function ThemeToggle({ dark, toggle }: { dark: boolean; toggle: () => void }) {
  return (
    <button onClick={toggle}
      className={`w-8 h-8 border flex items-center justify-center transition-all ${dark ? 'border-zinc-800 text-zinc-500 hover:text-white hover:border-zinc-600' : 'border-zinc-200 text-zinc-400 hover:text-zinc-800 hover:border-zinc-400'}`}>
      {dark ? (
        <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z"/></svg>
      ) : (
        <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z"/></svg>
      )}
    </button>
  )
}

export default function LandingPage() {
  const { dark, toggle } = useTheme()

  const bg = t(dark, 'bg-[#0e0e0e]', 'bg-white')
  const text = t(dark, 'text-white', 'text-zinc-900')
  const muted = t(dark, 'text-zinc-500', 'text-zinc-400')
  const faint = t(dark, 'text-zinc-700', 'text-zinc-300')
  const divider = t(dark, 'bg-zinc-800/80', 'bg-zinc-150')
  const cardBorder = t(dark, 'border-zinc-800/80 hover:border-zinc-700', 'border-zinc-150 hover:border-zinc-300')
  const cardBg = t(dark, 'bg-zinc-900/30 hover:bg-zinc-900/60', 'bg-zinc-50 hover:bg-zinc-100/80')
  const tagBg = t(dark, 'bg-zinc-900 border-zinc-800 text-zinc-500', 'bg-zinc-100 border-zinc-200 text-zinc-400')

  return (
    <div className={`min-h-screen ${bg} ${text} relative`}>
      {/* Subtle top line */}
      <div className="absolute top-0 left-0 right-0 h-[2px] bg-red-600" />

      {/* Navbar */}
      <nav className={`flex items-center justify-between px-6 py-4 border-b ${t(dark,'border-zinc-800/50','border-zinc-100')}`}>
        <div className="flex items-center gap-2.5">
          <div className="w-1.5 h-1.5 bg-red-600 rotate-45" />
          <span className={`text-xs uppercase tracking-[0.35em] font-bold ${text}`} style={{fontFamily:'Georgia,serif'}}>VOID</span>
        </div>
        <div className="flex items-center gap-2">
          <ThemeToggle dark={dark} toggle={toggle} />
        </div>
      </nav>

      {/* Hero */}
      <div className="max-w-lg mx-auto px-6 pt-16 pb-8">
        <div className="mb-12">
          {/* Tag */}
          <div className={`inline-flex items-center gap-2 border px-2.5 py-1 text-[9px] uppercase tracking-[0.3em] mb-6 ${tagBg}`}>
            <div className="w-1 h-1 rounded-full bg-red-500" />
            Marga Void
          </div>

          {/* Big title */}
          <h1 className={`text-6xl sm:text-7xl font-black tracking-[0.15em] uppercase leading-none mb-4 ${text}`} style={{fontFamily:'Georgia,serif'}}>
            VO<span className="text-red-600">ID</span>
          </h1>

          <p className={`text-sm leading-relaxed ${muted} max-w-xs`}>
            Komunitas Marga Void berdiri sejak Juni 2024.
          </p>
        </div>

        {/* Footer */}
        <div className={`flex items-center justify-between mt-16 pt-6 border-t ${t(dark,'border-zinc-800/50','border-zinc-100')}`}>
          <p className={`text-[9px] uppercase tracking-[0.35em] ${faint}`}>© 2024 VOID</p>
          <p className={`text-[9px] uppercase tracking-[0.35em] ${faint}`}>Marga Void</p>
        </div>
      </div>
    </div>
  )
}