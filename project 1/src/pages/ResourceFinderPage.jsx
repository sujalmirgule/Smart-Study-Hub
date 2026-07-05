import { useState, useRef, useCallback } from 'react'
import '../pages/Pages.css'
import { useAppContext } from '../context/AppContext'
import { resourceService, searchFreeBooks, getPortalsForQuery } from '../services/resourceService'

/* ══════════════════════════════════════════════════════════════
   RESOURCE FINDER — Upgraded
   • YouTube educational videos (left column)
   • Exactly 5 ranked reference books (right column)
   • Free Books Online — Open Library + curated portals (full-width)
   • Per-section loading, error & empty states
   • Bookmark/save on every card
══════════════════════════════════════════════════════════════ */

const QUICK_SEARCHES = [
  'Maths', 'Physics', 'Mechanics', 'Chemistry',
  'Open Elective', 'Computer Science', 'Biology', 'Economics',
]

/* ── Rank badge colours ──────────────────────────────────────── */
const RANK_COLORS = ['#f0c84a', '#c0c0c0', '#cd7f32', '#14d6b8', '#39ff9a']
const RANK_LABELS = ['#1', '#2', '#3', '#4', '#5']

/* ── Pretty date ─────────────────────────────────────────────── */
const fmtDate = (str) => {
  if (!str) return null
  try { return new Date(str).getFullYear() } catch { return null }
}

/* ── YouTube URL utilities ────────────────────────────────────── */
/**
 * Extract a YouTube videoId from any of:
 *   https://www.youtube.com/watch?v=VIDEO_ID
 *   https://youtu.be/VIDEO_ID
 *   https://www.youtube.com/embed/VIDEO_ID
 *   https://m.youtube.com/watch?v=VIDEO_ID
 * Returns null if no valid ID found.
 */
