'use client'

export const dynamic = 'force-dynamic'

import { useState, useEffect, useCallback, useRef } from 'react'
import { supabase, Member } from '@/lib/supabase'
import { useTheme, t } from '@/lib/theme'
import type { User } from '@supabase/supabase-js'
import jsPDF from 'jspdf'
import * as XLSX from 'xlsx'
import autoTable from 'jspdf-autotable'

function ThemeToggle({ dark, toggle }: { dark: boolean; toggle: () => void }) {
  return (
    <button onClick={toggle} title="Toggle theme"
      className={`w-8 h-8 border flex items-center justify-center transition-all ${dark ? 'border-zinc-700 text-zinc-400 hover:text-white hover:border-zinc-500' : 'border-zinc-300 text-zinc-500 hover:text-zinc-800 hover:border-zinc-400'}`}>
      {dark ? (
        <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z" />
        </svg>
      ) : (
        <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z" />
        </svg>
      )}
    </button>
  )
}

export default function AdminPage() {
  const { dark, toggle } = useTheme()
  const [user, setUser] = useState<User | null>(null)
  const [authLoading, setAuthLoading] = useState(true)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [authError, setAuthError] = useState('')
  const [loginLoading, setLoginLoading] = useState(false)

  const [members, setMembers] = useState<Member[]>([])
  const [dataLoading, setDataLoading] = useState(false)
  const [selected, setSelected] = useState<Member | null>(null)
  const [filter, setFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('all')
  const [search, setSearch] = useState('')
  const [regOpen, setRegOpen] = useState(true)
  const [togglingReg, setTogglingReg] = useState(false)
  const [pembersihanOpen, setPembersihanOpen] = useState(true)
  const [togglingPembersihan, setTogglingPembersihan] = useState(false)
  const [activeTab, setActiveTab] = useState<'opmem' | 'pembersihan'>('opmem')
  const [pembersihan, setPembersihan] = useState<Member[]>([])
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null)
  const [monthFilter, setMonthFilter] = useState('all')
  const [showCleanup, setShowCleanup] = useState(false)
  const [cleanupType, setCleanupType] = useState<'pending'|'all'|null>(null)
  const [cleaning, setCleaning] = useState(false)

  // Foto contoh
  const [contohSS, setContohSS] = useState('')
  const [contohFoto, setContohFoto] = useState('')
  const [contohSSBersih, setContohSSBersih] = useState('')
  const [contohFotoBersih, setContohFotoBersih] = useState('')
  const [uploadingContoh, setUploadingContoh] = useState<'ss' | 'foto' | 'ss_bersih' | 'foto_bersih' | null>(null)
  const contohSSRef = useRef<HTMLInputElement>(null)
  const contohFotoRef = useRef<HTMLInputElement>(null)
  const contohSSBersihRef = useRef<HTMLInputElement>(null)
  const contohFotoBersihRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null)
      setAuthLoading(false)
      if (session?.user) { fetchMembers(); fetchSettings() }
    })
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null)
      if (session?.user) { fetchMembers(); fetchSettings() }
    })
    return () => subscription.unsubscribe()
  }, [])

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault(); setAuthError(''); setLoginLoading(true)
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) setAuthError('Email atau password salah!')
    setLoginLoading(false)
  }

  const handleLogout = async () => {
    await supabase.auth.signOut()
    setMembers([]); setSelected(null)
  }

  const fetchMembers = useCallback(async () => {
    setDataLoading(true)
    const [{ data: membersData }, { data: pembersihanData }] = await Promise.all([
      supabase.from('members').select('*').order('created_at', { ascending: false }),
      supabase.from('pembersihan').select('*').order('created_at', { ascending: false }),
    ])
    setMembers(membersData || [])
    setPembersihan(pembersihanData || [])
    setDataLoading(false)
  }, [])

  const fetchSettings = async () => {
    const { data } = await supabase.from('settings').select('key,value')
      .in('key', ['registration_open', 'pembersihan_open', 'contoh_ss', 'contoh_foto', 'contoh_ss_bersih', 'contoh_foto_bersih'])
    data?.forEach(row => {
      if (row.key === 'registration_open') setRegOpen(row.value === 'true')
      if (row.key === 'pembersihan_open') setPembersihanOpen(row.value === 'true')
      if (row.key === 'contoh_ss') setContohSS(row.value)
      if (row.key === 'contoh_foto') setContohFoto(row.value)
      if (row.key === 'contoh_ss_bersih') setContohSSBersih(row.value)
      if (row.key === 'contoh_foto_bersih') setContohFotoBersih(row.value)
    })
  }

  const toggleRegistration = async () => {
    setTogglingReg(true)
    const newVal = !regOpen
    await supabase.from('settings').upsert({ key: 'registration_open', value: String(newVal) }, { onConflict: 'key' })
    setRegOpen(newVal)
    setTogglingReg(false)
  }

  const togglePembersihan = async () => {
    setTogglingPembersihan(true)
    const newVal = !pembersihanOpen
    await supabase.from('settings').upsert({ key: 'pembersihan_open', value: String(newVal) }, { onConflict: 'key' })
    setPembersihanOpen(newVal)
    setTogglingPembersihan(false)
  }

  const updateStatus = async (id: string, status: 'approved' | 'rejected') => {
    const table = activeTab === 'opmem' ? 'members' : 'pembersihan'
    await supabase.from(table).update({ status }).eq('id', id)
    if (activeTab === 'opmem') setMembers(prev => prev.map(m => m.id === id ? { ...m, status } : m))
    else setPembersihan(prev => prev.map(m => m.id === id ? { ...m, status } : m))
    if (selected?.id === id) setSelected(prev => prev ? { ...prev, status } : null)
  }

  const deleteMember = async (id: string) => {
    const table = activeTab === 'opmem' ? 'members' : 'pembersihan'
    const list = activeTab === 'opmem' ? members : pembersihan
    const member = list.find(m => m.id === id)
    if (member) {
      const extractPath = (url: string) => {
        try {
          const u = new URL(url.split('?')[0])
          const parts = u.pathname.split('/void-members/')
          return parts[1] || null
        } catch { return null }
      }
      const toDelete = [extractPath(member.ss_tiktok_url), extractPath(member.foto_muka_url)].filter(Boolean) as string[]
      if (toDelete.length > 0) await supabase.storage.from('void-members').remove(toDelete)
    }
    await supabase.from(table).delete().eq('id', id)
    if (activeTab === 'opmem') setMembers(prev => prev.filter(m => m.id !== id))
    else setPembersihan(prev => prev.filter(m => m.id !== id))
    if (selected?.id === id) setSelected(null)
    setDeleteConfirm(null)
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

  const uploadContoh = async (file: File, type: 'ss' | 'foto' | 'ss_bersih' | 'foto_bersih') => {
    setUploadingContoh(type)
    try {
      const compressed = await compressImage(file)
      const fileName = `contoh/${type}-latest.jpg`
      const { error: upErr } = await supabase.storage.from('void-members').upload(fileName, compressed, { upsert: true, contentType: 'image/jpeg' })
      if (upErr) throw upErr
      const { data } = supabase.storage.from('void-members').getPublicUrl(fileName)
      const url = data.publicUrl + '?t=' + Date.now()
      const keyMap = { ss: 'contoh_ss', foto: 'contoh_foto', ss_bersih: 'contoh_ss_bersih', foto_bersih: 'contoh_foto_bersih' }
      const key = keyMap[type]
      await supabase.from('settings').upsert({ key, value: url }, { onConflict: 'key' })
      if (type === 'ss') setContohSS(url)
      else if (type === 'foto') setContohFoto(url)
      else if (type === 'ss_bersih') setContohSSBersih(url)
      else setContohFotoBersih(url)
    } catch (err: any) {
      alert('Upload gagal: ' + err.message)
    } finally { setUploadingContoh(null) }
  }

  // Get unique year-months from members for filter dropdown
  const monthOptions = Array.from(new Set(
    members.map(m => m.created_at.slice(0, 7)) // "YYYY-MM"
  )).sort((a, b) => b.localeCompare(a))

  const deleteContoh = async (type: 'ss' | 'foto' | 'ss_bersih' | 'foto_bersih') => {
    const keyMap = { ss: 'contoh_ss', foto: 'contoh_foto', ss_bersih: 'contoh_ss_bersih', foto_bersih: 'contoh_foto_bersih' }
    const urlMap = { ss: contohSS, foto: contohFoto, ss_bersih: contohSSBersih, foto_bersih: contohFotoBersih }
    const key = keyMap[type]; const url = urlMap[type]
    try {
      const extractPath = (u: string) => {
        try { const parts = new URL(u.split('?')[0]).pathname.split('/void-members/'); return parts[1] || null }
        catch { return null }
      }
      const path = extractPath(url)
      if (path) await supabase.storage.from('void-members').remove([path])
      await supabase.from('settings').delete().eq('key', key)
      if (type === 'ss') setContohSS('')
      else if (type === 'foto') setContohFoto('')
      else if (type === 'ss_bersih') setContohSSBersih('')
      else setContohFotoBersih('')
    } catch (err: any) { alert('Gagal hapus: ' + err.message) }
  }

  const downloadPDF = () => {
    const doc = new jsPDF()
    const now = new Date().toLocaleString('id-ID')
    const data = filtered.length > 0 ? filtered : members

    // Header
    doc.setFillColor(220, 38, 38)
    doc.rect(0, 0, 210, 18, 'F')
    doc.setTextColor(255, 255, 255)
    doc.setFontSize(16)
    doc.setFont('helvetica', 'bold')
    doc.text('VOID — Laporan Data Member', 14, 12)

    // Meta info
    doc.setTextColor(80, 80, 80)
    doc.setFontSize(8)
    doc.setFont('helvetica', 'normal')
    doc.text(`Dicetak: ${now}`, 14, 24)
    doc.text(`Total data: ${data.length} pendaftar`, 14, 29)

    // Filter info
    const filterInfo = []
    if (filter !== 'all') filterInfo.push(`Status: ${filter}`)
    if (monthFilter !== 'all') {
      const [yr, mo] = monthFilter.split('-')
      filterInfo.push(`Bulan: ${new Date(parseInt(yr), parseInt(mo)-1).toLocaleDateString('id-ID', { month: 'long', year: 'numeric' })}`)
    }
    if (search) filterInfo.push(`Pencarian: "${search}"`)
    if (filterInfo.length > 0) doc.text(`Filter: ${filterInfo.join(' | ')}`, 14, 34)

    // Summary boxes
    const summaryY = filterInfo.length > 0 ? 40 : 35
    const statBoxes = [
      { label: 'Total', val: members.length, color: [60,60,60] },
      { label: 'Pending', val: counts.pending, color: [161,98,7] },
      { label: 'Approved', val: counts.approved, color: [21,128,61] },
      { label: 'Rejected', val: counts.rejected, color: [185,28,28] },
    ]
    statBoxes.forEach((s, i) => {
      const x = 14 + i * 47
      doc.setFillColor(s.color[0], s.color[1], s.color[2])
      doc.rect(x, summaryY, 44, 12, 'F')
      doc.setTextColor(255, 255, 255)
      doc.setFontSize(12)
      doc.setFont('helvetica', 'bold')
      doc.text(String(s.val), x + 5, summaryY + 8)
      doc.setFontSize(7)
      doc.setFont('helvetica', 'normal')
      doc.text(s.label, x + 22, summaryY + 8, { align: 'right' })
    })

    // Table
    autoTable(doc, {
      startY: summaryY + 18,
      head: [['#', 'Nama', 'Umur', 'No. WhatsApp', 'Status', 'Tanggal Daftar']],
      body: data.map((m, i) => [
        i + 1,
        m.nama,
        m.umur + ' th',
        m.no_wa,
        m.status.toUpperCase(),
        new Date(m.created_at).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }),
      ]),
      headStyles: { fillColor: [30, 30, 30], textColor: [255,255,255], fontStyle: 'bold', fontSize: 8 },
      bodyStyles: { fontSize: 8, textColor: [40,40,40] },
      alternateRowStyles: { fillColor: [248, 248, 248] },
      columnStyles: {
        0: { cellWidth: 10, halign: 'center' },
        1: { cellWidth: 45 },
        2: { cellWidth: 15, halign: 'center' },
        3: { cellWidth: 38 },
        4: { cellWidth: 24, halign: 'center' },
        5: { cellWidth: 35 },
      },
      didDrawCell: (hookData: any) => {
        if (hookData.section === 'body' && hookData.column.index === 4) {
          const val = hookData.cell.raw as string
          if (val === 'APPROVED') doc.setTextColor(21, 128, 61)
          else if (val === 'REJECTED') doc.setTextColor(185, 28, 28)
          else if (val === 'PENDING') doc.setTextColor(161, 98, 7)
        }
      },
      margin: { left: 14, right: 14 },
    })

    // Footer
    const pageCount = (doc as any).internal.getNumberOfPages()
    for (let i = 1; i <= pageCount; i++) {
      doc.setPage(i)
      doc.setFontSize(7)
      doc.setTextColor(160, 160, 160)
      doc.text(`VOID Member System — Halaman ${i} dari ${pageCount}`, 14, 290)
    }

    const filename = `void-members-${new Date().toISOString().slice(0,10)}.pdf`
    doc.save(filename)
  }

  const downloadXLSX = () => {
    const data = filtered.length > 0 ? filtered : members
    const rows = data.map((m, i) => ({
      'No': i + 1,
      'Nama': m.nama,
      'Umur': m.umur,
      'No. WhatsApp': m.no_wa,
      'Status': m.status,
      'Tanggal Daftar': new Date(m.created_at).toLocaleDateString('id-ID', { day: '2-digit', month: 'long', year: 'numeric' }),
      'SS TikTok': m.ss_tiktok_url,
      'Foto Muka': m.foto_muka_url,
    }))
    const ws = XLSX.utils.json_to_sheet(rows)
    // Column widths
    ws['!cols'] = [{ wch: 5 }, { wch: 25 }, { wch: 8 }, { wch: 18 }, { wch: 12 }, { wch: 22 }, { wch: 50 }, { wch: 50 }]
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, 'Members')
    const filename = `void-members-${new Date().toISOString().slice(0, 10)}.xlsx`
    XLSX.writeFile(wb, filename)
  }

  const bulkClean = async (type: 'pending' | 'all') => {
    setCleaning(true)
    try {
      const toDelete = type === 'all' ? members : members.filter(m => m.status === type)
      // Delete storage files for each member
      const paths: string[] = []
      for (const m of toDelete) {
        const extract = (url: string) => {
          try { const parts = new URL(url.split('?')[0]).pathname.split('/void-members/'); return parts[1] || null }
          catch { return null }
        }
        const p1 = extract(m.ss_tiktok_url)
        const p2 = extract(m.foto_muka_url)
        if (p1) paths.push(p1)
        if (p2) paths.push(p2)
      }
      // Delete storage in chunks of 100
      for (let i = 0; i < paths.length; i += 100) {
        await supabase.storage.from('void-members').remove(paths.slice(i, i + 100))
      }
      // Delete from DB
      const ids = toDelete.map(m => m.id)
      for (let i = 0; i < ids.length; i += 100) {
        await supabase.from('members').delete().in('id', ids.slice(i, i + 100))
      }
      // Reset submissions_log so everyone can re-register
      await supabase.from('submissions_log').delete().neq('id', '00000000-0000-0000-0000-000000000000')
      setMembers(prev => type === 'all' ? [] : prev.filter(m => m.status !== type))
      setSelected(null)
      setShowCleanup(false)
      setCleanupType(null)
    } catch (err: any) {
      alert('Gagal: ' + err.message)
    } finally { setCleaning(false) }
  }

  const activeList = activeTab === 'opmem' ? members : pembersihan

  const filtered = activeList.filter(m => {
    const matchStatus = filter === 'all' || m.status === filter
    const matchSearch = !search || m.nama.toLowerCase().includes(search.toLowerCase()) || m.no_wa.includes(search)
    const matchMonth = monthFilter === 'all' || m.created_at.startsWith(monthFilter)
    return matchStatus && matchSearch && matchMonth
  })

  const counts = {
    all: activeList.length,
    pending: activeList.filter(m => m.status === 'pending').length,
    approved: activeList.filter(m => m.status === 'approved').length,
    rejected: activeList.filter(m => m.status === 'rejected').length,
  }

  const statusColor = (s: string) =>
    s === 'approved' ? 'text-emerald-500 border-emerald-800/60 bg-emerald-950/20' :
    s === 'rejected' ? 'text-red-400 border-red-800/60 bg-red-950/20' :
    'text-yellow-400 border-yellow-800/60 bg-yellow-950/20'

  // Theme shortcuts
  const bg = t(dark, 'bg-[#111]', 'bg-zinc-50')
  const text = t(dark, 'text-white', 'text-zinc-900')
  const cardBg = t(dark, 'bg-zinc-900/30', 'bg-white')
  const cardBorder = t(dark, 'border-zinc-800/60', 'border-zinc-200')
  const inputCls = t(dark, 'bg-zinc-950/80 border-zinc-700 focus:border-red-500 text-white placeholder:text-zinc-600', 'bg-white border-zinc-300 focus:border-red-500 text-zinc-900 placeholder:text-zinc-400')
  const labelCls = t(dark, 'text-zinc-500', 'text-zinc-500')
  const topbarBg = t(dark, 'bg-zinc-950/60 border-zinc-800/60', 'bg-white/90 border-zinc-200')
  const mutedText = t(dark, 'text-zinc-500', 'text-zinc-500')
  const rowHover = t(dark, 'hover:bg-zinc-800/20', 'hover:bg-zinc-50')
  const rowBorder = t(dark, 'border-zinc-800/30', 'border-zinc-100')
  const theadBg = t(dark, 'bg-zinc-900/40', 'bg-zinc-50')
  const theadText = t(dark, 'text-zinc-500', 'text-zinc-400')
  const modalBg = t(dark, 'bg-[#141414] border-zinc-700/60', 'bg-white border-zinc-200')
  const dataBg = t(dark, 'bg-zinc-900/50 border-zinc-800/50', 'bg-zinc-50 border-zinc-200')

  if (authLoading) return (
    <div className={`min-h-screen ${bg} flex items-center justify-center`}>
      <div className="w-7 h-7 border-2 border-red-600 border-t-transparent rounded-full animate-spin" />
    </div>
  )

  if (!user) return (
    <div className={`min-h-screen ${bg} flex items-center justify-center p-4 relative overflow-hidden`}>
      <div className="absolute top-4 right-4"><ThemeToggle dark={dark} toggle={toggle} /></div>
      <div className="absolute top-0 left-0 right-0 h-[3px] bg-red-600" />
      <div className="w-full max-w-sm">
        <div className="text-center mb-8">
          <h1 className={`text-5xl font-black ${text} tracking-[0.2em]`} style={{fontFamily:'Georgia,serif'}}>
            VO<span className="text-red-600">ID</span>
          </h1>
          <div className="flex items-center gap-2 justify-center mt-3">
            <div className={`h-[1px] w-8 ${t(dark,'bg-zinc-700','bg-zinc-300')}`} />
            <p className={`${mutedText} text-[10px] uppercase tracking-[0.4em]`}>Admin Panel</p>
            <div className={`h-[1px] w-8 ${t(dark,'bg-zinc-700','bg-zinc-300')}`} />
          </div>
        </div>
        <form onSubmit={handleLogin} className={`relative border ${t(dark,'border-zinc-700/60','border-zinc-200')} ${t(dark,'bg-zinc-900/60','bg-white')} p-7 space-y-5`}>
          <div className="absolute top-0 left-0 w-3 h-3 border-t-2 border-l-2 border-red-600" />
          <div className="absolute top-0 right-0 w-3 h-3 border-t-2 border-r-2 border-red-600" />
          <div className="absolute bottom-0 left-0 w-3 h-3 border-b-2 border-l-2 border-red-600" />
          <div className="absolute bottom-0 right-0 w-3 h-3 border-b-2 border-r-2 border-red-600" />
          <div className="space-y-1.5">
            <label className={`text-[10px] uppercase tracking-[0.25em] ${labelCls}`}>Email</label>
            <input type="email" required value={email} onChange={e => { setEmail(e.target.value); setAuthError('') }}
              placeholder="admin@void.com" className={`w-full border px-4 py-3 text-sm outline-none transition-colors ${inputCls}`} />
          </div>
          <div className="space-y-1.5">
            <label className={`text-[10px] uppercase tracking-[0.25em] ${labelCls}`}>Password</label>
            <input type="password" required value={password} onChange={e => { setPassword(e.target.value); setAuthError('') }}
              placeholder="••••••••" className={`w-full border px-4 py-3 text-sm outline-none transition-colors ${inputCls}`} />
          </div>
          {authError && (
            <div className="border border-red-800/50 bg-red-950/20 px-3 py-2 flex items-center gap-2">
              <svg className="w-3.5 h-3.5 text-red-500" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12"/></svg>
              <p className="text-red-400 text-xs">{authError}</p>
            </div>
          )}
          <button type="submit" disabled={loginLoading}
            className="w-full border-2 border-red-600 bg-red-600 hover:bg-transparent hover:text-red-500 text-white py-3 text-xs uppercase tracking-[0.3em] transition-all flex items-center justify-center gap-2 disabled:opacity-50">
            {loginLoading ? <svg className="animate-spin w-4 h-4" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/></svg> : 'Masuk'}
          </button>
        </form>
      </div>
    </div>
  )

  return (
    <div className={`min-h-screen ${bg} ${text}`}>
      <div className="absolute top-0 left-0 right-0 h-[3px] bg-red-600" />

      {/* Topbar */}
      <div className={`border-b ${topbarBg} backdrop-blur-sm sticky top-0 z-30`}>
        {/* Row 1: Logo + icon actions */}
        <div className="px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-1.5 h-1.5 bg-red-600 rotate-45 flex-shrink-0" />
            <h1 className="text-base font-black tracking-widest" style={{fontFamily:'Georgia,serif'}}>VO<span className="text-red-600">ID</span></h1>
            <span className={`text-[9px] uppercase tracking-widest ${mutedText} hidden md:block ml-1`}>Admin</span>
          </div>
          <div className="flex items-center gap-1.5">
            <button onClick={() => fetchMembers()} title="Refresh"
              className={`w-8 h-8 border flex items-center justify-center transition-all ${t(dark,'border-zinc-800 text-zinc-500 hover:border-zinc-600 hover:text-zinc-300','border-zinc-200 text-zinc-400 hover:border-zinc-400 hover:text-zinc-600')}`}>
              <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"/></svg>
            </button>
            <button onClick={() => setShowCleanup(true)} title="Bersihkan Data"
              className={`w-8 h-8 border flex items-center justify-center transition-all ${t(dark,'border-zinc-800 text-zinc-500 hover:border-orange-800 hover:text-orange-400','border-zinc-200 text-zinc-400 hover:border-orange-400 hover:text-orange-500')}`}>
              <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"/></svg>
            </button>
            <ThemeToggle dark={dark} toggle={toggle} />
            <button onClick={handleLogout} title="Keluar"
              className={`w-8 h-8 border flex items-center justify-center transition-all ${t(dark,'border-zinc-800 text-zinc-500 hover:border-red-900/60 hover:text-red-400','border-zinc-200 text-zinc-400 hover:border-red-300 hover:text-red-500')}`}>
              <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"/></svg>
            </button>
          </div>
        </div>
        {/* Row 2: Tabs + Toggles — all icon/compact on mobile */}
        <div className={`px-4 pb-2.5 pt-2 flex items-center gap-2 border-t ${t(dark,'border-zinc-800/50','border-zinc-100')}`}>
          {/* Tab switcher */}
          <div className={`flex border ${t(dark,'border-zinc-800','border-zinc-200')} overflow-hidden flex-shrink-0`}>
            <button onClick={() => { setActiveTab('opmem'); setFilter('all'); setSearch(''); setMonthFilter('all') }}
              className={`px-3 py-1.5 text-[10px] uppercase tracking-widest transition-all ${activeTab === 'opmem' ? 'bg-red-600 text-white' : t(dark,'text-zinc-500 hover:text-zinc-300','text-zinc-400 hover:text-zinc-600')}`}>
              Opmem
            </button>
            <button onClick={() => { setActiveTab('pembersihan'); setFilter('all'); setSearch(''); setMonthFilter('all') }}
              className={`px-3 py-1.5 text-[10px] uppercase tracking-widest transition-all border-l ${t(dark,'border-zinc-800','border-zinc-200')} ${activeTab === 'pembersihan' ? 'bg-red-600 text-white' : t(dark,'text-zinc-500 hover:text-zinc-300','text-zinc-400 hover:text-zinc-600')}`}>
              Bersih
            </button>
          </div>
          <div className={`w-[1px] h-4 flex-shrink-0 ${t(dark,'bg-zinc-800','bg-zinc-200')}`} />
          {/* Opmem toggle — dot only on mobile, dot+text on sm+ */}
          <button onClick={toggleRegistration} disabled={togglingReg} title={`Opmem ${regOpen ? 'Buka' : 'Tutup'}`}
            className={`flex items-center gap-1.5 py-1.5 border transition-all flex-shrink-0 px-2 ${regOpen ? 'border-emerald-700 text-emerald-400' : t(dark,'border-zinc-700 text-zinc-500','border-zinc-300 text-zinc-400')}`}>
            <div className={`w-2 h-2 rounded-full flex-shrink-0 ${regOpen ? 'bg-emerald-400' : t(dark,'bg-zinc-600','bg-zinc-400')}`} />
            <span className={`text-[10px] uppercase tracking-widest hidden md:inline`}>
              {togglingReg ? '...' : `Opmem ${regOpen ? 'Buka' : 'Tutup'}`}
            </span>
          </button>
          {/* Pembersihan toggle */}
          <button onClick={togglePembersihan} disabled={togglingPembersihan} title={`Bersih ${pembersihanOpen ? 'Buka' : 'Tutup'}`}
            className={`flex items-center gap-1.5 py-1.5 border transition-all flex-shrink-0 px-2 ${pembersihanOpen ? 'border-emerald-700 text-emerald-400' : t(dark,'border-zinc-700 text-zinc-500','border-zinc-300 text-zinc-400')}`}>
            <div className={`w-2 h-2 rounded-full flex-shrink-0 ${pembersihanOpen ? 'bg-emerald-400' : t(dark,'bg-zinc-600','bg-zinc-400')}`} />
            <span className={`text-[10px] uppercase tracking-widest hidden md:inline`}>
              {togglingPembersihan ? '...' : `Bersih ${pembersihanOpen ? 'Buka' : 'Tutup'}`}
            </span>
          </button>
        </div>
      </div>

      <div className="p-5 md:p-6 space-y-5 max-w-7xl mx-auto">

        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {(['all', 'pending', 'approved', 'rejected'] as const).map(s => (
            <button key={s} onClick={() => setFilter(s)}
              className={`relative border p-4 text-left transition-all ${filter === s ? 'border-red-600 bg-red-950/10' : `${cardBorder} ${cardBg} hover:border-red-700/30`}`}>
              {filter === s && <div className="absolute top-0 left-0 right-0 h-[2px] bg-red-600" />}
              <div className={`text-3xl font-black ${text}`}>{counts[s]}</div>
              <div className={`text-[9px] uppercase tracking-[0.3em] mt-1 ${s==='pending'?'text-yellow-500':s==='approved'?'text-emerald-500':s==='rejected'?'text-red-500':mutedText}`}>
                {s === 'all' ? 'Total' : s}
              </div>
            </button>
          ))}
        </div>

        {/* Foto Contoh Section */}
        <div className={`border ${cardBorder} ${cardBg} p-4 space-y-4`}>
          <div className="flex items-center gap-2">
            <svg className="w-4 h-4 text-red-500" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"/></svg>
            <span className={`text-[10px] uppercase tracking-[0.3em] ${mutedText}`}>Foto Contoh</span>
          </div>
          {/* Opmem contoh */}
          <div>
            <p className={`text-[9px] uppercase tracking-[0.3em] ${mutedText} mb-2 flex items-center gap-2`}>
              <span className="w-1.5 h-1.5 rounded-full bg-red-500 inline-block" /> Open Member
            </p>
            <div className="grid grid-cols-2 gap-3">
              {([
                { key: 'ss' as const, label: 'SS TikTok', url: contohSS, ref: contohSSRef },
                { key: 'foto' as const, label: 'Foto Muka', url: contohFoto, ref: contohFotoRef },
              ]).map(item => (
                <div key={item.key} className="space-y-1.5">
                  <p className={`text-[9px] uppercase tracking-widest ${mutedText}`}>{item.label}</p>
                  <input ref={item.ref} type="file" accept="image/*" className="hidden"
                    onChange={e => { const f = e.target.files?.[0]; if (f) uploadContoh(f, item.key) }} />
                  <div onClick={() => item.ref.current?.click()}
                    className={`border ${t(dark,'border-zinc-700 hover:border-red-700/60','border-zinc-300 hover:border-red-400')} cursor-pointer transition-colors overflow-hidden relative`}
                    style={{ minHeight: '80px' }}>
                    {uploadingContoh === item.key ? (
                      <div className="flex items-center justify-center h-16"><svg className="animate-spin w-4 h-4 text-red-500" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/></svg></div>
                    ) : item.url ? (
                      <div className="relative group">
                        <img src={item.url} alt="" className="w-full h-20 object-cover" />
                        <div className="absolute inset-0 bg-black/0 group-hover:bg-black/50 transition-all flex items-center justify-center gap-2 opacity-0 group-hover:opacity-100">
                          <span className="text-white text-[9px] border border-white/30 px-2 py-1">Ganti</span>
                          <button type="button" onClick={e => { e.stopPropagation(); deleteContoh(item.key) }} className="text-red-300 text-[9px] border border-red-400/40 px-2 py-1 hover:bg-red-900/40 transition-colors">Hapus</button>
                        </div>
                      </div>
                    ) : (
                      <div className={`flex flex-col items-center justify-center gap-1.5 h-16 ${mutedText}`}>
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 4v16m8-8H4"/></svg>
                        <span className="text-[9px] uppercase tracking-widest">Upload</span>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
          {/* Divider */}
          <div className={`h-[1px] ${t(dark,'bg-zinc-800','bg-zinc-200')}`} />
          {/* Pembersihan contoh */}
          <div>
            <p className={`text-[9px] uppercase tracking-[0.3em] ${mutedText} mb-2 flex items-center gap-2`}>
              <span className="w-1.5 h-1.5 rounded-full bg-yellow-500 inline-block" /> Pembersihan Member
            </p>
            <div className="grid grid-cols-2 gap-3">
              {([
                { key: 'ss_bersih' as const, label: 'SS TikTok', url: contohSSBersih, ref: contohSSBersihRef },
                { key: 'foto_bersih' as const, label: 'Foto Muka', url: contohFotoBersih, ref: contohFotoBersihRef },
              ]).map(item => (
                <div key={item.key} className="space-y-1.5">
                  <p className={`text-[9px] uppercase tracking-widest ${mutedText}`}>{item.label}</p>
                  <input ref={item.ref} type="file" accept="image/*" className="hidden"
                    onChange={e => { const f = e.target.files?.[0]; if (f) uploadContoh(f, item.key) }} />
                  <div onClick={() => item.ref.current?.click()}
                    className={`border ${t(dark,'border-zinc-700 hover:border-yellow-700/60','border-zinc-300 hover:border-yellow-400')} cursor-pointer transition-colors overflow-hidden relative`}
                    style={{ minHeight: '80px' }}>
                    {uploadingContoh === item.key ? (
                      <div className="flex items-center justify-center h-16"><svg className="animate-spin w-4 h-4 text-yellow-500" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/></svg></div>
                    ) : item.url ? (
                      <div className="relative group">
                        <img src={item.url} alt="" className="w-full h-20 object-cover" />
                        <div className="absolute inset-0 bg-black/0 group-hover:bg-black/50 transition-all flex items-center justify-center gap-2 opacity-0 group-hover:opacity-100">
                          <span className="text-white text-[9px] border border-white/30 px-2 py-1">Ganti</span>
                          <button type="button" onClick={e => { e.stopPropagation(); deleteContoh(item.key) }} className="text-red-300 text-[9px] border border-red-400/40 px-2 py-1 hover:bg-red-900/40 transition-colors">Hapus</button>
                        </div>
                      </div>
                    ) : (
                      <div className={`flex flex-col items-center justify-center gap-1.5 h-16 ${mutedText}`}>
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 4v16m8-8H4"/></svg>
                        <span className="text-[9px] uppercase tracking-widest">Upload</span>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Search + Month filter + Downloads */}
        <div className="flex gap-2">
          <div className="relative flex-1">
            <svg className={`absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 ${t(dark,'text-zinc-600','text-zinc-400')}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
            <input type="text" value={search} onChange={e => setSearch(e.target.value)}
              placeholder="Cari nama atau nomor WA..."
              className={`w-full border pl-10 pr-4 py-3 text-sm outline-none transition-colors ${inputCls}`} />
          </div>
          <select value={monthFilter} onChange={e => setMonthFilter(e.target.value)}
            className={`border px-3 py-3 text-xs outline-none transition-colors cursor-pointer min-w-[130px] ${inputCls}`}>
            <option value="all">Semua Bulan</option>
            {monthOptions.map(m => {
              const [year, month] = m.split('-')
              const label = new Date(parseInt(year), parseInt(month) - 1).toLocaleDateString('id-ID', { month: 'long', year: 'numeric' })
              return <option key={m} value={m}>{label}</option>
            })}
          </select>
          {/* PDF icon */}
          <button onClick={downloadPDF} title="Download PDF"
            className={`w-11 h-11 border flex-shrink-0 flex items-center justify-center transition-all ${t(dark,'border-zinc-800 text-zinc-500 hover:border-red-800 hover:text-red-400','border-zinc-200 text-zinc-400 hover:border-red-400 hover:text-red-500')}`}>
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z"/><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v4m0 0l-2-2m2 2l2-2"/></svg>
          </button>
          {/* Excel icon */}
          <button onClick={downloadXLSX} title="Download Excel"
            className={`w-11 h-11 border flex-shrink-0 flex items-center justify-center transition-all ${t(dark,'border-zinc-800 text-zinc-500 hover:border-emerald-800 hover:text-emerald-400','border-zinc-200 text-zinc-400 hover:border-emerald-500 hover:text-emerald-600')}`}>
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"/></svg>
          </button>
        </div>

        {/* Table */}
        <div className={`border ${cardBorder} overflow-hidden`}>
          {dataLoading ? (
            <div className={`flex items-center justify-center gap-3 py-16 ${mutedText}`}>
              <div className="w-5 h-5 border-2 border-red-700 border-t-transparent rounded-full animate-spin" />
              <span className="text-xs uppercase tracking-widest">Memuat...</span>
            </div>
          ) : filtered.length === 0 ? (
            <div className={`text-center py-16 ${mutedText} text-xs uppercase tracking-widest`}>
              {search || filter !== 'all' ? 'Tidak ada hasil' : 'Belum ada pendaftar'}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className={`border-b ${cardBorder} ${theadBg}`}>
                    {['#', 'Nama', 'Umur', 'No WA', 'Status', 'Tanggal', 'Aksi'].map(h => (
                      <th key={h} className={`text-left px-4 py-3 text-[9px] uppercase tracking-[0.3em] ${theadText} font-normal whitespace-nowrap`}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((m, i) => (
                    <tr key={m.id} className={`border-b ${rowBorder} ${rowHover} transition-colors group`}>
                      <td className={`px-4 py-3 ${mutedText} text-xs`}>{i + 1}</td>
                      <td className="px-4 py-3">
                        <button onClick={() => setSelected(m)} className="text-red-500 hover:text-red-400 transition-colors font-medium">{m.nama}</button>
                      </td>
                      <td className={`px-4 py-3 ${mutedText} text-xs`}>{m.umur} th</td>
                      <td className={`px-4 py-3 ${t(dark,'text-zinc-400','text-zinc-600')} text-xs font-mono`}>{m.no_wa}</td>
                      <td className="px-4 py-3">
                        <span className={`px-2 py-1 text-[9px] uppercase tracking-widest border ${statusColor(m.status)}`}>{m.status}</span>
                      </td>
                      <td className={`px-4 py-3 ${mutedText} text-xs whitespace-nowrap`}>
                        {new Date(m.created_at).toLocaleDateString('id-ID', { day:'2-digit', month:'short', year:'numeric' })}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1.5 opacity-50 group-hover:opacity-100 transition-opacity">
                          <button onClick={() => setSelected(m)} title="Detail"
                            className={`w-7 h-7 border ${t(dark,'border-zinc-700 text-zinc-400 hover:text-white hover:border-zinc-500','border-zinc-300 text-zinc-400 hover:text-zinc-700 hover:border-zinc-400')} transition-colors flex items-center justify-center`}>
                            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"/><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"/></svg>
                          </button>
                          {m.status !== 'approved' && (
                            <button onClick={() => updateStatus(m.id, 'approved')} title="Approve"
                              className="w-7 h-7 border border-emerald-900/60 text-emerald-600 hover:bg-emerald-950/30 hover:text-emerald-400 transition-colors flex items-center justify-center">
                              <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7"/></svg>
                            </button>
                          )}
                          {m.status !== 'rejected' && (
                            <button onClick={() => updateStatus(m.id, 'rejected')} title="Reject"
                              className="w-7 h-7 border border-red-900/60 text-red-700 hover:bg-red-950/20 hover:text-red-500 transition-colors flex items-center justify-center">
                              <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M6 18L18 6M6 6l12 12"/></svg>
                            </button>
                          )}
                          <button onClick={() => setDeleteConfirm(m.id)} title="Hapus"
                            className={`w-7 h-7 border ${t(dark,'border-zinc-800','border-zinc-200')} text-zinc-500 hover:border-red-900/60 hover:text-red-500 hover:bg-red-950/10 transition-colors flex items-center justify-center`}>
                            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"/></svg>
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
        <p className={`${mutedText} text-[10px] text-center uppercase tracking-widest`}>{filtered.length} dari {members.length} pendaftar</p>
      </div>

      {/* Detail Modal */}
      {selected && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4" onClick={() => setSelected(null)}>
          <div className={`${modalBg} border w-full max-w-md max-h-[90vh] overflow-y-auto relative`} onClick={e => e.stopPropagation()}>
            <div className="absolute top-0 left-0 w-3 h-3 border-t-2 border-l-2 border-red-600" />
            <div className="absolute top-0 right-0 w-3 h-3 border-t-2 border-r-2 border-red-600" />
            <div className={`border-b ${t(dark,'border-zinc-700/50','border-zinc-200')} px-5 py-4 flex items-center justify-between`}>
              <div>
                <h3 className={`font-black ${text} tracking-wider text-sm`} style={{fontFamily:'Georgia,serif'}}>{selected.nama}</h3>
                <span className={`text-[9px] uppercase tracking-widest border px-2 py-0.5 mt-1 inline-block ${statusColor(selected.status)}`}>{selected.status}</span>
              </div>
              <button onClick={() => setSelected(null)} className={`${mutedText} hover:${text} w-8 h-8 flex items-center justify-center border ${t(dark,'border-zinc-700','border-zinc-200')} hover:border-zinc-500 transition-colors`}>
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12"/></svg>
              </button>
            </div>
            <div className="p-5 space-y-4">
              <div className="grid grid-cols-2 gap-2.5">
                {[
                  { label: 'Nama', value: selected.nama },
                  { label: 'Umur', value: `${selected.umur} tahun` },
                  { label: 'No. WhatsApp', value: selected.no_wa },
                  { label: 'Tanggal Daftar', value: new Date(selected.created_at).toLocaleString('id-ID') },
                ].map(item => (
                  <div key={item.label} className={`${dataBg} border px-3 py-2.5`}>
                    <p className={`text-[9px] uppercase tracking-widest ${mutedText} mb-1`}>{item.label}</p>
                    <p className={`${text} text-xs font-medium`}>{item.value}</p>
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                {[{ label: 'SS TikTok', url: selected.ss_tiktok_url }, { label: 'Foto Muka', url: selected.foto_muka_url }].map(img => (
                  <div key={img.label}>
                    <p className={`text-[9px] uppercase tracking-widest ${mutedText} mb-2`}>{img.label}</p>
                    <a href={img.url} target="_blank" rel="noopener noreferrer" className="block relative group">
                      <img src={img.url} alt={img.label} className={`w-full aspect-square object-cover border ${t(dark,'border-zinc-700/50','border-zinc-200')} group-hover:border-red-600/60 transition-colors`} />
                      <div className="absolute inset-0 bg-black/0 group-hover:bg-black/40 transition-all flex items-center justify-center opacity-0 group-hover:opacity-100">
                        <span className="text-white text-[9px] uppercase tracking-widest flex items-center gap-1">
                          <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14"/></svg>
                          Buka
                        </span>
                      </div>
                    </a>
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button onClick={() => updateStatus(selected.id, 'approved')} disabled={selected.status === 'approved'}
                  className="border border-emerald-800/60 text-emerald-500 hover:bg-emerald-950/20 disabled:opacity-30 py-2.5 text-[10px] uppercase tracking-widest transition-colors flex items-center justify-center gap-1.5">
                  <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7"/></svg> Approve
                </button>
                <button onClick={() => updateStatus(selected.id, 'rejected')} disabled={selected.status === 'rejected'}
                  className="border border-red-900/60 text-red-500 hover:bg-red-950/20 disabled:opacity-30 py-2.5 text-[10px] uppercase tracking-widest transition-colors flex items-center justify-center gap-1.5">
                  <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M6 18L18 6M6 6l12 12"/></svg> Reject
                </button>
              </div>
              <a href={`https://wa.me/${selected.no_wa.replace(/^0/, '62')}`} target="_blank" rel="noopener noreferrer"
                className={`flex items-center justify-center gap-2 w-full border ${t(dark,'border-zinc-700/50 hover:border-zinc-500','border-zinc-200 hover:border-zinc-400')} ${mutedText} hover:${text} py-2.5 text-[10px] uppercase tracking-widest transition-all`}>
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z"/></svg>
                Hubungi via WhatsApp
              </a>
              <button onClick={() => setDeleteConfirm(selected.id)}
                className={`flex items-center justify-center gap-2 w-full border ${t(dark,'border-zinc-800/60','border-zinc-200')} hover:border-red-900/60 ${mutedText} hover:text-red-500 py-2.5 text-[10px] uppercase tracking-widest transition-all`}>
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"/></svg>
                Hapus Data
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirm */}
      {deleteConfirm && (
        <div className="fixed inset-0 bg-black/85 backdrop-blur-sm z-[60] flex items-center justify-center p-4">
          <div className={`${modalBg} border w-full max-w-xs p-6 space-y-5 text-center`}>
            <div className="w-12 h-12 mx-auto border border-red-900/60 bg-red-950/20 flex items-center justify-center">
              <svg className="w-6 h-6 text-red-500" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"/></svg>
            </div>
            <div>
              <h3 className={`${text} font-bold text-sm uppercase tracking-widest`}>Hapus Data?</h3>
              <p className={`${mutedText} text-xs mt-2`}>Data ini akan dihapus permanen.</p>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button onClick={() => setDeleteConfirm(null)} className={`border ${t(dark,'border-zinc-700 text-zinc-400 hover:text-white','border-zinc-200 text-zinc-500 hover:text-zinc-800')} py-2.5 text-xs uppercase tracking-widest transition-colors`}>Batal</button>
              <button onClick={() => deleteMember(deleteConfirm)} className="border border-red-700 bg-red-700/20 text-red-400 hover:bg-red-700 hover:text-white py-2.5 text-xs uppercase tracking-widest transition-all">Hapus</button>
            </div>
          </div>
        </div>
      )}

      {/* Cleanup Modal */}
      {showCleanup && (
        <div className="fixed inset-0 bg-black/85 backdrop-blur-sm z-[60] flex items-center justify-center p-4">
          <div className={`${modalBg} border w-full max-w-sm p-6 space-y-5`}>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 border border-orange-800/60 bg-orange-950/20 flex items-center justify-center">
                  <svg className="w-5 h-5 text-orange-400" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"/></svg>
                </div>
                <div>
                  <h3 className={`${text} font-black text-sm uppercase tracking-widest`}>Pembersihan</h3>
                  <p className={`${mutedText} text-[10px] mt-0.5`}>Pilih data yang ingin dihapus</p>
                </div>
              </div>
              <button onClick={() => { setShowCleanup(false); setCleanupType(null) }}
                className={`w-7 h-7 border ${t(dark,'border-zinc-700','border-zinc-200')} flex items-center justify-center ${mutedText} hover:${text} transition-colors`}>
                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12"/></svg>
              </button>
            </div>

            {/* Options */}
            <div className="space-y-2">
              {([
                { type: 'pending', label: 'Hapus semua Pending', count: counts.pending, color: 'text-yellow-400 border-yellow-800/60 hover:bg-yellow-950/20' },
                { type: 'all', label: 'Hapus SEMUA Member', count: counts.all, color: 'text-red-500 border-red-700 hover:bg-red-950/30' },
              ] as const).map(opt => (
                <button key={opt.type} onClick={() => setCleanupType(opt.type)}
                  className={`w-full flex items-center justify-between px-4 py-3 border transition-all text-left ${cleanupType === opt.type ? opt.color + ' ' + (opt.type === 'all' ? 'bg-red-950/30' : '') : t(dark,'border-zinc-800 hover:border-zinc-700','border-zinc-200 hover:border-zinc-300')} ${cleanupType === opt.type ? opt.color : mutedText}`}>
                  <span className="text-xs uppercase tracking-widest">{opt.label}</span>
                  <span className={`text-sm font-black ${cleanupType === opt.type ? '' : t(dark,'text-zinc-500','text-zinc-400')}`}>{opt.count}</span>
                </button>
              ))}
            </div>

            {/* Warning */}
            {cleanupType && (
              <div className="border border-orange-900/50 bg-orange-950/20 px-4 py-3 space-y-1">
                <p className="text-orange-400 text-[10px] uppercase tracking-widest font-bold">Perhatian</p>
                <p className="text-orange-300/70 text-xs leading-relaxed">
                  {cleanupType === 'all' ? 'Semua' : `Semua data ${cleanupType}`} member akan dihapus permanen beserta foto di storage. Submissions log juga direset sehingga semua orang bisa daftar ulang.
                </p>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2">
              <button onClick={() => { setShowCleanup(false); setCleanupType(null) }}
                className={`border ${t(dark,'border-zinc-700 text-zinc-400 hover:text-white','border-zinc-200 text-zinc-500 hover:text-zinc-800')} py-2.5 text-xs uppercase tracking-widest transition-colors`}>
                Batal
              </button>
              <button onClick={() => cleanupType && bulkClean(cleanupType)}
                disabled={!cleanupType || cleaning}
                className="border border-red-700 bg-red-700/20 text-red-400 hover:bg-red-700 hover:text-white disabled:opacity-30 disabled:cursor-not-allowed py-2.5 text-xs uppercase tracking-widest transition-all flex items-center justify-center gap-2">
                {cleaning ? (
                  <><svg className="animate-spin w-3.5 h-3.5" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/></svg> Memproses...</>
                ) : 'Bersihkan'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}