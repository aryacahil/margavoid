'use client'

import { useState, useRef, useEffect } from 'react'
import { supabase } from '@/lib/supabase'
import { useTheme, t } from '@/lib/theme'

// Simple hash untuk IP (privacy-friendly)
async function hashText(text: string) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('')
}

function ThemeToggle({ dark, toggle }: { dark: boolean; toggle: () => void }) {
  return (
    <button onClick={toggle} title="Toggle theme"
      className={`fixed top-4 right-4 z-50 w-9 h-9 border flex items-center justify-center transition-all ${dark ? 'border-zinc-700 bg-zinc-900/80 text-zinc-400 hover:text-white hover:border-zinc-500' : 'border-zinc-300 bg-white/80 text-zinc-500 hover:text-zinc-800 hover:border-zinc-400'} backdrop-blur-sm`}>
      {dark ? (
        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z" />
        </svg>
      ) : (
        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z" />
        </svg>
      )}
    </button>
  )
}

export default function RegisterPage() {
  const { dark, toggle } = useTheme()
  const [form, setForm] = useState({ nama: '', umur: '', no_wa: '' })
  const [ssTiktok, setSsTiktok] = useState<File | null>(null)
  const [fotoMuka, setFotoMuka] = useState<File | null>(null)
  const [ssTiktokPreview, setSsTiktokPreview] = useState('')
  const [fotoMukaPreview, setFotoMukaPreview] = useState('')
  const [loading, setLoading] = useState(false)
  const [success, setSuccess] = useState(false)
  const [error, setError] = useState('')
  const [dragOver, setDragOver] = useState<'ss' | 'foto' | null>(null)
  const [regOpen, setRegOpen] = useState<boolean | null>(null)
  const [contohSS, setContohSS] = useState('')
  const [contohFoto, setContohFoto] = useState('')

  const ssTiktokRef = useRef<HTMLInputElement>(null)
  const fotoMukaRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    // Fetch registration status & contoh foto
    supabase.from('settings').select('key,value').in('key', ['pembersihan_open', 'contoh_ss_bersih', 'contoh_foto_bersih'])
      .then(({ data }) => {
        data?.forEach(row => {
          if (row.key === 'pembersihan_open') setRegOpen(row.value === 'true')
          if (row.key === 'contoh_ss_bersih') setContohSS(row.value)
          if (row.key === 'contoh_foto_bersih') setContohFoto(row.value)
        })
        if (!data?.find(r => r.key === 'pembersihan_open')) setRegOpen(true)
      })
  }, [])

  const checkSpam = async (): Promise<boolean> => {
    try {
      // Ambil IP dari public API
      const res = await fetch('https://api.ipify.org?format=json')
      const { ip } = await res.json()
      const ipHash = await hashText(ip + new Date().toDateString())

      const since = new Date()
      since.setHours(since.getHours() - 24)

      const { data } = await supabase.from('submissions_log')
        .select('id').eq('ip_hash', ipHash)
        .gte('created_at', since.toISOString())

      if (data && data.length > 0) return false // sudah pernah submit

      // Log submission
      await supabase.from('submissions_log').insert({ ip_hash: ipHash })
      return true
    } catch {
      return true // kalau gagal cek, tetap izinkan
    }
  }

  const handleFileChange = (file: File, type: 'ss' | 'foto') => {
    if (!file.type.startsWith('image/')) { setError('File harus berupa gambar!'); return }
    const url = URL.createObjectURL(file)
    if (type === 'ss') { setSsTiktok(file); setSsTiktokPreview(url) }
    else { setFotoMuka(file); setFotoMukaPreview(url) }
    setError('')
  }

  const handleDrop = (e: React.DragEvent, type: 'ss' | 'foto') => {
    e.preventDefault(); setDragOver(null)
    const file = e.dataTransfer.files?.[0]
    if (file) handleFileChange(file, type)
  }

  const compressImage = (file: File, maxSizeKB = 400): Promise<Blob> => {
    return new Promise((resolve) => {
      const img = new Image()
      const url = URL.createObjectURL(file)
      img.onload = () => {
        URL.revokeObjectURL(url)
        const canvas = document.createElement('canvas')
        let { width, height } = img
        const maxDim = 1200
        if (width > maxDim || height > maxDim) {
          if (width > height) { height = Math.round(height * maxDim / width); width = maxDim }
          else { width = Math.round(width * maxDim / height); height = maxDim }
        }
        canvas.width = width; canvas.height = height
        canvas.getContext('2d')!.drawImage(img, 0, 0, width, height)
        let quality = 0.85
        const tryCompress = () => {
          canvas.toBlob(blob => {
            if (!blob) return resolve(new Blob())
            if (blob.size <= maxSizeKB * 1024 || quality <= 0.3) resolve(blob)
            else { quality -= 0.1; tryCompress() }
          }, 'image/jpeg', quality)
        }
        tryCompress()
      }
      img.src = url
    })
  }

  const uploadFile = async (file: File, folder: string) => {
    const compressed = await compressImage(file)
    const fileName = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2)}.jpg`
    const { error: upErr } = await supabase.storage.from('void-members').upload(fileName, compressed, { contentType: 'image/jpeg' })
    if (upErr) throw upErr
    const { data } = supabase.storage.from('void-members').getPublicUrl(fileName)
    return data.publicUrl
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault(); setError('')
    if (!ssTiktok || !fotoMuka) { setError('SS TikTok dan foto muka wajib diupload!'); return }
    const age = parseInt(form.umur)
    if (isNaN(age) || age < 13 || age > 99) { setError('Umur tidak valid (min. 13 tahun)'); return }

    setLoading(true)
    try {
      const allowed = await checkSpam()
      if (!allowed) {
        setError('Kamu sudah pernah mendaftar dalam 24 jam terakhir. Coba lagi besok.')
        setLoading(false)
        return
      }
      const [ssTiktokUrl, fotoMukaUrl] = await Promise.all([
        uploadFile(ssTiktok, 'ss-tiktok'),
        uploadFile(fotoMuka, 'foto-muka'),
      ])
      const { error: dbErr } = await supabase.from('pembersihan').insert({
        nama: form.nama, umur: age, no_wa: form.no_wa,
        ss_tiktok_url: ssTiktokUrl, foto_muka_url: fotoMukaUrl, status: 'pending',
      })
      if (dbErr) throw dbErr
      setSuccess(true)
    } catch (err: any) {
      setError(err.message || 'Terjadi kesalahan. Coba lagi.')
    } finally { setLoading(false) }
  }

  // Theme classes
  const bg = t(dark, 'bg-[#111]', 'bg-zinc-50')
  const text = t(dark, 'text-white', 'text-zinc-900')
  const cardBg = t(dark, 'bg-zinc-900/50', 'bg-white')
  const cardBorder = t(dark, 'border-zinc-700/60', 'border-zinc-200')
  const inputBg = t(dark, 'bg-zinc-950/80 border-zinc-700 focus:border-red-500 text-white placeholder:text-zinc-600', 'bg-zinc-50 border-zinc-300 focus:border-red-500 text-zinc-900 placeholder:text-zinc-400')
  const labelColor = t(dark, 'text-zinc-400', 'text-zinc-500')
  const dividerColor = t(dark, 'bg-zinc-700/50', 'bg-zinc-200')
  const dividerText = t(dark, 'text-zinc-500', 'text-zinc-400')
  const uploadBg = t(dark, 'bg-zinc-950/50 border-zinc-700 hover:border-red-700/60', 'bg-zinc-50 border-zinc-300 hover:border-red-400')
  const uploadText = t(dark, 'text-zinc-500', 'text-zinc-400')
  const footerText = t(dark, 'text-zinc-700', 'text-zinc-400')

  if (regOpen === null) return (
    <div className={`min-h-screen ${bg} flex items-center justify-center`}>
      <div className="w-6 h-6 border-2 border-red-600 border-t-transparent rounded-full animate-spin" />
    </div>
  )

  if (!regOpen) return (
    <div className={`min-h-screen ${bg} flex items-center justify-center p-4 relative overflow-hidden`}>
      <ThemeToggle dark={dark} toggle={toggle} />
      <div className="absolute top-0 left-0 right-0 h-[3px] bg-red-600" />
      <div className="text-center space-y-8 max-w-sm">
        <h1 className={`text-6xl font-black ${text} tracking-[0.2em]`} style={{fontFamily:'Georgia,serif'}}>
          VO<span className="text-red-600">ID</span>
        </h1>
        <div className={`border ${cardBorder} ${cardBg} p-8 space-y-4`}>
          <div className={`w-14 h-14 mx-auto border ${t(dark,'border-zinc-700','border-zinc-300')} flex items-center justify-center`}>
            <svg className={`w-7 h-7 ${t(dark,'text-zinc-500','text-zinc-400')}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
            </svg>
          </div>
          <h2 className={`${text} font-black text-xl tracking-widest uppercase`} style={{fontFamily:'Georgia,serif'}}>Pembersihan Ditutup</h2>
          <p className={`${t(dark,'text-zinc-500','text-zinc-500')} text-sm leading-relaxed`}>Saat ini pembersihan member VOID sedang tidak dibuka. Pantau terus info terbaru dari kami.</p>
        </div>
      </div>
    </div>
  )

  if (success) return (
    <div className={`min-h-screen ${bg} flex items-center justify-center p-4`}>
      <ThemeToggle dark={dark} toggle={toggle} />
      <div className="text-center space-y-8">
        <div className="relative mx-auto w-20 h-20">
          <div className="absolute inset-0 rounded-full border-2 border-red-600 animate-pulse-red" />
          <div className="w-20 h-20 rounded-full bg-red-950/30 border-2 border-red-600 flex items-center justify-center">
            <svg className="w-9 h-9 text-red-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
            </svg>
          </div>
        </div>
        <div>
          <h2 className={`text-2xl font-black ${text} tracking-[0.15em] uppercase`} style={{fontFamily:'Georgia,serif'}}>Pembersihan Diterima</h2>
          <p className={`${t(dark,'text-zinc-500','text-zinc-500')} text-sm mt-3`}>Data kamu sudah kami terima.<br/>Tim VOID akan segera memproses data pembersihan kamu.</p>
        </div>
        <button onClick={() => { setSuccess(false); setForm({ nama: '', umur: '', no_wa: '' }); setSsTiktok(null); setFotoMuka(null); setSsTiktokPreview(''); setFotoMukaPreview('') }}
          className="px-10 py-3 border border-red-700 text-red-500 hover:bg-red-600 hover:text-white text-xs uppercase tracking-[0.3em] transition-all">
          Daftar Lagi
        </button>
      </div>
    </div>
  )

  return (
    <div className={`min-h-screen ${bg} relative overflow-hidden`}>
      <ThemeToggle dark={dark} toggle={toggle} />
      <div className="absolute top-0 left-0 right-0 h-[3px] bg-red-600" />
      <div className="absolute top-0 left-0 w-[3px] h-full bg-gradient-to-b from-red-600 via-red-900/20 to-transparent" />
      {dark && <div className="absolute inset-0 bg-[radial-gradient(ellipse_800px_600px_at_50%_-100px,_rgba(153,27,27,0.1)_0%,_transparent_70%)] pointer-events-none" />}

      <div className="relative z-10 max-w-xl mx-auto px-5 py-12">
        {/* Logo */}
        <div className="mb-10">
          <div className="flex items-start gap-4">
            <div className="flex flex-col items-center pt-2">
              <div className="w-[2px] h-7 bg-red-600" />
              <div className="w-2 h-2 bg-red-600 rotate-45 mt-1" />
            </div>
            <div>
              <h1 className={`text-5xl leading-none font-black ${text} tracking-[0.2em] uppercase`} style={{fontFamily:'Georgia,serif'}}>
                VO<span className="text-red-600">ID</span>
              </h1>
              <p className={`${t(dark,'text-zinc-500','text-zinc-400')} text-[10px] uppercase tracking-[0.45em] mt-1.5`}>Pembersihan Member</p>
            </div>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className={`relative border ${cardBorder} ${cardBg}`}>
            <div className="absolute top-0 left-0 w-4 h-4 border-t-2 border-l-2 border-red-600" />
            <div className="absolute top-0 right-0 w-4 h-4 border-t-2 border-r-2 border-red-600" />
            <div className="absolute bottom-0 left-0 w-4 h-4 border-b-2 border-l-2 border-red-600" />
            <div className="absolute bottom-0 right-0 w-4 h-4 border-b-2 border-r-2 border-red-600" />

            <div className="p-6 space-y-5">
              <div className="flex items-center gap-3">
                <div className={`h-[1px] flex-1 ${dividerColor}`} />
                <span className={`text-[9px] uppercase tracking-[0.4em] ${dividerText}`}>Data Diri</span>
                <div className={`h-[1px] flex-1 ${dividerColor}`} />
              </div>

              <div className="space-y-1.5">
                <label className={`flex items-center gap-2 text-[10px] uppercase tracking-[0.25em] ${labelColor}`}>
                  <span className="text-red-500">▸</span> Nama Lengkap <span className="text-red-500 ml-auto">Wajib</span>
                </label>
                <input type="text" required value={form.nama} onChange={e => setForm({ ...form, nama: e.target.value })}
                  placeholder="Nama lengkap kamu"
                  className={`w-full border px-4 py-3 text-sm outline-none transition-colors ${inputBg}`} />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className={`flex items-center gap-2 text-[10px] uppercase tracking-[0.25em] ${labelColor}`}>
                    <span className="text-red-500">▸</span> Umur
                  </label>
                  <input type="number" required min={13} max={99} value={form.umur} onChange={e => setForm({ ...form, umur: e.target.value })}
                    placeholder="18"
                    className={`w-full border px-4 py-3 text-sm outline-none transition-colors ${inputBg}`} />
                </div>
                <div className="space-y-1.5">
                  <label className={`flex items-center gap-2 text-[10px] uppercase tracking-[0.25em] ${labelColor}`}>
                    <span className="text-red-500">▸</span> No. WhatsApp
                  </label>
                  <input type="tel" required value={form.no_wa} onChange={e => setForm({ ...form, no_wa: e.target.value })}
                    placeholder="08xx"
                    className={`w-full border px-4 py-3 text-sm outline-none transition-colors ${inputBg}`} />
                </div>
              </div>

              <div className="flex items-center gap-3">
                <div className={`h-[1px] flex-1 ${dividerColor}`} />
                <span className={`text-[9px] uppercase tracking-[0.4em] ${dividerText}`}>Upload Foto</span>
                <div className={`h-[1px] flex-1 ${dividerColor}`} />
              </div>

              {/* Upload boxes */}
              {(['ss', 'foto'] as const).map(type => {
                const isSSType = type === 'ss'
                const preview = isSSType ? ssTiktokPreview : fotoMukaPreview
                const contoh = isSSType ? contohSS : contohFoto
                const fileRef = isSSType ? ssTiktokRef : fotoMukaRef
                const label = isSSType ? 'Screenshot Akun TikTok' : 'Foto Muka (Selfie)'
                return (
                  <div key={type} className="space-y-1.5">
                    <label className={`flex items-center gap-2 text-[10px] uppercase tracking-[0.25em] ${labelColor}`}>
                      <span className="text-red-500">▸</span> {label} <span className="text-red-500 ml-auto">Wajib</span>
                    </label>

                    {/* Contoh foto */}
                    {contoh && (
                      <div className={`flex items-center gap-2 mb-1 text-[9px] uppercase tracking-widest ${t(dark,'text-zinc-600','text-zinc-400')}`}>
                        <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>
                        Contoh:
                        <a href={contoh} target="_blank" rel="noopener noreferrer" className="inline-block">
                          <img src={contoh} alt="contoh" className={`h-8 w-12 object-cover border ${t(dark,'border-zinc-700','border-zinc-300')} hover:opacity-80 transition-opacity`} />
                        </a>
                      </div>
                    )}

                    <input ref={fileRef} type="file" accept="image/*" className="hidden"
                      onChange={e => { const f = e.target.files?.[0]; if (f) handleFileChange(f, type) }} />
                    <div onClick={() => fileRef.current?.click()}
                      onDragOver={e => { e.preventDefault(); setDragOver(type) }}
                      onDragLeave={() => setDragOver(null)}
                      onDrop={e => handleDrop(e, type)}
                      className={`relative border ${dragOver === type ? 'border-red-500 bg-red-950/10' : uploadBg} transition-all duration-200 cursor-pointer overflow-hidden`}
                      style={{ minHeight: '130px' }}>
                      {preview ? (
                        <div className="relative">
                          <img src={preview} alt="" className="w-full max-h-56 object-cover" />
                          <div className="absolute inset-0 bg-black/0 hover:bg-black/50 transition-all flex items-center justify-center opacity-0 hover:opacity-100">
                            <div className="flex items-center gap-2 border border-white/30 px-4 py-2">
                              <svg className="w-4 h-4 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
                              </svg>
                              <span className="text-white text-xs uppercase tracking-widest">Ganti Foto</span>
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div className="flex flex-col items-center justify-center gap-3 py-9">
                          <div className={`w-11 h-11 border ${t(dark,'border-zinc-700','border-zinc-300')} flex items-center justify-center`}>
                            {isSSType ? (
                              <svg className={`w-5 h-5 ${uploadText}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 18h.01M8 21h8a2 2 0 002-2V5a2 2 0 00-2-2H8a2 2 0 00-2 2v14a2 2 0 002 2z" />
                              </svg>
                            ) : (
                              <svg className={`w-5 h-5 ${uploadText}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
                              </svg>
                            )}
                          </div>
                          <div className="text-center">
                            <p className={`${uploadText} text-[11px] uppercase tracking-widest`}>Klik atau drag & drop</p>
                            <p className={`${t(dark,'text-zinc-700','text-zinc-400')} text-[10px] mt-1`}>JPG · PNG · WEBP</p>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          </div>

          {error && (
            <div className="flex items-start gap-3 border border-red-800/50 bg-red-950/15 px-4 py-3">
              <svg className="w-4 h-4 text-red-500 mt-0.5 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
              <p className="text-red-400 text-xs leading-relaxed">{error}</p>
            </div>
          )}

          <button type="submit" disabled={loading}
            className="relative w-full overflow-hidden group disabled:opacity-50 disabled:cursor-not-allowed">
            <div className="absolute inset-0 bg-red-700 translate-y-full group-hover:translate-y-0 transition-transform duration-300 ease-out" />
            <div className="relative border-2 border-red-600 bg-red-600 group-hover:bg-transparent transition-colors duration-300 py-4 flex items-center justify-center gap-3">
              {loading ? (
                <>
                  <svg className="animate-spin w-4 h-4 text-white/70" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
                  </svg>
                  <span className="text-white text-xs uppercase tracking-[0.3em]">Mengirim...</span>
                </>
              ) : (
                <>
                  <span className="text-white text-xs uppercase tracking-[0.35em] font-bold">Daftar Sekarang</span>
                  <svg className="w-4 h-4 text-white/70 group-hover:translate-x-1 transition-transform duration-200" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 8l4 4m0 0l-4 4m4-4H3" />
                  </svg>
                </>
              )}
            </div>
          </button>

          <p className={`text-center ${footerText} text-[9px] uppercase tracking-[0.35em]`}>
            Data kamu hanya digunakan untuk keperluan pembersihan member VOID
          </p>
        </form>
      </div>
    </div>
  )
}