function extractYouTubeId(url) {
  if (!url || typeof url !== 'string') return null
  try {
    const u = new URL(url.trim())
    // youtu.be/<id>
    if (u.hostname === 'youtu.be') {
      const id = u.pathname.slice(1).split(/[/?#]/)[0]
      return id.length === 11 ? id : null
    }
    // youtube.com/embed/<id>
    if (u.pathname.startsWith('/embed/')) {
      const id = u.pathname.replace('/embed/', '').split(/[/?#]/)[0]
      return id.length === 11 ? id : null
    }
    // youtube.com/watch?v=<id>  or  youtube.com/shorts/<id>
    const vParam = u.searchParams.get('v')
    if (vParam && vParam.length === 11) return vParam
    const shortsMatch = u.pathname.match(/\/shorts\/([A-Za-z0-9_-]{11})/)
    if (shortsMatch) return shortsMatch[1]
  } catch { /* invalid URL */ }
  return null
}

/**
 * Build a privacy-friendly embed URL from a videoId.
 * Uses youtube-nocookie.com for GDPR-friendly embedding.
 */
function buildEmbedUrl(videoId, opts = {}) {
  const { autoplay = 0, start = 0 } = opts
  const params = new URLSearchParams({ rel: 0, modestbranding: 1 })
  if (autoplay) params.set('autoplay', 1)
  if (start)    params.set('start', start)
  return `https://www.youtube-nocookie.com/embed/${videoId}?${params}`
}

/* ══════════════════════════════════════════════════════════════
   YOUTUBE EMBED — renders inline inside VideoCard
   • Accepts any YouTube URL format
   • Converts to valid embed URL automatically
   • Shows "cannot be embedded" fallback when blocked
   • Never shows a blank/broken container
══════════════════════════════════════════════════════════════ */
function YouTubeEmbed({ url, title }) {
  const [status, setStatus] = useState('idle') // idle | loading | ready | blocked | invalid

  const videoId  = extractYouTubeId(url)
  const embedUrl = videoId ? buildEmbedUrl(videoId) : null
  const watchUrl = videoId ? `https://www.youtube.com/watch?v=${videoId}` : url

  if (!videoId) {
    return (
      <div style={{ marginTop: 10, padding: '10px 14px', borderRadius: 8, background: 'rgba(255,91,91,.07)', border: '1px solid rgba(255,91,91,.2)', fontSize: 11, color: 'var(--red)' }}>
        ⚠️ Invalid YouTube URL — cannot extract video ID.
      </div>
    )
  }

  if (status === 'blocked') {
    return (
      <div style={{ marginTop: 10, padding: '12px 14px', borderRadius: 8, background: 'rgba(240,200,74,.07)', border: '1px solid rgba(240,200,74,.2)' }}>
        <div style={{ fontSize: 11, color: 'var(--gold)', fontWeight: 700, marginBottom: 6 }}>
          🚫 This video cannot be embedded
        </div>
        <div style={{ fontSize: 11, color: 'var(--text3)', marginBottom: 10 }}>
          The owner has disabled embedding. Watch it directly on YouTube.
        </div>
        <a href={watchUrl} target="_blank" rel="noopener noreferrer"
          style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '6px 14px', borderRadius: 6, background: 'rgba(255,0,0,.85)', color: '#fff', fontSize: 11, fontWeight: 800, textDecoration: 'none' }}>
          ▶ Open on YouTube
        </a>
      </div>
    )
  }

  return (
    <div style={{ marginTop: 10, borderRadius: 10, overflow: 'hidden', background: '#000', position: 'relative', aspectRatio: '16/9' }}>
      {/* Spinner while loading */}
      {status !== 'ready' && status !== 'blocked' && (
        <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(0,0,0,.7)', zIndex: 1, borderRadius: 10 }}>
          <div style={{ fontSize: 24, animation: 'spin 1s linear infinite' }}>⏳</div>
        </div>
      )}
      <iframe
        key={embedUrl}
        src={embedUrl}
        title={title || 'YouTube Video'}
        style={{ width: '100%', height: '100%', border: 'none', display: 'block', borderRadius: 10 }}
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
        allowFullScreen
        loading="lazy"
        onLoad={() => setStatus('ready')}
        onError={() => setStatus('blocked')}
      />
    </div>
  )
}

/* ══════════════════════════════════════════════════════════════
   VIDEO CARD — with expandable inline embed
══════════════════════════════════════════════════════════════ */
function VideoCard({ item, rank, onSave, saved }) {
  const [expanded, setExpanded] = useState(false)
  const videoId = extractYouTubeId(item.url)

  return (
    <div style={{
      background: 'rgba(13,18,36,.92)',
      border: `1px solid ${expanded ? 'rgba(20,214,184,.3)' : 'var(--border)'}`,
      borderRadius: 12,
      padding: '12px 14px',
      transition: 'border-color .2s, transform .2s, box-shadow .2s',
      boxShadow: expanded ? '0 0 20px rgba(20,214,184,.08)' : 'none',
    }}>
      <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
        {/* Thumbnail — clicking expands the embed */}
        <button
          onClick={() => setExpanded(e => !e)}
          style={{ flexShrink: 0, position: 'relative', background: 'none', border: 'none', padding: 0, cursor: 'pointer' }}
          title={expanded ? 'Collapse' : 'Play inline'}
          aria-label={expanded ? 'Collapse video' : 'Play video inline'}
        >
          <div style={{ width: 130, height: 74, borderRadius: 8, overflow: 'hidden', background: 'var(--surface)', position: 'relative' }}>
            {item.thumbnail
              ? <img src={item.thumbnail} alt={item.title} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
              : <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 26 }}>▶️</div>
            }
            {/* Animated play/collapse overlay */}
            <div style={{
              position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center',
              background: expanded ? 'rgba(20,214,184,.25)' : 'rgba(0,0,0,.35)',
              borderRadius: 8, transition: 'background .2s',
            }}>
              <span style={{ fontSize: 26, filter: 'drop-shadow(0 1px 4px rgba(0,0,0,.6))' }}>{expanded ? '⏸' : '▶'}</span>
            </div>
          </div>
          <div style={{ position: 'absolute', bottom: 4, right: 4, background: 'rgba(0,0,0,.8)', borderRadius: 4, padding: '1px 5px', fontSize: 9, color: '#fff' }}>
            {videoId ? '▶ YT' : '🔗'}
          </div>
        </button>

        {/* Info */}
        <div style={{ flex: 1, minWidth: 0 }}>
          {rank !== undefined && (
            <div style={{ fontSize: 10, fontWeight: 800, color: 'var(--text3)', marginBottom: 3 }}>
              🎬 Video #{rank + 1}
            </div>
          )}
          <a href={item.url} target="_blank" rel="noopener noreferrer" style={{ textDecoration: 'none' }}>
            <div style={{
              fontSize: 12, fontWeight: 700, color: 'var(--text)', lineHeight: 1.4, marginBottom: 4,
              display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden',
            }}>
              {item.title}
            </div>
          </a>
          <div style={{ fontSize: 11, color: 'var(--teal)', marginBottom: 3 }}>📺 {item.channel}</div>
          {item.snippet && !expanded && (
            <div style={{
              fontSize: 10, color: 'var(--text3)', lineHeight: 1.5,
              display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden',
            }}>
              {item.snippet}
            </div>
          )}

          {/* Actions */}
          <div style={{ display: 'flex', gap: 6, marginTop: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            {/* Inline play toggle (only if valid YT link) */}
            {videoId && (
              <button
                onClick={() => setExpanded(e => !e)}
                style={{
                  padding: '5px 12px', borderRadius: 6, fontSize: 10, fontWeight: 800, border: 'none', cursor: 'pointer',
                  background: expanded ? 'rgba(20,214,184,.15)' : 'linear-gradient(135deg,var(--teal),var(--mint))',
                  color: expanded ? 'var(--teal)' : '#06080f',
                  border: expanded ? '1px solid rgba(20,214,184,.4)' : 'none',
                  transition: 'all .2s',
                }}
              >
                {expanded ? '⏸ Collapse' : '▶ Play'}
              </button>
            )}
            <a href={videoId ? `https://www.youtube.com/watch?v=${videoId}` : item.url}
              target="_blank" rel="noopener noreferrer"
              style={{ padding: '5px 10px', borderRadius: 6, background: 'rgba(255,0,0,.12)', color: '#ff4444', fontSize: 10, fontWeight: 700, textDecoration: 'none', border: '1px solid rgba(255,68,68,.25)' }}>
              ↗ YouTube
            </a>
            <button onClick={() => onSave(item)}
              style={{
                padding: '5px 10px', borderRadius: 6, border: '1px solid var(--border)', fontSize: 10, fontWeight: 600, cursor: 'pointer',
                background: saved ? 'rgba(20,214,184,.1)' : 'var(--surface)',
                color: saved ? 'var(--teal)' : 'var(--text3)',
                borderColor: saved ? 'rgba(20,214,184,.3)' : 'var(--border)',
              }}>
              {saved ? '🔖 Saved' : '🔖 Save'}
            </button>
          </div>
        </div>
      </div>

      {/* Inline embed — only renders when expanded */}
      {expanded && (
        <YouTubeEmbed url={item.url} title={item.title} />
      )}
    </div>
  )
}

/* ══════════════════════════════════════════════════════════════
   BOOK CARD — Numbered rank badge, cover image, preview + info links
══════════════════════════════════════════════════════════════ */
function BookCard({ item, rank, onSave, saved }) {
  const rankColor = RANK_COLORS[rank] || 'var(--text3)'
  const rankLabel = RANK_LABELS[rank] || `#${rank + 1}`

  return (
    <div style={{
      background: 'rgba(13,18,36,.92)',
      border: `1px solid var(--border)`,
      borderRadius: 12,
      padding: '14px',
      display: 'flex',
      gap: 12,
      alignItems: 'flex-start',
      position: 'relative',
      transition: 'border-color .2s, transform .2s',
      borderLeft: `3px solid ${rankColor}`,
    }}
      onMouseEnter={e => { e.currentTarget.style.borderColor = rankColor; e.currentTarget.style.transform = 'translateY(-1px)' }}
      onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--border)'; e.currentTarget.style.transform = 'none'; e.currentTarget.style.borderLeftColor = rankColor }}
    >
      {/* Rank badge */}
      <div style={{
        position: 'absolute', top: 10, right: 10,
        background: `${rankColor}22`, border: `1px solid ${rankColor}55`,
        borderRadius: 6, padding: '2px 6px', fontSize: 10, fontWeight: 900, color: rankColor,
      }}>
        {rankLabel}
      </div>

      {/* Cover */}
      <a href={item.url} target="_blank" rel="noopener noreferrer" style={{ flexShrink: 0 }}>
        <div style={{
          width: 66, height: 90, borderRadius: 6, overflow: 'hidden',
          background: 'var(--surface)', border: '1px solid var(--border)',
          boxShadow: '3px 3px 10px rgba(0,0,0,.4)',
        }}>
          {item.thumbnail
            ? <img src={item.thumbnail} alt={item.title} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
            : (
              <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', background: `${rankColor}18`, fontSize: 26 }}>
                📕
              </div>
            )
          }
        </div>
      </a>

      {/* Info */}
      <div style={{ flex: 1, minWidth: 0, paddingRight: 28 }}>
        <a href={item.url} target="_blank" rel="noopener noreferrer" style={{ textDecoration: 'none' }}>
          <div style={{
            fontSize: 12, fontWeight: 800, color: 'var(--text)', lineHeight: 1.4, marginBottom: 3,
            display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden',
          }}>
            {item.title}
          </div>
        </a>

        {/* Author */}
        <div style={{ fontSize: 10, color: 'var(--text2)', marginBottom: 2 }}>
          ✍️ {item.author || 'Unknown Author'}
        </div>

        {/* Publisher + year */}
        {(item.publisher || item.published) && (
          <div style={{ fontSize: 10, color: 'var(--text3)', marginBottom: 3, display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {item.publisher && <span>🏛 {item.publisher}</span>}
            {item.pages  && <span>📄 {item.pages} pp</span>}
            {fmtDate(item.published) && <span>📅 {fmtDate(item.published)}</span>}
          </div>
        )}

        {/* Snippet */}
        {item.snippet && (
          <div style={{
            fontSize: 10, color: 'var(--text3)', lineHeight: 1.5, marginTop: 2,
            display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden',
          }}>
            {item.snippet}
          </div>
        )}

        {/* Action buttons */}
        <div style={{ display: 'flex', gap: 6, marginTop: 8, flexWrap: 'wrap' }}>
          {/* Preview (opens inside Google Books reader — most useful link) */}
          <a href={item.previewLink || item.url} target="_blank" rel="noopener noreferrer"
            style={{ padding: '5px 10px', borderRadius: 6, background: 'linear-gradient(135deg,var(--teal),var(--mint))', color: '#06080f', fontSize: 10, fontWeight: 800, textDecoration: 'none' }}>
            📖 Preview
          </a>

          {/* Info link (Google Books detail page) — only if different from preview */}
          {item.infoLink && item.infoLink !== item.previewLink && (
            <a href={item.infoLink} target="_blank" rel="noopener noreferrer"
              style={{ padding: '5px 10px', borderRadius: 6, border: '1px solid var(--border)', background: 'var(--surface)', color: 'var(--text3)', fontSize: 10, textDecoration: 'none', fontWeight: 600 }}>
              ℹ️ Info
            </a>
          )}

          {/* Save / remove */}
          <button onClick={() => onSave(item)}
            style={{
              padding: '5px 10px', borderRadius: 6, border: '1px solid var(--border)', fontSize: 10, fontWeight: 600, cursor: 'pointer',
              background: saved ? 'rgba(20,214,184,.1)' : 'var(--surface)',
              color: saved ? 'var(--teal)' : 'var(--text3)',
              borderColor: saved ? 'rgba(20,214,184,.3)' : 'var(--border)',
            }}>
            {saved ? '🔖 Saved' : '🔖 Save'}
          </button>
        </div>
      </div>
    </div>
  )
}

/* ── Skeleton card ───────────────────────────────────────────── */
function SkeletonCard({ type = 'video' }) {
  const w = type === 'book' ? 66 : 130
  const h = type === 'book' ? 90 : 74
  return (
    <div style={{ background: 'rgba(13,18,36,.92)', border: '1px solid var(--border)', borderRadius: 12, padding: '12px 14px', display: 'flex', gap: 12 }}>
      <div style={{ width: w, height: h, borderRadius: 8, background: 'var(--surface)', animation: 'shimmer 1.5s ease-in-out infinite', flexShrink: 0 }} />
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 7, paddingTop: 4 }}>
        <div style={{ height: 12, borderRadius: 4, background: 'var(--surface)', width: '80%', animation: 'shimmer 1.5s infinite' }} />
        <div style={{ height: 10, borderRadius: 4, background: 'var(--surface)', width: '50%', animation: 'shimmer 1.5s infinite' }} />
        <div style={{ height: 10, borderRadius: 4, background: 'var(--surface)', width: '65%', animation: 'shimmer 1.5s infinite' }} />
        <div style={{ height: 10, borderRadius: 4, background: 'var(--surface)', width: '40%', animation: 'shimmer 1.5s infinite', marginTop: 4 }} />
      </div>
    </div>
  )
}

/* ── Section header ──────────────────────────────────────────── */
function SectionHeader({ icon, title, count, color = 'var(--teal)' }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
      <div style={{ width: 3, height: 20, background: color, borderRadius: 2, flexShrink: 0 }} />
      <div style={{ fontSize: 13, fontWeight: 800, color: 'var(--text)', fontFamily: "'Outfit', sans-serif" }}>
        {icon} {title}
      </div>
      {count !== undefined && (
        <div style={{ fontSize: 10, background: `${color}18`, border: `1px solid ${color}30`, borderRadius: 20, padding: '2px 8px', color, fontWeight: 700 }}>
          {count}
        </div>
      )}
    </div>
  )
}

