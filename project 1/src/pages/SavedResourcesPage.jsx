import { useState, useMemo } from 'react'
import '../pages/Pages.css'
import { useAppContext } from '../context/AppContext'
import { resourceService } from '../services/resourceService'

/* ══════════════════════════════════════════════════════════════
   SAVED RESOURCES LIBRARY
   One place for all bookmarked videos, books, PDFs, links, notes.
══════════════════════════════════════════════════════════════ */

const CATEGORY_CONFIG = {
  all:    { label: 'All',    emoji: '✨' },
  video:  { label: 'Videos', emoji: '📺' },
  book:   { label: 'Books',  emoji: '📚' },
  pdf:    { label: 'PDFs',   emoji: '📄' },
  link:   { label: 'Links',  emoji: '🔗' },
  note:   { label: 'Notes',  emoji: '📝' },
}

function ResourceCard({ item, onRemove }) {
  const isVideo = item.type === 'video'
  const isBook  = item.type === 'book'

  return (
    <div className="pg-card" style={{ display: 'flex', gap: 12, alignItems: 'flex-start', position: 'relative' }}>
      {/* Thumbnail */}
      <a href={item.url} target="_blank" rel="noopener noreferrer" style={{ flexShrink: 0 }}>
        <div style={{ width: isVideo ? 120 : 60, height: isVideo ? 68 : 80, borderRadius: 8, overflow: 'hidden', background: 'var(--surface)', border: '1px solid var(--border)' }}>
          {item.thumbnail
            ? <img src={item.thumbnail} alt={item.title} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
            : <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 24 }}>
                {CATEGORY_CONFIG[item.type]?.emoji || '📄'}
              </div>
          }
        </div>
      </a>

      {/* Info */}
      <div style={{ flex: 1, minWidth: 0 }}>
        <span className="chip chip-teal" style={{ fontSize: 10, marginBottom: 6, display: 'inline-block' }}>
          {CATEGORY_CONFIG[item.type]?.emoji} {CATEGORY_CONFIG[item.type]?.label || item.type}
        </span>
        <a href={item.url} target="_blank" rel="noopener noreferrer" style={{ textDecoration: 'none' }}>
          <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text)', marginBottom: 3, lineHeight: 1.4, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
            {item.title}
          </div>
        </a>
        {item.channel  && <div style={{ fontSize: 11, color: 'var(--teal)', marginBottom: 2 }}>📺 {item.channel}</div>}
        {item.author   && <div style={{ fontSize: 11, color: 'var(--text2)', marginBottom: 2 }}>✍️ {item.author}</div>}
        {item.publisher && <div style={{ fontSize: 11, color: 'var(--text3)', marginBottom: 2 }}>🏛 {item.publisher}</div>}
        {item.snippet  && <div style={{ fontSize: 11, color: 'var(--text3)', lineHeight: 1.5, marginTop: 4, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{item.snippet}</div>}
      </div>

      {/* Remove button */}
      <button
        onClick={() => onRemove(item)}
        style={{ position: 'absolute', top: 10, right: 10, background: 'rgba(255,91,91,.1)', border: '1px solid rgba(255,91,91,.2)', borderRadius: 6, color: 'var(--red)', width: 26, height: 26, cursor: 'pointer', fontSize: 12, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}
        title="Remove bookmark"
      >✕</button>
    </div>
  )
}

export default function SavedResourcesPage() {
  const { state, dispatch } = useAppContext()
  const [activeTab, setActiveTab] = useState('all')
  const [search, setSearch] = useState('')

  const savedResources = state.savedResources || []

  const filtered = useMemo(() => {
    let items = activeTab === 'all' ? savedResources : savedResources.filter(r => r.type === activeTab)
    if (search.trim()) {
      const q = search.toLowerCase()
      items = items.filter(r =>
        r.title?.toLowerCase().includes(q) ||
        r.author?.toLowerCase().includes(q) ||
        r.channel?.toLowerCase().includes(q) ||
        r.snippet?.toLowerCase().includes(q)
      )
    }
    return items
  }, [savedResources, activeTab, search])

  const countFor = (type) => type === 'all' ? savedResources.length : savedResources.filter(r => r.type === type).length

  const handleRemove = async (item) => {
    dispatch({ type: 'REMOVE_SAVED_RESOURCE', payload: item.id || item.url })
    try { await resourceService.remove(item.id) } catch {}
  }

  return (
    <div className="pg-wrap">
      <div className="pg-header">
        <div>
          <h1 className="pg-title">🔖 Saved <span className="gradient-text">Resources</span></h1>
          <p className="pg-sub">All your bookmarked videos, books, PDFs, and links in one place.</p>
        </div>
        <div style={{ fontSize: 12, color: 'var(--text3)' }}>{savedResources.length} saved</div>
      </div>

      {savedResources.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '60px 20px' }}>
          <div style={{ fontSize: 56, marginBottom: 16 }}>🔖</div>
          <div style={{ fontSize: 16, fontWeight: 600, color: 'var(--text2)', marginBottom: 8 }}>No saved resources yet</div>
          <div style={{ fontSize: 12, color: 'var(--text3)', lineHeight: 1.7 }}>
            Bookmark videos and books from the <strong style={{ color: 'var(--teal)' }}>Resource Finder</strong> to save them here.
          </div>
        </div>
      ) : (
        <>
          {/* Search */}
          <input
            type="text"
            className="form-input"
            style={{ width: '100%', padding: '10px 16px', marginBottom: 14, fontSize: 13 }}
            placeholder="Search saved resources..."
            value={search}
            onChange={e => setSearch(e.target.value)}
          />

          {/* Category tabs */}
          <div style={{ display: 'flex', gap: 4, marginBottom: 18, flexWrap: 'wrap' }}>
            {Object.entries(CATEGORY_CONFIG).map(([key, c]) => {
              const count = countFor(key)
              if (key !== 'all' && count === 0) return null
              return (
                <button key={key} onClick={() => setActiveTab(key)}
                  style={{ padding: '6px 14px', borderRadius: 8, border: '1px solid var(--border)', cursor: 'pointer', fontSize: 12, fontWeight: 600,
                    background: activeTab === key ? 'rgba(20,214,184,.12)' : 'var(--surface)',
                    color:      activeTab === key ? 'var(--teal)' : 'var(--text3)',
                    borderColor: activeTab === key ? 'rgba(20,214,184,.3)' : 'var(--border)',
                  }}>
                  {c.emoji} {c.label} {count > 0 && <span style={{ opacity: .7 }}>({count})</span>}
                </button>
              )
            })}
          </div>

          {/* Results */}
          {filtered.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '30px', color: 'var(--text3)', fontSize: 13 }}>
              No {activeTab !== 'all' ? CATEGORY_CONFIG[activeTab]?.label : ''} resources match your search.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {filtered.map((item, i) => (
                <ResourceCard key={item.id || i} item={item} onRemove={handleRemove} />
              ))}
            </div>
          )}
        </>
      )}
    </div>
  )
}
