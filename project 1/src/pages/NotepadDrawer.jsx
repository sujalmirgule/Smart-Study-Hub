import { useState, useRef, useEffect } from 'react'
import './Pages.css'
import { useAppContext } from '../context/AppContext'

const COLORS = ['#14d6b8', '#789dff', '#39ff9a', '#f0c84a', '#ff8a8a', '#b07aff']

export default function NotepadDrawer({ open, onClose }) {
  const { state, addNote, updateNote, deleteNote, toggleNotePin } = useAppContext()
  const notes = state.notes || []

  const [active,   setActive]   = useState(null) // note id or 'new'
  const [newTitle, setNewTitle] = useState('')
  const [newBody,  setNewBody]  = useState('')
  const [newColor, setNewColor] = useState(COLORS[0])
  const [search,   setSearch]   = useState('')
  const [saved,    setSaved]    = useState(false)
  const bodyRef                 = useRef(null)

  useEffect(() => { if (active === 'new' && bodyRef.current) bodyRef.current.focus() }, [active])

  const pinned  = notes.filter(n => n.pinned)
  const recents = notes.filter(n => !n.pinned)
  const filtered = search
    ? notes.filter(n => n.title.toLowerCase().includes(search.toLowerCase()) || n.body.toLowerCase().includes(search.toLowerCase()))
    : null

  const openNote = (n) => { setActive(n.id); setNewTitle(n.title); setNewBody(n.body); setNewColor(n.color || COLORS[0]) }
  const startNew = () => { setActive('new'); setNewTitle(''); setNewBody(''); setNewColor(COLORS[0]) }

  const saveNote = () => {
    if (!newTitle.trim() && !newBody.trim()) return
    if (active === 'new') {
      addNote({ title: newTitle || 'Untitled', body: newBody, pinned: false, color: newColor })
    } else {
      updateNote(active, { title: newTitle, body: newBody, color: newColor })
    }
    setSaved(true)
    setTimeout(() => setSaved(false), 1500)
    setActive(null)
  }

  const handleDelete = (id) => {
    deleteNote(id)
    if (active === id) setActive(null)
  }

  return (
    <>
      {/* Backdrop */}
      <div className={`np-backdrop${open ? ' np-backdrop-on' : ''}`} onClick={onClose} />

      {/* Drawer panel */}
      <div className={`np-drawer${open ? ' np-drawer-open' : ''}`}>

        {/* Header */}
        <div className="np-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span style={{ fontSize: 20 }}>📓</span>
            <span style={{ fontFamily: 'Outfit,sans-serif', fontWeight: 800, fontSize: 16, color: 'var(--text)' }}>Quick Notes</span>
            <span className="chip chip-gray" style={{ fontSize: 10 }}>{notes.length}</span>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="btn-primary" style={{ padding: '6px 12px', fontSize: 12 }} onClick={startNew}>+ New</button>
            <button className="btn-icon" onClick={onClose} style={{ fontSize: 16, color: 'var(--text3)' }}>×</button>
          </div>
        </div>

        {/* Search */}
        <div className="np-search-wrap">
          <span style={{ fontSize: 14, color: 'var(--text3)' }}>🔍</span>
          <input
            className="np-search"
            placeholder="Search notes..."
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
          {search && <button style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text3)', fontSize: 16 }} onClick={() => setSearch('')}>×</button>}
        </div>

        {/* Editor panel */}
        {active !== null && (
          <div className="np-editor">
            <div style={{ display: 'flex', gap: 8, marginBottom: 12, alignItems: 'center' }}>
              {COLORS.map(c => (
                <button key={c} onClick={() => setNewColor(c)}
                  style={{ width: 18, height: 18, borderRadius: '50%', background: c, border: newColor === c ? '3px solid var(--text)' : '2px solid transparent', cursor: 'pointer', flexShrink: 0, transition: 'all .15s' }} />
              ))}
              <button className="btn-ghost" style={{ marginLeft: 'auto', padding: '4px 10px', fontSize: 11 }} onClick={() => setActive(null)}>Cancel</button>
              <button className="btn-primary" style={{ padding: '4px 12px', fontSize: 11 }} onClick={saveNote}>
                {saved ? '✓ Saved!' : 'Save'}
              </button>
            </div>
            <input
              className="np-edit-title"
              placeholder="Note title..."
              value={newTitle}
              onChange={e => setNewTitle(e.target.value)}
              style={{ borderLeft: `3px solid ${newColor}` }}
            />
            <textarea
              ref={bodyRef}
              className="np-edit-body"
              placeholder="Start writing..."
              value={newBody}
              onChange={e => setNewBody(e.target.value)}
            />
          </div>
        )}

        {/* Notes list */}
        <div className="np-scroll">
          {filtered !== null ? (
            <>
              <div className="section-label">Search results ({filtered.length})</div>
              {filtered.length === 0
                ? <div className="empty-state"><span className="empty-icon">🔍</span><span className="empty-text">No notes match "{search}"</span></div>
                : filtered.map(n => <NoteCard key={n.id} note={n} onClick={() => openNote(n)} onDelete={() => handleDelete(n.id)} onPin={() => toggleNotePin(n.id)} />)
              }
            </>
          ) : (
            <>
              {pinned.length > 0 && (
                <>
                  <div className="section-label">📌 Pinned</div>
                  {pinned.map(n => <NoteCard key={n.id} note={n} onClick={() => openNote(n)} onDelete={() => handleDelete(n.id)} onPin={() => toggleNotePin(n.id)} />)}
                </>
              )}
              {recents.length > 0 && (
                <>
                  <div className="section-label" style={{ marginTop: pinned.length > 0 ? 12 : 0 }}>🕓 Recent</div>
                  {recents.map(n => <NoteCard key={n.id} note={n} onClick={() => openNote(n)} onDelete={() => handleDelete(n.id)} onPin={() => toggleNotePin(n.id)} />)}
                </>
              )}
              {notes.length === 0 && (
                <div className="empty-state">
                  <span className="empty-icon">📓</span>
                  <span className="empty-text">No notes yet. Create your first note!</span>
                  <button className="btn-primary" onClick={startNew}>+ New Note</button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </>
  )
}

function NoteCard({ note, onClick, onDelete, onPin }) {
  return (
    <div className="np-note-card" style={{ borderLeft: `3px solid ${note.color || '#14d6b8'}` }}>
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 4 }}>
        <div style={{ flex: 1, cursor: 'pointer' }} onClick={onClick}>
          <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text)', marginBottom: 4 }}>{note.title}</div>
          <div style={{ fontSize: 12, color: 'var(--text3)', lineHeight: 1.5, overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' }}>
            {note.body}
          </div>
          <div style={{ fontSize: 10, color: 'var(--text3)', marginTop: 6 }}>{note.ts || 'Just now'}</div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4, flexShrink: 0 }}>
          <button onClick={onPin}  style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 13, opacity: note.pinned ? 1 : 0.35 }} title={note.pinned ? 'Unpin' : 'Pin'}>📌</button>
          <button onClick={onDelete} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 13, opacity: 0.35 }} title="Delete">🗑️</button>
        </div>
      </div>
    </div>
  )
}