/* ── Section error ───────────────────────────────────────────── */
function SectionError({ type, message }) {
  const isConfig  = type === 'notConfigured'
  const isOffline = type === 'offline'
  const color = isConfig ? 'rgba(240,200,74,' : isOffline ? 'rgba(88,130,255,' : 'rgba(255,91,91,'
  const textColor = isConfig ? 'var(--gold)' : isOffline ? '#789dff' : 'var(--red)'
  const icon      = isConfig ? '⚙️ API Not Configured' : isOffline ? '📡 Backend Offline' : '⚠️ Failed to Load'

  return (
    <div style={{
      background: `${color}.07)`,
      border: `1px solid ${color}.2)`,
      borderRadius: 10, padding: '12px 14px', fontSize: 12,
    }}>
      <div style={{ fontWeight: 700, color: textColor, marginBottom: 4 }}>{icon}</div>
      <div style={{ color: 'var(--text2)', lineHeight: 1.6 }}>{message}</div>
      {isConfig && (
        <div style={{ marginTop: 6, fontSize: 10, color: 'var(--text3)', fontFamily: 'monospace', background: 'rgba(0,0,0,.2)', padding: '5px 8px', borderRadius: 6 }}>
          Add <strong style={{ color: 'var(--gold)' }}>YOUTUBE_API_KEY</strong> to backend/.env
        </div>
      )}
      {isOffline && (
        <div style={{ marginTop: 6, fontSize: 10, color: '#789dff' }}>
          📚 Reference books still load via Google Books (no backend needed)
        </div>
      )}
    </div>
  )
}

