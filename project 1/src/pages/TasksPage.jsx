import { useState } from 'react'
import '../pages/Pages.css'
import { useAppContext } from '../context/AppContext'
import DeleteConfirmModal from '../components/DeleteConfirmModal'

const PRIORITY_CHIP  = { high: 'chip-red', medium: 'chip-gold', low: 'chip-green' }
const STATUS_CHIP    = { pending: 'chip-gray', 'not-started': 'chip-gray', 'in-progress': 'chip-blue', done: 'chip-teal' }
const STATUS_LABEL   = { pending: 'Not Started', 'not-started': 'Not Started', 'in-progress': 'In Progress', done: 'Done' }
const SUBJECT_ICONS  = { Mathematics: '📘', Physics: '⚛️', Chemistry: '🧪', English: '📝', General: '📋', Biology: '🧬' }
const ALL_SUBJECTS   = Object.keys(SUBJECT_ICONS)

const BLANK = {
  title: '', subject: 'Mathematics', due: '', priority: 'medium',
  status: 'not-started', progress: 0, done: false,
}

export default function TasksPage() {
  const { state, addTask, updateTask, toggleTask, deleteTask } = useAppContext()
  const tasks = state.tasks || []

  const [tab,           setTab]           = useState('all')
  const [showAdd,       setShowAdd]       = useState(false)
  const [form,          setForm]          = useState(BLANK)
  const [error,         setError]         = useState('')
  // Delete modal
  const [deleteTarget,  setDeleteTarget]  = useState(null)

  const filtered = tasks.filter(t => {
    if (tab === 'all')         return true
    if (tab === 'not-started') return !t.done && (t.status === 'pending' || t.status === 'not-started')
    if (tab === 'in-progress') return !t.done && t.status === 'in-progress'
    if (tab === 'done')        return t.done
    return true
  })

  const doneCount       = tasks.filter(t => t.done).length
  const inProgressCount = tasks.filter(t => !t.done && t.status === 'in-progress').length
  const notStartedCount = tasks.filter(t => !t.done && (t.status === 'pending' || t.status === 'not-started')).length

  const handleAdd = () => {
    if (!form.title.trim()) { setError('Task title is required.'); return }
    if (!form.due.trim())   { setError('Due date is required.');   return }
    const finalSubject = form.subject === 'custom' ? (form.customSubject || 'General') : form.subject
    addTask({ ...form, subject: finalSubject })
    setForm(BLANK)
    setShowAdd(false)
    setError('')
  }

  const cycleStatus = (t) => {
    if (t.done) { toggleTask(t.id); return }
    if (t.status === 'not-started' || t.status === 'pending') {
      updateTask(t.id, { status: 'in-progress', progress: 30 })
    } else if (t.status === 'in-progress') {
      toggleTask(t.id) // marks done
    }
  }

  const getStatusIcon = (t) => {
    if (t.done) return '✓'
    if (t.status === 'in-progress') return '→'
    return ''
  }

  const getStatusBtnTitle = (t) => {
    if (t.done) return 'Mark not started'
    if (t.status === 'in-progress') return 'Mark done'
    return 'Mark in progress'
  }

  return (
    <div className="pg-wrap">
      <DeleteConfirmModal
        open={!!deleteTarget}
        itemType="task"
        onConfirm={() => { deleteTask(deleteTarget); setDeleteTarget(null) }}
        onCancel={() => setDeleteTarget(null)}
      />

      <div className="pg-header">
        <div>
          <h1 className="pg-title">✅ My <span className="gradient-text">Tasks</span></h1>
          <p className="pg-sub">Track and manage all your academic tasks and to-dos.</p>
        </div>
        <button className="btn-primary" onClick={() => { setShowAdd(s => !s); setError('') }}>
          {showAdd ? '✕ Cancel' : '+ New Task'}
        </button>
      </div>

      {/* Add task form */}
      {showAdd && (
        <div className="pg-card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className="pg-card-header"><span className="pg-card-title">📝 New Task</span></div>
          {error && <div style={{ fontSize: 12, color: 'var(--red)', fontWeight: 600 }}>⚠ {error}</div>}
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <div style={{ flex: 2, minWidth: 180 }}>
              <label className="settings-label">Task Title *</label>
              <input className="settings-input" placeholder="e.g. Integration Practice Sheet"
                value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} />
            </div>
            <div style={{ flex: 1, minWidth: 140 }}>
              <label className="settings-label">Subject</label>
              <select className="settings-input" value={form.subject}
                onChange={e => setForm(f => ({ ...f, subject: e.target.value }))}>
                {ALL_SUBJECTS.map(s => <option key={s} value={s}>{s}</option>)}
                <option value="custom">+ Custom Subject</option>
              </select>
              {form.subject === 'custom' && (
                <input className="settings-input" placeholder="Type subject name" style={{ marginTop: 8 }}
                  value={form.customSubject || ''} onChange={e => setForm(f => ({ ...f, customSubject: e.target.value }))} />
              )}
            </div>
            <div style={{ flex: 1, minWidth: 130 }}>
              <label className="settings-label">Due Date *</label>
              <input className="settings-input" type="date"
                value={form.due} onChange={e => setForm(f => ({ ...f, due: e.target.value }))} />
            </div>
            <div style={{ flex: 1, minWidth: 110 }}>
              <label className="settings-label">Priority</label>
              <select className="settings-input" value={form.priority}
                onChange={e => setForm(f => ({ ...f, priority: e.target.value }))}>
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>
            </div>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="btn-primary" style={{ padding: '8px 20px' }} onClick={handleAdd}>Add Task</button>
            <button className="btn-ghost"   style={{ padding: '8px 16px' }} onClick={() => { setShowAdd(false); setError('') }}>Cancel</button>
          </div>
        </div>
      )}

      {/* Stats row */}
      <div className="pg-grid-4">
        {[
          { label: 'Total',       val: tasks.length,    icon: '📋' },
          { label: 'Not Started', val: notStartedCount,  icon: '⏳' },
          { label: 'In Progress', val: inProgressCount,  icon: '🔄' },
          { label: 'Completed',   val: doneCount,        icon: '✅' },
        ].map(s => (
          <div key={s.label} className="mini-stat">
            <div className="mini-stat-val">{s.icon} {s.val}</div>
            <div className="mini-stat-lbl">{s.label}</div>
          </div>
        ))}
      </div>

      {/* Tabs + list */}
      <div className="pg-card">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16, flexWrap: 'wrap', gap: 10 }}>
          <div className="tabs-row">
            {[
              { key: 'all',          label: 'All' },
              { key: 'not-started',  label: 'Not Started' },
              { key: 'in-progress',  label: 'In Progress' },
              { key: 'done',         label: 'Done' },
            ].map(t => (
              <button key={t.key} className={`tab-btn${tab === t.key ? ' active' : ''}`} onClick={() => setTab(t.key)}>
                {t.label}
              </button>
            ))}
          </div>
          <span style={{ fontSize: 12, color: 'var(--text3)' }}>{filtered.length} task{filtered.length !== 1 ? 's' : ''}</span>
        </div>

        <div className="list-items">
          {filtered.length === 0 && (
            <div className="empty-state">
              <span className="empty-icon">🎉</span>
              <span className="empty-text">{tab === 'done' ? 'No completed tasks yet.' : 'No tasks here. Add a new task!'}</span>
            </div>
          )}
          {filtered.map(t => {
            const icon   = SUBJECT_ICONS[t.subject] || '📋'
            const status = t.done ? 'done' : (t.status || 'not-started')
            return (
              <div key={t.id} className="list-item" style={{ opacity: t.done ? 0.6 : 1 }}>
                {/* Status cycle button */}
                <button
                  onClick={() => cycleStatus(t)}
                  title={getStatusBtnTitle(t)}
                  style={{
                    width: 22, height: 22, borderRadius: 6,
                    border: `1.5px solid ${t.done ? 'rgba(20,214,184,.5)' : t.status === 'in-progress' ? 'rgba(120,157,255,.5)' : 'var(--border)'}`,
                    background: t.done ? 'rgba(20,214,184,.2)' : t.status === 'in-progress' ? 'rgba(120,157,255,.15)' : 'none',
                    cursor: 'pointer',
                    color: t.done ? 'var(--teal)' : t.status === 'in-progress' ? '#789dff' : 'var(--text3)',
                    fontSize: 11, fontWeight: 900,
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    flexShrink: 0, marginTop: 2,
                  }}
                >{getStatusIcon(t)}</button>

                <span style={{ fontSize: 18, flexShrink: 0 }}>{icon}</span>

                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{
                    fontSize: 13, fontWeight: 600, color: 'var(--text)', marginBottom: 6,
                    textDecoration: t.done ? 'line-through' : 'none',
                    overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                  }}>{t.title}</div>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                    <span className="chip chip-blue" style={{ fontSize: 10 }}>{t.subject}</span>
                    <span className={`chip ${PRIORITY_CHIP[t.priority]}`} style={{ fontSize: 10 }}>{t.priority}</span>
                    <span className={`chip ${STATUS_CHIP[status]}`} style={{ fontSize: 10 }}>{STATUS_LABEL[status]}</span>
                    {t.due && <span style={{ fontSize: 11, color: 'var(--text3)' }}>📅 {t.due}</span>}
                  </div>
                  {t.status === 'in-progress' && !t.done && t.progress > 0 && (
                    <div className="prog-track" style={{ marginTop: 8 }}>
                      <div className="prog-fill prog-teal" style={{ width: `${t.progress}%` }} />
                    </div>
                  )}
                </div>

                <button onClick={() => setDeleteTarget(t.id)}
                  style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text3)', fontSize: 14, flexShrink: 0 }}
                  title="Delete task">🗑️</button>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
