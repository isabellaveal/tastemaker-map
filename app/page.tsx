'use client'

import { useEffect, useState, useCallback } from 'react'
import { supabase } from '@/lib/supabase'
import { VERTICALS, TIERS, TIER_COLORS, STATUS_COLORS, OVERVIEW_VERTICALS, SEED_TASTEMAKERS, SEED_SONGS } from '@/lib/data'

// ── Types ─────────────────────────────────────────────────────────────────────
type Tastemaker = {
  id?: number
  name: string
  vertical: string
  type: string
  tier: string
  platform: string
  link: string
  followers: string
  followers_num: number
  why_matters: string
  artists: string
  email: string
  notes: string
  last_updated: string
}

type Song = {
  id?: number
  song: string
  artist: string
  vertical: string
  first_creator: string
  first_fan_page: string
  first_media: string
  first_amplifier: string
  timeline_notes: string
  key_insight: string
  next_step: string
  source_link: string
  status: string
}

type Page = 'overview' | 'database' | 'verticals' | 'songs' | 'definitions'

// ── Badge ─────────────────────────────────────────────────────────────────────
function Badge({ cls, text }: { cls: string; text: string }) {
  return <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium whitespace-nowrap ${cls}`}>{text}</span>
}

function TierBadge({ tier }: { tier: string }) {
  return <Badge cls={TIER_COLORS[tier] || 'bg-gray-500/20 text-gray-400'} text={tier || '—'} />
}

function StatusBadge({ status }: { status: string }) {
  return <Badge cls={STATUS_COLORS[status] || 'bg-gray-500/20 text-gray-400'} text={status || '—'} />
}

function LinkBtn({ url }: { url: string }) {
  if (!url || url === 'TBD' || url.startsWith('TBD') || url === '')
    return <span className="text-xs text-zinc-600">—</span>
  return (
    <a href={url} target="_blank" rel="noopener noreferrer"
      className="text-xs text-[#e8ff47] border border-[#e8ff47]/20 px-2 py-0.5 rounded hover:bg-[#e8ff47]/10 transition-colors">
      Open Link ↗
    </a>
  )
}

// ── Main App ──────────────────────────────────────────────────────────────────
export default function Home() {
  const [page, setPage] = useState<Page>('overview')
  const [tastemakers, setTastemakers] = useState<Tastemaker[]>([])
  const [songs, setSongs] = useState<Song[]>([])
  const [loading, setLoading] = useState(true)
  const [seeded, setSeeded] = useState(false)
  const [search, setSearch] = useState('')
  const [filters, setFilters] = useState<Record<string, string>>({})
  const [viewMode, setViewMode] = useState<'table' | 'card'>('table')
  const [activeVertical, setActiveVertical] = useState(VERTICALS[0])
  const [modal, setModal] = useState<string | null>(null)
  const [editTarget, setEditTarget] = useState<Tastemaker | Song | null>(null)
  const [detailTarget, setDetailTarget] = useState<Tastemaker | null>(null)
  const [saving, setSaving] = useState(false)

  // ── Load data ───────────────────────────────────────────────────────────────
  const loadData = useCallback(async () => {
    const [{ data: tm }, { data: sg }] = await Promise.all([
      supabase.from('tastemakers').select('*').order('vertical').order('followers_num', { ascending: false }),
      supabase.from('songs').select('*').order('id'),
    ])
    if (tm) setTastemakers(tm)
    if (sg) setSongs(sg)
    setLoading(false)
    return { tmCount: tm?.length || 0 }
  }, [])

  useEffect(() => {
    const init = async () => {
      const { tmCount } = await loadData()
      // Seed if empty
      if (tmCount === 0 && !seeded) {
        setSeeded(true)
        await supabase.from('tastemakers').insert(SEED_TASTEMAKERS)
        await supabase.from('songs').insert(SEED_SONGS)
        await loadData()
      }
    }
    init()
  }, [loadData, seeded])

  // ── Filtered data ────────────────────────────────────────────────────────────
  const filtered = tastemakers.filter(t => {
    const s = search.toLowerCase()
    if (s && !([t.name, t.vertical, t.tier, t.type, t.platform, t.artists, t.why_matters, t.email, t.notes]
      .some(v => v && v.toLowerCase().includes(s)))) return false
    if (filters.vertical && t.vertical !== filters.vertical) return false
    if (filters.tier && t.tier !== filters.tier) return false
    if (filters.type && t.type !== filters.type) return false
    return true
  })

  const filteredSongs = songs.filter(s => {
    if (!search) return true
    const q = search.toLowerCase()
    return [s.song, s.artist, s.vertical, s.key_insight, s.timeline_notes].some(v => v && v.toLowerCase().includes(q))
  })

  // ── CRUD ─────────────────────────────────────────────────────────────────────
  const deleteTM = async (id: number) => {
    if (!confirm('Delete this entry?')) return
    await supabase.from('tastemakers').delete().eq('id', id)
    setTastemakers(prev => prev.filter(t => t.id !== id))
  }

  const deleteSong = async (id: number) => {
    if (!confirm('Delete this case study?')) return
    await supabase.from('songs').delete().eq('id', id)
    setSongs(prev => prev.filter(s => s.id !== id))
  }

  const saveTM = async (data: Tastemaker) => {
    setSaving(true)
    const followers_num = parseFollowers(data.followers)
    const payload = { ...data, followers_num }
    if (data.id) {
      await supabase.from('tastemakers').update(payload).eq('id', data.id)
      setTastemakers(prev => prev.map(t => t.id === data.id ? { ...t, ...payload } : t))
    } else {
      const { data: inserted } = await supabase.from('tastemakers').insert(payload).select().single()
      if (inserted) setTastemakers(prev => [...prev, inserted].sort((a, b) => {
        if (a.vertical !== b.vertical) return VERTICALS.indexOf(a.vertical) - VERTICALS.indexOf(b.vertical)
        return (b.followers_num || 0) - (a.followers_num || 0)
      }))
    }
    setSaving(false)
    setModal(null)
    setEditTarget(null)
  }

  const saveSong = async (data: Song) => {
    setSaving(true)
    if (data.id) {
      await supabase.from('songs').update(data).eq('id', data.id)
      setSongs(prev => prev.map(s => s.id === data.id ? { ...s, ...data } : s))
    } else {
      const { data: inserted } = await supabase.from('songs').insert(data).select().single()
      if (inserted) setSongs(prev => [...prev, inserted])
    }
    setSaving(false)
    setModal(null)
    setEditTarget(null)
  }

  function parseFollowers(str: string): number {
    if (!str || str === 'TBD') return 0
    const s = str.replace(/,/g, '').trim()
    if (s.endsWith('M')) return parseFloat(s) * 1000000
    if (s.endsWith('K')) return parseFloat(s) * 1000
    return parseFloat(s) || 0
  }

  const navigate = (p: Page) => {
    setPage(p); setSearch(''); setFilters({}); setModal(null); setEditTarget(null); setDetailTarget(null)
  }

  const applyFilter = (k: string, v: string) => {
    setPage('database'); setFilters({ [k]: v }); setSearch('')
  }

  const exportCSV = () => {
    const fields = ['name', 'vertical', 'type', 'tier', 'platform', 'followers', 'why_matters', 'artists', 'email', 'link', 'notes']
    const rows = [fields.join(','), ...filtered.map(r => fields.map(f => JSON.stringify((r as any)[f] || '')).join(','))]
    const blob = new Blob([rows.join('\n')], { type: 'text/csv' })
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'tastemakers.csv'; a.click()
  }

  const types: string[] = Array.from(new Set(tastemakers.map(t => t.type).filter((x): x is string => Boolean(x)))).sort()

  // ── Grouped for table ────────────────────────────────────────────────────────
  const grouped: Record<string, Tastemaker[]> = {}
  filtered.forEach(t => {
    if (!grouped[t.vertical]) grouped[t.vertical] = []
    grouped[t.vertical].push(t)
  })

  if (loading) return (
    <div className="flex items-center justify-center h-screen bg-[#0a0a0a]">
      <div className="text-center">
        <div className="text-[#e8ff47] text-sm font-medium tracking-widest uppercase mb-2">Loading</div>
        <div className="text-zinc-600 text-sm">Connecting to database…</div>
      </div>
    </div>
  )

  return (
    <div className="flex h-screen overflow-hidden bg-[#0a0a0a] text-[#f0f0f0]">

      {/* ── Sidebar ── */}
      <aside className="w-[220px] min-w-[220px] bg-[#111] border-r border-white/[0.08] flex flex-col">
        <div className="px-4 py-5 border-b border-white/[0.08]">
          <div className="text-[11px] font-semibold tracking-widest uppercase text-[#e8ff47]">Tastemaker Map</div>
          <div className="text-[10px] text-zinc-600 mt-1 leading-relaxed">Fan Pages · Creators · Media · Scene Drivers</div>
        </div>
        <nav className="flex-1 p-2 overflow-y-auto">
          <div className="text-[10px] uppercase tracking-widest text-zinc-600 px-2.5 pt-3 pb-1">Navigation</div>
          {([
            ['overview', 'Overview', 'ti-layout-dashboard'],
            ['database', 'Master Database', 'ti-database'],
            ['verticals', 'Vertical Deep Dives', 'ti-layers-intersect'],
            ['songs', 'Song Case Studies', 'ti-music'],
            ['definitions', 'Definitions', 'ti-book-2'],
          ] as [Page, string, string][]).map(([p, label, icon]) => (
            <button key={p} onClick={() => navigate(p)}
              className={`w-full flex items-center gap-2 px-2.5 py-2 rounded-md text-[13px] mb-0.5 transition-all text-left
                ${page === p ? 'bg-[#e8ff47]/12 text-[#e8ff47] border border-[#e8ff47]/20' : 'text-zinc-400 hover:bg-[#1a1a1a] hover:text-zinc-200'}`}>
              <i className={`ti ${icon} text-sm w-4 text-center`} />
              {label}
            </button>
          ))}
        </nav>
        <div className="p-3 border-t border-white/[0.08] space-y-1.5">
          {[
            ['Total Entries', tastemakers.length, 'text-[#e8ff47]'],
            ['Ground Zero', tastemakers.filter(t => t.tier?.includes('Ground Zero')).length, 'text-[#e8ff47]'],
            ['With Email', tastemakers.filter(t => t.email?.includes('@')).length, 'text-[#e8ff47]'],
            ['Needs Research', tastemakers.filter(t => !t.link || t.link === 'TBD' || t.link === '').length, 'text-yellow-400'],
          ].map(([label, val, cls]) => (
            <div key={label as string} className="bg-[#1a1a1a] rounded-md px-2.5 py-1.5 flex justify-between items-center text-[11px]">
              <span className="text-zinc-500">{label as string}</span>
              <span className={`font-semibold font-mono ${cls as string}`}>{val as number}</span>
            </div>
          ))}
        </div>
      </aside>

      {/* ── Main ── */}
      <div className="flex-1 flex flex-col overflow-hidden">

        {/* Topbar */}
        <header className="flex items-center gap-3 px-5 py-3 border-b border-white/[0.08] bg-[#0a0a0a] min-h-[53px]">
          <div className="text-[14px] font-medium flex-1">
            {{ overview: 'Overview', database: 'Master Tastemaker Database', verticals: 'Vertical Deep Dives', songs: 'Song Case Studies', definitions: 'Definitions & Settings' }[page]}
          </div>
          {['database', 'songs'].includes(page) && (
            <div className="flex items-center gap-2 bg-[#1a1a1a] border border-white/[0.08] rounded-md px-3 py-1.5 min-w-[260px]">
              <i className="ti ti-search text-zinc-500 text-sm" />
              <input className="bg-transparent outline-none text-sm flex-1 text-[#f0f0f0] placeholder-zinc-600"
                placeholder="Search name, artist, vertical, tier…"
                value={search} onChange={e => setSearch(e.target.value)} />
            </div>
          )}
          {page === 'database' && (
            <>
              <div className="flex gap-1">
                {(['table', 'card'] as const).map(v => (
                  <button key={v} onClick={() => setViewMode(v)}
                    className={`w-8 h-8 flex items-center justify-center rounded border text-xs transition-colors
                      ${viewMode === v ? 'bg-[#1a1a1a] text-zinc-300 border-white/[0.14]' : 'border-white/[0.08] text-zinc-500 hover:bg-[#1a1a1a]'}`}>
                    <i className={`ti ${v === 'table' ? 'ti-table' : 'ti-layout-grid'}`} />
                  </button>
                ))}
              </div>
              <button onClick={exportCSV} className="flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-white/[0.14] bg-[#1a1a1a] text-zinc-400 text-xs hover:text-zinc-200 transition-colors">
                <i className="ti ti-download" /> Export
              </button>
              <button onClick={() => { setEditTarget(null); setModal('addTM') }}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#e8ff47] text-black text-xs font-semibold hover:opacity-90 transition-opacity">
                <i className="ti ti-plus" /> Add Entry
              </button>
            </>
          )}
          {page === 'songs' && (
            <button onClick={() => { setEditTarget(null); setModal('addSong') }}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#e8ff47] text-black text-xs font-semibold hover:opacity-90">
              <i className="ti ti-plus" /> Add Case Study
            </button>
          )}
        </header>

        {/* Content */}
        <main className="flex-1 overflow-y-auto p-5">

          {/* ── OVERVIEW ── */}
          {page === 'overview' && (
            <div>
              <div className="grid grid-cols-5 gap-3 mb-6">
                {[
                  ['Total Entries', tastemakers.length, 'text-[#e8ff47]'],
                  ['Ground Zero', tastemakers.filter(t => t.tier?.includes('Ground Zero')).length, 'text-[#e8ff47]'],
                  ['Edit Pages', tastemakers.filter(t => t.tier === 'Edit Page').length, 'text-[#e8ff47]'],
                  ['Confirmed Emails', tastemakers.filter(t => t.email?.includes('@')).length, 'text-[#e8ff47]'],
                  ['Needs Research', tastemakers.filter(t => !t.link || t.link === 'TBD' || t.link === '').length, 'text-yellow-400'],
                ].map(([label, val, cls]) => (
                  <div key={label as string} className="bg-[#111] border border-white/[0.08] rounded-lg p-3.5">
                    <div className="text-[11px] text-zinc-500 uppercase tracking-wider mb-1">{label as string}</div>
                    <div className={`text-[26px] font-semibold font-mono ${cls as string}`}>{val as number}</div>
                  </div>
                ))}
              </div>

              <div className="flex gap-2 flex-wrap mb-6">
                {[
                  ['🎯 Ground Zero Tastemakers', 'tier', 'Ground Zero Tastemaker'],
                  ['⚡ Ground Zero Influencers', 'tier', 'Ground Zero Influencer'],
                  ['✂️ Fan Pages & Edit Accounts', 'vertical', 'Fan Pages & Music Curation'],
                  ['🤠 Southern Country', 'vertical', 'Southern Country'],
                  ['🌵 Americana Red Dirt', 'vertical', 'Americana Red Dirt'],
                  ['📰 Media / Press Only', 'tier', 'Media / Press'],
                ].map(([label, k, v]) => (
                  <button key={label} onClick={() => applyFilter(k, v)}
                    className="flex items-center gap-1 px-3 py-1.5 border border-white/[0.08] rounded-full text-xs text-zinc-500 bg-[#1a1a1a] hover:border-[#e8ff47]/50 hover:text-[#e8ff47] hover:bg-[#e8ff47]/10 transition-all">
                    {label}
                  </button>
                ))}
              </div>

              <div className="text-[13px] font-medium uppercase tracking-wider text-zinc-500 mb-3">Vertical Overview</div>
              {OVERVIEW_VERTICALS.map(v => {
                const count = tastemakers.filter(t => t.vertical === v.name).length
                return (
                  <div key={v.name} className="bg-[#111] border border-white/[0.08] rounded-xl p-4 mb-2.5">
                    <div className="flex items-start justify-between mb-3">
                      <div>
                        <div className="text-[15px] font-medium">{v.name}</div>
                        <div className="text-xs text-zinc-500 mt-0.5 max-w-xl">{v.desc}</div>
                      </div>
                      <div className="flex items-center gap-2 ml-3 shrink-0">
                        <StatusBadge status={v.status} />
                        <span className="bg-zinc-800 text-zinc-400 text-[11px] font-mono px-2 py-0.5 rounded">{count} entries</span>
                      </div>
                    </div>
                    <div className="grid grid-cols-3 gap-2.5">
                      {[
                        ['Key Artists', v.artists],
                        ['Ground Zero Tastemakers', v.groundZero],
                        ['Top Media / Press', v.media || '—'],
                        ['Recommended Start Point', v.startPoint],
                        ['Notes', v.notes],
                      ].map(([label, val]) => (
                        <div key={label}>
                          <div className="text-[10px] uppercase tracking-wider text-zinc-600 mb-0.5">{label}</div>
                          <div className="text-xs text-zinc-400 leading-relaxed">{val}</div>
                        </div>
                      ))}
                      <div className="flex items-end">
                        <button onClick={() => { setActiveVertical(v.name); navigate('verticals') }}
                          className="flex items-center gap-1 px-2.5 py-1.5 border border-white/[0.14] rounded-md text-xs text-zinc-400 bg-[#1a1a1a] hover:text-zinc-200 transition-colors">
                          Deep Dive <i className="ti ti-arrow-right" />
                        </button>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          )}

          {/* ── DATABASE ── */}
          {page === 'database' && (
            <div>
              {/* Filter bar */}
              <div className="flex gap-2 flex-wrap items-center py-3">
                {[
                  ['vertical', VERTICALS],
                  ['tier', TIERS],
                  ['type', types],
                ].map(([key, opts]) => (
                  <select key={key as string}
                    className="bg-[#1a1a1a] border border-white/[0.08] rounded-md text-zinc-400 px-2.5 py-1.5 text-xs outline-none cursor-pointer hover:border-white/[0.14]"
                    value={filters[key as string] || ''}
                    onChange={e => {
                      const val = e.target.value
                      setFilters(prev => { const n = { ...prev }; if (val) n[key as string] = val; else delete n[key as string]; return n })
                    }}>
                    <option value="">{(key as string).charAt(0).toUpperCase() + (key as string).slice(1)}</option>
                    {(opts as string[]).map(o => <option key={o} value={o}>{o}</option>)}
                  </select>
                ))}
                {Object.values(filters).some(Boolean) && (
                  <button onClick={() => setFilters({})}
                    className="flex items-center gap-1 px-2.5 py-1.5 border border-white/[0.08] rounded-md text-xs text-zinc-500 bg-[#1a1a1a] hover:text-zinc-300">
                    <i className="ti ti-x" /> Clear
                  </button>
                )}
                <span className="text-xs text-zinc-600 ml-auto">{filtered.length} of {tastemakers.length} entries</span>
              </div>

              {filtered.length === 0 ? (
                <div className="text-center py-16 text-zinc-600">
                  <i className="ti ti-file-off text-3xl block mb-3" />
                  No entries match your filters.
                </div>
              ) : viewMode === 'card' ? (
                <div className="grid grid-cols-[repeat(auto-fill,minmax(280px,1fr))] gap-3">
                  {filtered.map(t => (
                    <div key={t.id} onClick={() => setDetailTarget(t)}
                      className="bg-[#111] border border-white/[0.08] rounded-xl p-3.5 cursor-pointer hover:border-white/[0.14] hover:bg-[#1a1a1a] transition-all">
                      <div className="text-sm font-medium mb-1.5">{t.name}</div>
                      <div className="mb-2"><TierBadge tier={t.tier} /></div>
                      {[['Vertical', t.vertical], ['Platform', t.platform], ['Followers', t.followers], ['Artists', t.artists]].map(([l, v]) => v ? (
                        <div key={l} className="text-xs text-zinc-400 mb-1">
                          <span className="text-[10px] uppercase tracking-wider text-zinc-600 block">{l}</span>{v}
                        </div>
                      ) : null)}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="border border-white/[0.08] rounded-lg overflow-x-auto">
                  <table className="w-full text-[13px] border-collapse">
                    <thead>
                      <tr>
                        {['Name', 'Tier', 'Platform', 'Followers ↓', 'Why They Matter', 'Artists', 'Email', 'Link', ''].map(h => (
                          <th key={h} className="bg-[#111] px-3 py-2.5 text-left text-[11px] uppercase tracking-wider text-zinc-500 border-b border-white/[0.08] whitespace-nowrap sticky top-0 z-10">{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {Object.entries(grouped).map(([vert, items]) => (
                        <>
                          <tr key={`divider-${vert}`}>
                            <td colSpan={9} className="px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-500 bg-[#1a1a1a] border-b border-white/[0.08]">
                              {vert} — {items.length} entries
                            </td>
                          </tr>
                          {items.map(t => (
                            <tr key={t.id} className="border-b border-white/[0.05] hover:bg-[#111] transition-colors">
                              <td className="px-3 py-2.5 font-medium cursor-pointer hover:text-[#e8ff47] min-w-[140px]" onClick={() => setDetailTarget(t)}>{t.name}</td>
                              <td className="px-3 py-2.5"><TierBadge tier={t.tier} /></td>
                              <td className="px-3 py-2.5 text-zinc-400 text-xs whitespace-nowrap">{t.platform}</td>
                              <td className="px-3 py-2.5 text-zinc-400 text-xs font-mono whitespace-nowrap">{t.followers || '—'}</td>
                              <td className="px-3 py-2.5 text-xs text-zinc-400 max-w-[220px] truncate">{t.why_matters}</td>
                              <td className="px-3 py-2.5 text-xs text-zinc-500 max-w-[160px] truncate">{t.artists || '—'}</td>
                              <td className="px-3 py-2.5 text-xs text-green-400 max-w-[160px] truncate">{t.email?.includes('@') ? t.email : ''}</td>
                              <td className="px-3 py-2.5"><LinkBtn url={t.link} /></td>
                              <td className="px-3 py-2.5">
                                <div className="flex gap-1">
                                  <button onClick={() => { setEditTarget(t); setModal('editTM') }}
                                    className="p-1.5 rounded border border-white/[0.08] text-zinc-500 hover:text-zinc-300 text-xs"><i className="ti ti-edit" /></button>
                                  <button onClick={() => deleteTM(t.id!)}
                                    className="p-1.5 rounded border border-red-500/20 text-red-500/60 hover:text-red-400 hover:bg-red-500/10 text-xs"><i className="ti ti-trash" /></button>
                                </div>
                              </td>
                            </tr>
                          ))}
                        </>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* ── VERTICALS ── */}
          {page === 'verticals' && (
            <div>
              <div className="flex gap-1.5 flex-wrap mb-5">
                {VERTICALS.map(v => (
                  <button key={v} onClick={() => setActiveVertical(v)}
                    className={`px-3 py-1.5 rounded-md text-xs font-medium border transition-all
                      ${activeVertical === v ? 'bg-[#e8ff47] text-black border-[#e8ff47]' : 'bg-[#1a1a1a] text-zinc-400 border-white/[0.08] hover:text-zinc-200'}`}>
                    {v}
                  </button>
                ))}
              </div>
              {(() => {
                const v = OVERVIEW_VERTICALS.find(o => o.name === activeVertical)!
                const related = tastemakers.filter(t => t.vertical === activeVertical).sort((a, b) => (b.followers_num || 0) - (a.followers_num || 0))
                return (
                  <>
                    <div className="bg-[#111] border border-white/[0.08] rounded-xl p-5 mb-4">
                      <div className="flex items-start justify-between mb-4">
                        <div>
                          <div className="text-[18px] font-medium mb-1">{v.name}</div>
                          <div className="text-sm text-zinc-400 max-w-xl">{v.desc}</div>
                        </div>
                        <StatusBadge status={v.status} />
                      </div>
                      <div className="grid grid-cols-3 gap-4">
                        {[
                          ['Key Artists', v.artists],
                          ['Ground Zero Tastemakers', v.groundZero],
                          ['Top Media / Press', v.media || '—'],
                          ['Recommended Start Point', v.startPoint],
                          ['Notes', v.notes],
                        ].map(([label, val]) => (
                          <div key={label}>
                            <div className="text-[10px] uppercase tracking-wider text-zinc-600 mb-1">{label}</div>
                            <div className="text-sm text-zinc-400 leading-relaxed">{val}</div>
                          </div>
                        ))}
                      </div>
                    </div>
                    <div className="flex items-center justify-between mb-3">
                      <div className="text-[13px] font-medium uppercase tracking-wider text-zinc-500">
                        Entries in This Vertical ({related.length}) — sorted by followers
                      </div>
                      <button onClick={() => { applyFilter('vertical', activeVertical) }}
                        className="text-xs px-2.5 py-1.5 border border-white/[0.08] rounded-md text-zinc-500 bg-[#1a1a1a] hover:text-zinc-300">
                        View in Database
                      </button>
                    </div>
                    {related.length === 0 ? (
                      <div className="text-center py-12 text-zinc-600 text-sm">No entries for this vertical yet.</div>
                    ) : (
                      <div className="border border-white/[0.08] rounded-lg overflow-x-auto">
                        <table className="w-full text-[13px] border-collapse">
                          <thead>
                            <tr>{['Name', 'Tier', 'Platform', 'Followers ↓', 'Why They Matter', 'Artists', 'Link'].map(h => (
                              <th key={h} className="bg-[#111] px-3 py-2.5 text-left text-[11px] uppercase tracking-wider text-zinc-500 border-b border-white/[0.08] whitespace-nowrap sticky top-0">{h}</th>
                            ))}</tr>
                          </thead>
                          <tbody>
                            {related.map(t => (
                              <tr key={t.id} className="border-b border-white/[0.05] hover:bg-[#111] transition-colors">
                                <td className="px-3 py-2.5 font-medium cursor-pointer hover:text-[#e8ff47]" onClick={() => setDetailTarget(t)}>{t.name}</td>
                                <td className="px-3 py-2.5"><TierBadge tier={t.tier} /></td>
                                <td className="px-3 py-2.5 text-xs text-zinc-400">{t.platform}</td>
                                <td className="px-3 py-2.5 text-xs font-mono text-zinc-400">{t.followers || '—'}</td>
                                <td className="px-3 py-2.5 text-xs text-zinc-400 max-w-[240px] truncate">{t.why_matters}</td>
                                <td className="px-3 py-2.5 text-xs text-zinc-500 max-w-[160px] truncate">{t.artists || '—'}</td>
                                <td className="px-3 py-2.5"><LinkBtn url={t.link} /></td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </>
                )
              })()}
            </div>
          )}

          {/* ── SONGS ── */}
          {page === 'songs' && (
            <div>
              {filteredSongs.length === 0 ? (
                <div className="text-center py-16 text-zinc-600">
                  <i className="ti ti-music-off text-3xl block mb-3" />
                  No case studies yet.
                </div>
              ) : filteredSongs.map(s => (
                <div key={s.id} className="bg-[#111] border border-white/[0.08] rounded-lg p-4 mb-2.5 hover:border-white/[0.14] transition-colors">
                  <div className="flex items-start justify-between">
                    <div>
                      <div className="text-[15px] font-medium">{s.song}</div>
                      <div className="text-sm text-zinc-400">{s.artist}</div>
                    </div>
                    <div className="flex items-center gap-2 ml-3 shrink-0">
                      <span className="bg-zinc-800 text-zinc-400 text-[11px] px-2 py-0.5 rounded">{s.vertical}</span>
                      <StatusBadge status={s.status} />
                      <button onClick={() => { setEditTarget(s); setModal('editSong') }}
                        className="p-1.5 rounded border border-white/[0.08] text-zinc-500 hover:text-zinc-300 text-xs"><i className="ti ti-edit" /></button>
                      <button onClick={() => deleteSong(s.id!)}
                        className="p-1.5 rounded border border-red-500/20 text-red-500/60 hover:text-red-400 text-xs"><i className="ti ti-trash" /></button>
                    </div>
                  </div>
                  <div className="grid grid-cols-4 gap-3 mt-3">
                    {[
                      ['First Creator', s.first_creator],
                      ['First Fan Page', s.first_fan_page],
                      ['First Media Page', s.first_media],
                      ['First Major Amplifier', s.first_amplifier],
                    ].map(([l, v]) => (
                      <div key={l}>
                        <div className="text-[10px] uppercase tracking-wider text-zinc-600">{l}</div>
                        <div className="text-xs text-zinc-400 mt-0.5 leading-relaxed">{v || '—'}</div>
                      </div>
                    ))}
                  </div>
                  {s.timeline_notes && <div className="mt-2.5 text-xs text-zinc-500 italic leading-relaxed">{s.timeline_notes}</div>}
                  {s.key_insight && (
                    <div className="mt-2 p-2.5 bg-[#e8ff47]/10 border border-[#e8ff47]/15 rounded-md">
                      <div className="text-[10px] uppercase tracking-wider text-[#e8ff47] font-semibold mb-1">Key Insight</div>
                      <div className="text-xs text-zinc-300">{s.key_insight}</div>
                    </div>
                  )}
                  {s.next_step && (
                    <div className="mt-1.5 p-2 bg-[#1a1a1a] rounded-md">
                      <span className="text-xs text-zinc-400 font-medium">Next step: </span>
                      <span className="text-xs text-zinc-500">{s.next_step}</span>
                    </div>
                  )}
                  {s.source_link && <div className="mt-2"><LinkBtn url={s.source_link} /></div>}
                </div>
              ))}
            </div>
          )}

          {/* ── DEFINITIONS ── */}
          {page === 'definitions' && (
            <div className="max-w-[760px]">
              <div className="mb-6">
                <div className="text-[15px] font-medium mb-2">Tier System Glossary</div>
                <div className="text-sm text-zinc-400">This map uses two Ground Zero tiers — Tastemakers (institutions/media) and Influencers (individual creators) — plus nine additional tiers mapping the demand creation chain.</div>
              </div>
              {[
                { tier: 'Ground Zero Tastemaker', cls: 'bg-red-500/20 text-red-400', def: 'Media outlet, venue, podcast, or scene institution that validates early. Credibility-first — trusted by the scene before they reach broad audiences.' },
                { tier: 'Ground Zero Influencer', cls: 'bg-pink-500/20 text-pink-400', def: "Individual creator with an authentic personal voice who introduces artists to their community. Personality-led; their endorsement feels personal, not institutional." },
                { tier: 'Amplifier', cls: 'bg-yellow-500/20 text-yellow-400', def: 'Makes something bigger once it already has momentum. Broad enough reach to push something from niche to wider awareness.' },
                { tier: 'Mass Reach', cls: 'bg-green-500/20 text-green-400', def: 'Large audience, broad awareness driver. Confirms mainstream arrival rather than starting demand.' },
                { tier: 'Fan Page', cls: 'bg-blue-500/20 text-blue-400', def: 'Artist-specific or fandom-specific community account. Core community infrastructure for a fanbase.' },
                { tier: 'Media / Press', cls: 'bg-purple-500/20 text-purple-400', def: 'Editorial, news, reviews, interviews, or discovery platform. Provides cultural legitimacy and press narrative.' },
                { tier: 'Creator Group', cls: 'bg-orange-500/20 text-orange-400', def: 'A loose network or group of creators tied to a scene. Often operates without formal structure but shares aesthetic and audience.' },
                { tier: 'Venue / Scene Hub', cls: 'bg-gray-500/20 text-gray-400', def: 'Physical or local scene driver. Where culture happens IRL before it translates online.' },
                { tier: 'Radio / Playlist', cls: 'bg-teal-500/20 text-teal-400', def: 'Radio station, playlist brand, or programming hub. Distribution and discovery at scale.' },
                { tier: 'Music Curation', cls: 'bg-teal-500/20 text-teal-400', def: 'Independent music curator accounts sharing playlists and song recommendations. Often small follower counts but high engagement and trusted taste.' },
                { tier: 'Edit Page', cls: 'bg-gray-500/20 text-gray-400', def: 'Lyric, clip, or aesthetic edit accounts that take existing audio and create repeatable visual moments. Key to organic virality and fan-driven discovery.' },
              ].map(d => (
                <div key={d.tier} className="bg-[#111] border border-white/[0.08] rounded-lg p-3.5 mb-2 flex gap-3 items-start">
                  <div className="min-w-[160px]"><Badge cls={d.cls} text={d.tier} /></div>
                  <div className="text-sm text-zinc-400 leading-relaxed">{d.def}</div>
                </div>
              ))}
            </div>
          )}
        </main>
      </div>

      {/* ── Detail Modal ── */}
      {detailTarget && (
        <div className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-5" onClick={e => { if (e.target === e.currentTarget) setDetailTarget(null) }}>
          <div className="bg-[#111] border border-white/[0.14] rounded-xl w-[680px] max-w-full max-h-[88vh] overflow-y-auto p-6">
            <div className="flex items-start justify-between mb-5">
              <div>
                <div className="text-[18px] font-medium">{detailTarget.name}</div>
                <div className="flex gap-2 mt-2 flex-wrap"><TierBadge tier={detailTarget.tier} /><span className="bg-zinc-800 text-zinc-400 text-[11px] px-2 py-0.5 rounded">{detailTarget.vertical}</span></div>
              </div>
              <button onClick={() => setDetailTarget(null)} className="text-zinc-500 hover:text-zinc-200 text-xl leading-none">×</button>
            </div>
            <div className="grid grid-cols-2 gap-4 mb-4">
              {[['Platform', detailTarget.platform], ['Followers', detailTarget.followers], ['Type', detailTarget.type], ['Artists Connected To', detailTarget.artists]].map(([l, v]) => (
                <div key={l}>
                  <div className="text-[10px] uppercase tracking-wider text-zinc-600 mb-1">{l}</div>
                  <div className="text-sm">{v || '—'}</div>
                </div>
              ))}
              {detailTarget.email && (
                <div className="col-span-2">
                  <div className="text-[10px] uppercase tracking-wider text-zinc-600 mb-1">Email / Contact</div>
                  <div className="text-sm text-green-400">{detailTarget.email}</div>
                </div>
              )}
              <div className="col-span-2">
                <div className="text-[10px] uppercase tracking-wider text-zinc-600 mb-1">Why They Matter</div>
                <div className="text-sm text-zinc-300 leading-relaxed">{detailTarget.why_matters || '—'}</div>
              </div>
              {detailTarget.notes && (
                <div className="col-span-2">
                  <div className="text-[10px] uppercase tracking-wider text-zinc-600 mb-1">Notes</div>
                  <div className="text-sm text-zinc-400 leading-relaxed">{detailTarget.notes}</div>
                </div>
              )}
              {detailTarget.link && detailTarget.link !== 'TBD' && detailTarget.link !== '' && (
                <div className="col-span-2">
                  <div className="text-[10px] uppercase tracking-wider text-zinc-600 mb-1">Link</div>
                  <LinkBtn url={detailTarget.link} />
                </div>
              )}
            </div>
            <div className="flex justify-end gap-2 pt-4 border-t border-white/[0.08]">
              <button onClick={() => setDetailTarget(null)} className="px-3 py-1.5 rounded-md border border-white/[0.14] bg-[#1a1a1a] text-zinc-400 text-xs hover:text-zinc-200">Close</button>
              <button onClick={() => { setEditTarget(detailTarget); setDetailTarget(null); setModal('editTM') }}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#e8ff47] text-black text-xs font-semibold hover:opacity-90">
                <i className="ti ti-edit" /> Edit
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── TM Form Modal ── */}
      {(modal === 'addTM' || modal === 'editTM') && (
        <TMForm
          initial={modal === 'editTM' ? editTarget as Tastemaker : null}
          onSave={saveTM}
          onClose={() => { setModal(null); setEditTarget(null) }}
          saving={saving}
        />
      )}

      {/* ── Song Form Modal ── */}
      {(modal === 'addSong' || modal === 'editSong') && (
        <SongForm
          initial={modal === 'editSong' ? editTarget as Song : null}
          onSave={saveSong}
          onClose={() => { setModal(null); setEditTarget(null) }}
          saving={saving}
        />
      )}
    </div>
  )
}

// ── TM Form ───────────────────────────────────────────────────────────────────
function TMForm({ initial, onSave, onClose, saving }: {
  initial: Tastemaker | null
  onSave: (d: Tastemaker) => void
  onClose: () => void
  saving: boolean
}) {
  const [form, setForm] = useState<Tastemaker>(initial || {
    name: '', vertical: '', type: '', tier: '', platform: '', link: '',
    followers: '', followers_num: 0, why_matters: '', artists: '', email: '', notes: '', last_updated: ''
  })
  const set = (k: keyof Tastemaker, v: string) => setForm(f => ({ ...f, [k]: v }))
  const types: string[] = Array.from(new Set(SEED_TASTEMAKERS.map((x: any) => x.type as string))).filter(Boolean).sort()

  return (
    <div className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-5" onClick={e => { if (e.target === e.currentTarget) onClose() }}>
      <div className="bg-[#111] border border-white/[0.14] rounded-xl w-[700px] max-w-full max-h-[88vh] overflow-y-auto p-6">
        <div className="flex items-center justify-between mb-5">
          <div className="text-lg font-medium">{initial ? 'Edit Entry' : 'Add New Entry'}</div>
          <button onClick={onClose} className="text-zinc-500 hover:text-zinc-200 text-xl">×</button>
        </div>
        <div className="grid grid-cols-2 gap-3.5">
          {[
            { label: 'Name *', key: 'name', ph: 'Account or creator name' },
            { label: 'Followers', key: 'followers', ph: 'e.g. 1.2M' },
            { label: 'Platform', key: 'platform', ph: 'TikTok / Instagram...' },
            { label: 'Email / Contact', key: 'email', ph: 'Public contact info only' },
            { label: 'Artists Connected To', key: 'artists', ph: 'Artist names or scene' },
          ].map(({ label, key, ph }) => (
            <div key={key} className="flex flex-col gap-1.5">
              <label className="text-[11px] uppercase tracking-wider text-zinc-500">{label}</label>
              <input value={(form as any)[key]} onChange={e => set(key as keyof Tastemaker, e.target.value)}
                placeholder={ph}
                className="bg-[#1a1a1a] border border-white/[0.08] rounded-md text-[#f0f0f0] px-3 py-2 text-sm outline-none focus:border-[#e8ff47]/50" />
            </div>
          ))}
          {[
            { label: 'Vertical', key: 'vertical', opts: VERTICALS },
            { label: 'Tier', key: 'tier', opts: TIERS },
            { label: 'Type', key: 'type', opts: types as string[] },
          ].map(({ label, key, opts }) => (
            <div key={key} className="flex flex-col gap-1.5">
              <label className="text-[11px] uppercase tracking-wider text-zinc-500">{label}</label>
              <select value={(form as any)[key]} onChange={e => set(key as keyof Tastemaker, e.target.value)}
                className="bg-[#1a1a1a] border border-white/[0.08] rounded-md text-zinc-300 px-3 py-2 text-sm outline-none focus:border-[#e8ff47]/50">
                <option value="">Select…</option>
                {opts.map(o => <option key={o} value={o}>{o}</option>)}
              </select>
            </div>
          ))}
          <div className="col-span-2 flex flex-col gap-1.5">
            <label className="text-[11px] uppercase tracking-wider text-zinc-500">Link</label>
            <input value={form.link} onChange={e => set('link', e.target.value)} placeholder="https://..."
              className="bg-[#1a1a1a] border border-white/[0.08] rounded-md text-[#f0f0f0] px-3 py-2 text-sm outline-none focus:border-[#e8ff47]/50" />
          </div>
          <div className="col-span-2 flex flex-col gap-1.5">
            <label className="text-[11px] uppercase tracking-wider text-zinc-500">Why They Matter</label>
            <textarea value={form.why_matters} onChange={e => set('why_matters', e.target.value)} placeholder="Why is this account important?" rows={3}
              className="bg-[#1a1a1a] border border-white/[0.08] rounded-md text-[#f0f0f0] px-3 py-2 text-sm outline-none focus:border-[#e8ff47]/50 resize-y" />
          </div>
          <div className="col-span-2 flex flex-col gap-1.5">
            <label className="text-[11px] uppercase tracking-wider text-zinc-500">Notes</label>
            <textarea value={form.notes} onChange={e => set('notes', e.target.value)} placeholder="Additional notes…" rows={2}
              className="bg-[#1a1a1a] border border-white/[0.08] rounded-md text-[#f0f0f0] px-3 py-2 text-sm outline-none focus:border-[#e8ff47]/50 resize-y" />
          </div>
        </div>
        <div className="flex justify-end gap-2 mt-5 pt-4 border-t border-white/[0.08]">
          <button onClick={onClose} className="px-3 py-1.5 rounded-md border border-white/[0.14] bg-[#1a1a1a] text-zinc-400 text-xs hover:text-zinc-200">Cancel</button>
          <button onClick={() => onSave(form)} disabled={saving}
            className="flex items-center gap-1.5 px-4 py-1.5 rounded-md bg-[#e8ff47] text-black text-xs font-semibold hover:opacity-90 disabled:opacity-50">
            {saving ? 'Saving…' : 'Save Entry'}
          </button>
        </div>
      </div>
    </div>
  )
}

// ── Song Form ─────────────────────────────────────────────────────────────────
function SongForm({ initial, onSave, onClose, saving }: {
  initial: Song | null
  onSave: (d: Song) => void
  onClose: () => void
  saving: boolean
}) {
  const [form, setForm] = useState<Song>(initial || {
    song: '', artist: '', vertical: '', first_creator: '', first_fan_page: '',
    first_media: '', first_amplifier: '', timeline_notes: '', key_insight: '', next_step: '', source_link: '', status: ''
  })
  const set = (k: keyof Song, v: string) => setForm(f => ({ ...f, [k]: v }))
  const STATUSES = ['Research Starter', 'Active', 'In Progress', 'Complete', 'Not Started']

  return (
    <div className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-5" onClick={e => { if (e.target === e.currentTarget) onClose() }}>
      <div className="bg-[#111] border border-white/[0.14] rounded-xl w-[700px] max-w-full max-h-[88vh] overflow-y-auto p-6">
        <div className="flex items-center justify-between mb-5">
          <div className="text-lg font-medium">{initial ? 'Edit Case Study' : 'Add Case Study'}</div>
          <button onClick={onClose} className="text-zinc-500 hover:text-zinc-200 text-xl">×</button>
        </div>
        <div className="grid grid-cols-2 gap-3.5">
          {[
            ['Song *', 'song', 'Song title'],
            ['Artist', 'artist', 'Artist name'],
            ['Community / Vertical', 'vertical', 'e.g. Southern Country / Americana Red Dirt'],
            ['Status', 'status', ''],
            ['First Creator', 'first_creator', 'Who created first content?'],
            ['First Fan Page', 'first_fan_page', 'First fan page to pick up'],
            ['First Media Page', 'first_media', 'First media outlet'],
            ['First Major Amplifier', 'first_amplifier', 'Amplifier account/event'],
            ['Source URL', 'source_link', 'https://...'],
          ].map(([label, key, ph]) => (
            <div key={key} className={`flex flex-col gap-1.5 ${['vertical', 'source_link'].includes(key) ? 'col-span-2' : ''}`}>
              <label className="text-[11px] uppercase tracking-wider text-zinc-500">{label}</label>
              {key === 'status' ? (
                <select value={form.status} onChange={e => set('status', e.target.value)}
                  className="bg-[#1a1a1a] border border-white/[0.08] rounded-md text-zinc-300 px-3 py-2 text-sm outline-none focus:border-[#e8ff47]/50">
                  <option value="">Select…</option>
                  {STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
                </select>
              ) : (
                <input value={(form as any)[key]} onChange={e => set(key as keyof Song, e.target.value)} placeholder={ph}
                  className="bg-[#1a1a1a] border border-white/[0.08] rounded-md text-[#f0f0f0] px-3 py-2 text-sm outline-none focus:border-[#e8ff47]/50" />
              )}
            </div>
          ))}
          {[
            ['What Happened / Timeline Notes', 'timeline_notes', 'How the song moved through communities…'],
            ['Key Insight', 'key_insight', 'The strategic takeaway…'],
            ['Next Research Step', 'next_step', 'What to investigate next…'],
          ].map(([label, key, ph]) => (
            <div key={key} className="col-span-2 flex flex-col gap-1.5">
              <label className="text-[11px] uppercase tracking-wider text-zinc-500">{label}</label>
              <textarea value={(form as any)[key]} onChange={e => set(key as keyof Song, e.target.value)} placeholder={ph} rows={3}
                className="bg-[#1a1a1a] border border-white/[0.08] rounded-md text-[#f0f0f0] px-3 py-2 text-sm outline-none focus:border-[#e8ff47]/50 resize-y" />
            </div>
          ))}
        </div>
        <div className="flex justify-end gap-2 mt-5 pt-4 border-t border-white/[0.08]">
          <button onClick={onClose} className="px-3 py-1.5 rounded-md border border-white/[0.14] bg-[#1a1a1a] text-zinc-400 text-xs hover:text-zinc-200">Cancel</button>
          <button onClick={() => onSave(form)} disabled={saving}
            className="flex items-center gap-1.5 px-4 py-1.5 rounded-md bg-[#e8ff47] text-black text-xs font-semibold hover:opacity-90 disabled:opacity-50">
            {saving ? 'Saving…' : 'Save'}
          </button>
        </div>
      </div>
    </div>
  )
}