/* ══════════════════════════════════════════════════════════════
   FREE BOOK CARD — Open Library / Internet Archive
══════════════════════════════════════════════════════════════ */
function FreeBookCard({ item, onSave, saved }) {
  return (
    <div style={{
      background: 'rgba(13,18,36,.92)',
      border: '1px solid var(--border)',
      borderRadius: 12,
      padding: '12px 14px',
      display: 'flex',
      gap: 12,
      alignItems: 'flex-start',
      transition: 'border-color .2s, transform .2s',
      borderLeft: '3px solid #10b981',
    }}
      onMouseEnter={e => { e.currentTarget.style.borderColor = 'rgba(16,185,129,.35)'; e.currentTarget.style.transform = 'translateY(-1px)' }}
      onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--border)'; e.currentTarget.style.transform = 'none'; e.currentTarget.style.borderLeftColor = '#10b981' }}
    >
      {/* Cover */}
      <a href={item.readUrl} target="_blank" rel="noopener noreferrer" style={{ flexShrink: 0 }}>
        <div style={{ width: 52, height: 70, borderRadius: 6, overflow: 'hidden', background: 'rgba(16,185,129,.1)', border: '1px solid rgba(16,185,129,.2)' }}>
          {item.thumbnail
            ? <img src={item.thumbnail} alt={item.title} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
            : <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 22 }}>📗</div>
          }
        </div>
      </a>

      {/* Info */}
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display: 'flex', gap: 6, alignItems: 'center', marginBottom: 3 }}>
          <span style={{ fontSize: 9, fontWeight: 800, background: 'rgba(16,185,129,.15)', color: '#10b981', border: '1px solid rgba(16,185,129,.3)', borderRadius: 4, padding: '1px 5px' }}>FREE</span>
          {item.year && <span style={{ fontSize: 9, color: 'var(--text3)' }}>📅 {item.year}</span>}
          {item.pages && <span style={{ fontSize: 9, color: 'var(--text3)' }}>📄 {item.pages} pp</span>}
        </div>
        <a href={item.readUrl} target="_blank" rel="noopener noreferrer" style={{ textDecoration: 'none' }}>
          <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text)', lineHeight: 1.4, marginBottom: 2, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
            {item.title}
          </div>
        </a>
        <div style={{ fontSize: 10, color: 'var(--text2)', marginBottom: 6 }}>✍️ {item.author}</div>
        {/* Action buttons */}
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          <a href={item.readUrl} target="_blank" rel="noopener noreferrer"
            style={{ padding: '4px 10px', borderRadius: 6, background: 'linear-gradient(135deg,#10b981,#34d399)', color: '#fff', fontSize: 10, fontWeight: 800, textDecoration: 'none' }}>
            📖 Read Free
          </a>
          <a href={item.infoUrl} target="_blank" rel="noopener noreferrer"
            style={{ padding: '4px 8px', borderRadius: 6, border: '1px solid var(--border)', background: 'var(--surface)', color: 'var(--text3)', fontSize: 10, textDecoration: 'none' }}>
            ℹ️ Details
          </a>
          <button onClick={() => onSave({ ...item, url: item.readUrl })}
            style={{
              padding: '4px 8px', borderRadius: 6, border: '1px solid var(--border)', fontSize: 10, fontWeight: 600, cursor: 'pointer',
              background: saved ? 'rgba(16,185,129,.1)' : 'var(--surface)',
              color: saved ? '#10b981' : 'var(--text3)',
              borderColor: saved ? 'rgba(16,185,129,.3)' : 'var(--border)',
            }}>
            {saved ? '🔖 Saved' : '🔖 Save'}
          </button>
        </div>
      </div>
    </div>
  )
}

/* ──  Free Portal Chip ───────────────────────────────────────── */
function PortalChip({ portal, query }) {
  const url = portal.urlSuffix ? `${portal.url}${encodeURIComponent(query)}` : portal.url
  return (
    <a href={url} target="_blank" rel="noopener noreferrer" style={{ textDecoration: 'none' }}>
      <div style={{
        padding: '10px 14px',
        borderRadius: 10,
        border: `1px solid ${portal.color}33`,
        background: `${portal.color}0d`,
        display: 'flex',
        gap: 10,
        alignItems: 'flex-start',
        transition: 'all .2s',
        cursor: 'pointer',
        minWidth: 180,
        maxWidth: 240,
        flex: '1 1 180px',
      }}
        onMouseEnter={e => { e.currentTarget.style.background = `${portal.color}1a`; e.currentTarget.style.borderColor = `${portal.color}55`; e.currentTarget.style.transform = 'translateY(-2px)' }}
        onMouseLeave={e => { e.currentTarget.style.background = `${portal.color}0d`; e.currentTarget.style.borderColor = `${portal.color}33`; e.currentTarget.style.transform = 'none' }}
      >
        <div style={{ fontSize: 22, flexShrink: 0 }}>{portal.icon}</div>
        <div>
          <div style={{ fontSize: 12, fontWeight: 800, color: portal.color, marginBottom: 3 }}>{portal.name}</div>
          <div style={{ fontSize: 10, color: 'var(--text3)', lineHeight: 1.5 }}>{portal.desc}</div>
        </div>
      </div>
    </a>
  )
}

/* ══════════════════════════════════════════════════════════════
   MAIN PAGE
══════════════════════════════════════════════════════════════ */
export default function ResourceFinderPage() {
  const { state, dispatch } = useAppContext()

  const [query,        setQuery]        = useState('')
  const [activeQuery,  setActiveQuery]  = useState('')
  const [videos,       setVideos]       = useState([])
  const [books,        setBooks]        = useState([])
  const [freeBooks,    setFreeBooks]    = useState([])
  const [portals,      setPortals]      = useState([])
  const [booksMeta,    setBooksMeta]    = useState({ exactFive: true, total: 0, source: 'backend' })
  const [loadingV,     setLoadingV]     = useState(false)
  const [loadingB,     setLoadingB]     = useState(false)
  const [loadingF,     setLoadingF]     = useState(false)
  const [errorV,       setErrorV]       = useState(null)
  const [errorB,       setErrorB]       = useState(null)
  const [errorF,       setErrorF]       = useState(null)
  const [videosMeta,   setVideosMeta]   = useState({ source: 'backend', searchUrl: null })
  const [searched,     setSearched]     = useState(false)
  const debounceRef = useRef(null)

  const savedResources = state.savedResources || []
  const isSaved = (url) => savedResources.some(r => r.url === url)

  /* ── Search ─────────────────────────────────────────────────── */
  const doSearch = useCallback(async (q) => {
    const trimmed = q.trim()
    if (!trimmed) return

    setSearched(true)
    setActiveQuery(trimmed)
    setErrorV(null)
    setErrorB(null)
    setErrorF(null)
    setVideos([])
    setBooks([])
    setFreeBooks([])
    setBooksMeta({ exactFive: true, total: 0, source: 'backend' })
    setVideosMeta({ source: 'backend', searchUrl: null })
    setPortals(getPortalsForQuery(trimmed))
    setLoadingV(true)
    setLoadingB(true)
    setLoadingF(true)

    // All three sources load independently — each has own loading/error state
    // Free books via Open Library (always works, no key needed)
    searchFreeBooks(trimmed)
      .then(res => setFreeBooks(res?.items || []))
      .catch(e => setErrorF({ type: 'error', message: e.message || 'Failed to fetch free books.' }))
      .finally(() => setLoadingF(false))

    resourceService.searchVideos(trimmed)
      .then(res => {
        if (res.source === 'search-links') {
          // Last resort: no videos available, but we have a search URL
          setVideosMeta({ source: 'search-links', searchUrl: res.searchUrl })
          setVideos([])
        } else {
          setVideos(res?.items || [])
          setVideosMeta({ source: res?.source || 'backend', searchUrl: null })
        }
      })
      .catch(e => {
        if (e.notConfigured) {
          setErrorV({ type: 'notConfigured', message: 'YouTube API key not set. Add YOUTUBE_API_KEY to backend/.env to enable video search.' })
        } else {
          setErrorV({ type: 'error', message: e.message || 'Failed to fetch videos.' })
        }
      })
      .finally(() => setLoadingV(false))

    resourceService.searchBooks(trimmed)
      .then(res => {
        setBooks(res?.items || [])
        setBooksMeta({ exactFive: res?.exactFive ?? true, total: res?.total ?? 0, source: res?.source || 'backend' })
      })
      .catch(e => {
        setErrorB({ type: 'error', message: e.message || 'Failed to fetch books.' })
      })
      .finally(() => setLoadingB(false))
  }, [])

  const handleSearch = (e) => {
    e.preventDefault()
    clearTimeout(debounceRef.current)
    doSearch(query)
  }

  const handleChip = (val) => {
    setQuery(val)
    clearTimeout(debounceRef.current)
    doSearch(val)
  }

  const handleInputChange = (val) => {
    setQuery(val)
    clearTimeout(debounceRef.current)
    if (val.trim().length > 2) {
      debounceRef.current = setTimeout(() => doSearch(val), 500)
    }
  }

  /* ── Save / unsave ───────────────────────────────────────────── */
  const handleSave = async (item) => {
    const already = savedResources.find(r => r.url === item.url)
    if (already) {
      dispatch({ type: 'REMOVE_SAVED_RESOURCE', payload: already.id || already.url })
      try { await resourceService.remove(already.id) } catch {}
    } else {
      const newItem = { ...item, id: item.id || Date.now().toString() }
      dispatch({ type: 'SAVE_RESOURCE', payload: newItem })
      try { await resourceService.save(newItem) } catch {}
    }
  }

  const isSearching = loadingV || loadingB || loadingF
  const hasResults  = videos.length > 0 || books.length > 0 || freeBooks.length > 0

  /* ══ RENDER ═══════════════════════════════════════════════════ */
  return (
    <div className="pg-wrap">

      {/* ── Header ── */}
      <div className="pg-header">
        <div>
          <h1 className="pg-title">🔍 Resource <span className="gradient-text">Finder</span></h1>
          <p className="pg-sub">Search any subject or topic — get YouTube videos + exactly 5 reference books instantly.</p>
        </div>
        {searched && (
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            {videos.length > 0 && <span className="chip chip-teal" style={{ fontSize: 10 }}>📺 {videos.length} videos</span>}
            {books.length > 0 && <span className="chip chip-gold" style={{ fontSize: 10 }}>📚 {books.length} books</span>}
          </div>
        )}
      </div>

      {/* ── Search bar ── */}
      <form onSubmit={handleSearch} style={{ display: 'flex', gap: 10 }}>
        <div style={{ flex: 1, position: 'relative' }}>
          <input
            type="text"
            className="form-input"
            style={{ width: '100%', padding: '13px 16px', fontSize: 14, borderRadius: 10, boxSizing: 'border-box' }}
            placeholder='Search subject or topic... e.g. "Maths", "Mechanics", "Open Elective"'
            value={query}
            onChange={e => handleInputChange(e.target.value)}
            autoFocus
          />
          {isSearching && (
            <div style={{ position: 'absolute', right: 14, top: '50%', transform: 'translateY(-50%)', fontSize: 14 }}>⏳</div>
          )}
        </div>
        <button type="submit" className="btn-primary" style={{ padding: '0 22px', flexShrink: 0, fontSize: 13 }} disabled={isSearching}>
          🔍 Search
        </button>
      </form>

      {/* ── Quick-search chips (always visible) ── */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 7, alignItems: 'center' }}>
        <span style={{ fontSize: 11, color: 'var(--text3)', flexShrink: 0 }}>Try:</span>
        {QUICK_SEARCHES.map(q => (
          <button key={q} onClick={() => handleChip(q)}
            style={{
              padding: '4px 12px', borderRadius: 20, border: `1px solid ${activeQuery === q ? 'rgba(20,214,184,.4)' : 'var(--border)'}`,
              background: activeQuery === q ? 'rgba(20,214,184,.1)' : 'var(--surface)',
              color: activeQuery === q ? 'var(--teal)' : 'var(--text3)',
              fontSize: 11, fontWeight: 600, cursor: 'pointer', transition: 'all .2s',
            }}>
            {q}
          </button>
        ))}
      </div>

      {/* ── Pre-search empty state ── */}
      {!searched && (
        <div style={{ textAlign: 'center', padding: '50px 20px', color: 'var(--text3)' }}>
          <div style={{ fontSize: 60, marginBottom: 16 }}>🔍</div>
          <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--text2)', marginBottom: 8 }}>Find Study Resources</div>
          <div style={{ fontSize: 12, lineHeight: 1.8, maxWidth: 400, margin: '0 auto' }}>
            Search any subject, topic, or chapter to get<br />
            <strong style={{ color: 'var(--teal)' }}>YouTube tutorials</strong> and{' '}
            <strong style={{ color: 'var(--gold)' }}>Top 5 reference books</strong> + free readable books instantly.<br />
            <span style={{ fontSize: 11, color: 'var(--text3)' }}>Works without API keys — Piped API · Google Books · Open Library</span>
          </div>
        </div>
      )}

      {/* ══ RESULTS GRID (2 columns: Videos | Books) ══════════════ */}
      {searched && (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20, alignItems: 'start' }}>

          {/* ═══ LEFT — VIDEOS ════════════════════════════════════ */}
          <div>
            <SectionHeader
              icon="📺"
              title="YouTube Videos"
              count={videos.length > 0 ? `${videos.length} found` : undefined}
              color="var(--teal)"
            />

            {/* Loading */}
            {loadingV && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {[1, 2, 3, 4].map(i => <SkeletonCard key={i} type="video" />)}
              </div>
            )}

            {/* Error */}
            {!loadingV && errorV && <SectionError type={errorV.type} message={errorV.message} />}

            {/* Source badge */}
            {!loadingV && !errorV && videos.length > 0 && videosMeta.source === 'piped' && (
              <div style={{ fontSize: 10, color: 'var(--text3)', marginBottom: 8, padding: '5px 10px', background: 'rgba(88,130,255,.05)', borderRadius: 8, border: '1px solid rgba(88,130,255,.15)' }}>
                🔀 Fetched via Piped API (open-source YouTube proxy) — no API key needed
              </div>
            )}

            {/* Results */}
            {!loadingV && !errorV && videos.length > 0 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {videos.map((item, i) => (
                  <VideoCard key={item.id} item={item} rank={i} onSave={handleSave} saved={isSaved(item.url)} />
                ))}
              </div>
            )}

            {/* search-links fallback: Piped also failed, show YouTube search button */}
            {!loadingV && !errorV && videos.length === 0 && videosMeta.source === 'search-links' && videosMeta.searchUrl && (
              <div style={{ textAlign: 'center', padding: '24px 16px', background: 'var(--surface)', borderRadius: 12, border: '1px solid var(--border)' }}>
                <div style={{ fontSize: 28, marginBottom: 8 }}>📺</div>
                <div style={{ fontSize: 12, color: 'var(--text2)', marginBottom: 4, fontWeight: 700 }}>Video search unavailable offline</div>
                <div style={{ fontSize: 11, color: 'var(--text3)', marginBottom: 14 }}>Backend + Piped API both unavailable. Search YouTube directly:</div>
                <a href={videosMeta.searchUrl} target="_blank" rel="noopener noreferrer"
                  style={{ display: 'inline-flex', alignItems: 'center', gap: 8, padding: '10px 18px', borderRadius: 8,
                    background: 'linear-gradient(135deg,#ff0000,#cc0000)', color: '#fff', fontSize: 12, fontWeight: 800, textDecoration: 'none' }}>
                  ▶ Search "{activeQuery}" on YouTube
                </a>
              </div>
            )}

            {/* True empty (no error, no results, not search-links) */}
            {!loadingV && !errorV && videos.length === 0 && videosMeta.source !== 'search-links' && (
              <div style={{ textAlign: 'center', padding: '30px 16px', color: 'var(--text3)', background: 'var(--surface)', borderRadius: 12, border: '1px solid var(--border)' }}>
                <div style={{ fontSize: 32, marginBottom: 8 }}>📺</div>
                <div style={{ fontSize: 12, color: 'var(--text2)', marginBottom: 4 }}>No videos found</div>
                <div style={{ fontSize: 11 }}>Try a different topic.</div>
              </div>
            )}
          </div>

          {/* ═══ RIGHT — BOOKS ════════════════════════════════════ */}
          <div>
            {/* Section header with "Top 5 Reference Books" label */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
              <div style={{ width: 3, height: 20, background: 'var(--gold)', borderRadius: 2, flexShrink: 0 }} />
              <div style={{ fontSize: 13, fontWeight: 800, color: 'var(--text)', fontFamily: "'Outfit', sans-serif" }}>
                📚 Top 5 Reference Books
              </div>
              {books.length > 0 && (
                <div style={{ fontSize: 10, background: 'rgba(240,200,74,.12)', border: '1px solid rgba(240,200,74,.25)', borderRadius: 20, padding: '2px 8px', color: 'var(--gold)', fontWeight: 700 }}>
                  {books.length} of 5
                </div>
              )}
            </div>

            {/* Info note about ranking / source */}
            {!loadingB && books.length > 0 && (
              <div style={{ fontSize: 10, color: 'var(--text3)', marginBottom: 10, padding: '6px 10px',
                background: booksMeta.source === 'client' ? 'rgba(88,130,255,.05)' : 'rgba(240,200,74,.05)',
                borderRadius: 8, border: `1px solid ${booksMeta.source === 'client' ? 'rgba(88,130,255,.15)' : 'rgba(240,200,74,.1)'}` }}>
                {booksMeta.source === 'client'
                  ? '🌐 Loaded directly from Google Books (backend offline) — no API key needed'
                  : '📌 Ranked by academic relevance — cover, publisher, description quality'}
              </div>
            )}

            {/* Fallback notice when fewer than 5 */}
            {!loadingB && !booksMeta.exactFive && books.length < 5 && books.length > 0 && (
              <div style={{ fontSize: 10, color: 'var(--gold)', marginBottom: 8, padding: '6px 10px', background: 'rgba(240,200,74,.07)', borderRadius: 8, border: '1px solid rgba(240,200,74,.15)' }}>
                ⚠️ Only {books.length} strong result{books.length > 1 ? 's' : ''} found for &ldquo;{activeQuery}&rdquo;. Showing best available.
              </div>
            )}

            {/* Loading */}
            {loadingB && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {[1, 2, 3, 4, 5].map(i => <SkeletonCard key={i} type="book" />)}
              </div>
            )}

            {/* Error */}
            {!loadingB && errorB && <SectionError type={errorB.type} message={errorB.message} />}

            {/* Book results */}
            {!loadingB && !errorB && books.length > 0 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {books.map((item, i) => (
                  <BookCard key={item.id} item={item} rank={i} onSave={handleSave} saved={isSaved(item.url)} />
                ))}
              </div>
            )}

            {/* Empty */}
            {!loadingB && !errorB && books.length === 0 && (
              <div style={{ textAlign: 'center', padding: '30px 16px', color: 'var(--text3)', background: 'var(--surface)', borderRadius: 12, border: '1px solid var(--border)' }}>
                <div style={{ fontSize: 32, marginBottom: 8 }}>📚</div>
                <div style={{ fontSize: 12, color: 'var(--text2)', marginBottom: 4 }}>No books found</div>
                <div style={{ fontSize: 11 }}>Try a more specific topic — Google Books works best with academic keywords.</div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ══ FREE BOOKS SECTION (full-width, below the grid) ══════════════ */}
      {searched && (
        <div style={{ marginTop: 8 }}>
          {/* Divider */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16 }}>
            <div style={{ flex: 1, height: 1, background: 'var(--border)' }} />
            <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text3)', textTransform: 'uppercase', letterSpacing: 1, whiteSpace: 'nowrap' }}>📖 Free Books Online</div>
            <div style={{ flex: 1, height: 1, background: 'var(--border)' }} />
          </div>

          {/* ── Open Library freely readable books ── */}
          <div style={{ marginBottom: 20 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
              <div style={{ width: 3, height: 18, background: '#10b981', borderRadius: 2 }} />
              <div style={{ fontSize: 12, fontWeight: 800, color: 'var(--text)' }}>📗 Freely Readable on Internet Archive</div>
              {freeBooks.length > 0 && (
                <div style={{ fontSize: 10, background: 'rgba(16,185,129,.12)', border: '1px solid rgba(16,185,129,.25)', borderRadius: 20, padding: '2px 8px', color: '#10b981', fontWeight: 700 }}>
                  {freeBooks.length} found
                </div>
              )}
              <div style={{ fontSize: 10, color: 'var(--text3)', marginLeft: 4 }}>via Open Library · no sign-in needed</div>
            </div>

            {/* Loading */}
            {loadingF && (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(340px,1fr))', gap: 10 }}>
                {[1,2,3].map(i => (
                  <div key={i} style={{ display: 'flex', gap: 10, background: 'rgba(13,18,36,.92)', border: '1px solid var(--border)', borderRadius: 12, padding: 12 }}>
                    <div style={{ width: 52, height: 70, borderRadius: 6, background: 'var(--surface)', animation: 'shimmer 1.5s infinite', flexShrink: 0 }} />
                    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 7, paddingTop: 4 }}>
                      <div style={{ height: 11, borderRadius: 4, background: 'var(--surface)', width: '75%', animation: 'shimmer 1.5s infinite' }} />
                      <div style={{ height: 9, borderRadius: 4, background: 'var(--surface)', width: '45%', animation: 'shimmer 1.5s infinite' }} />
                      <div style={{ height: 9, borderRadius: 4, background: 'var(--surface)', width: '60%', animation: 'shimmer 1.5s infinite' }} />
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Error */}
            {!loadingF && errorF && <SectionError type={errorF.type} message={errorF.message} />}

            {/* Results in a responsive grid */}
            {!loadingF && !errorF && freeBooks.length > 0 && (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(340px,1fr))', gap: 10 }}>
                {freeBooks.map(item => (
                  <FreeBookCard key={item.id} item={item} onSave={handleSave} saved={isSaved(item.readUrl)} />
                ))}
              </div>
            )}

            {/* Empty */}
            {!loadingF && !errorF && freeBooks.length === 0 && (
              <div style={{ fontSize: 12, color: 'var(--text3)', padding: '12px 16px', background: 'var(--surface)', borderRadius: 10, border: '1px solid var(--border)' }}>
                📭 No freely readable copies found on Internet Archive for &ldquo;{activeQuery}&rdquo;. Try the portals below.
              </div>
            )}
          </div>

          {/* ── Curated free portals ── */}
          {portals.length > 0 && (
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
                <div style={{ width: 3, height: 18, background: '#f59e0b', borderRadius: 2 }} />
                <div style={{ fontSize: 12, fontWeight: 800, color: 'var(--text)' }}>🌐 Free Study Portals</div>
                <div style={{ fontSize: 10, color: 'var(--text3)' }}>Recommended for &ldquo;{activeQuery}&rdquo;</div>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                {portals.map(p => <PortalChip key={p.id} portal={p} query={activeQuery} />)}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ── Global no-results state ── */}
      {searched && !isSearching && !hasResults && !errorV && !errorB && !errorF && (
        <div style={{ textAlign: 'center', padding: '40px 20px', color: 'var(--text3)' }}>
          <div style={{ fontSize: 42, marginBottom: 12 }}>😕</div>
          <div style={{ fontSize: 14, color: 'var(--text2)', marginBottom: 6 }}>No results for &ldquo;{activeQuery}&rdquo;</div>
          <div style={{ fontSize: 12 }}>Try a different subject name or check API key configuration.</div>
        </div>
      )}

      {/* Responsive */}
      <style>{`
        @media (max-width: 860px) {
          .rf-grid { grid-template-columns: 1fr !important; }
        }
      `}</style>
    </div>
  )
}
