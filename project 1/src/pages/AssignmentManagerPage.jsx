import { useState } from 'react'
import '../pages/Pages.css'
import { useAppContext } from '../context/AppContext'
import DeleteConfirmModal from '../components/DeleteConfirmModal'

const STATUS_CHIP  = { overdue: 'chip-red', pending: 'chip-gray', 'in-progress': 'chip-blue', done: 'chip-teal' }
const STATUS_LABEL = { overdue: 'Overdue', pending: 'Pending', 'in-progress': 'In Progress', done: 'Done' }
const PRI_CHIP     = { high: 'chip-red', medium: 'chip-gold', low: 'chip-green' }
const SUBJECT_ICONS  = { Mathematics: '📘', Physics: '⚛️', Chemistry: '🧪', English: '📝', Biology: '🧬', Other: '📋' }
const SUBJECT_COLORS = { Mathematics: '#14d6b8', Physics: '#789dff', Chemistry: '#39ff9a', English: '#f0c84a', Biology: '#b07aff' }

const BLANK_TASK = { title: '', subject: 'Mathematics', due: '', priority: 'medium', status: 'in-progress' }

// Derive deadline status from task
function deriveStatus(task) {
  if (task.done) return 'done'
  const today = new Date().toISOString().slice(0, 10)
  if (task.due && task.due < today) return 'overdue'
  if (task.status === 'in-progress') return 'in-progress'
  return task.status || 'pending'
}

export default function AssignmentManagerPage() {
  const { state, addTask, toggleTask, deleteTask } = useAppContext()
  const tasks    = (state.tasks || []).map(t => ({ ...t, derivedStatus: deriveStatus(t) }))
  const subjects = state.subjects || []

  const [filter,        setFilter]        = useState('all')
  const [showForm,      setShowForm]      = useState(false)
  const [form,          setForm]          = useState(BLANK_TASK)
  const [customSubject, setCustomSubject] = useState(false)
  const [deleteTarget,  setDeleteTarget]  = useState(null)

  // Group tasks by subject
  const subjectList = subjects.length > 0
    ? subjects.map(s => s.name)
    : [...new Set(tasks.map(t => t.subject).filter(Boolean))]

  const groups = subjectList
    .map(sub => {
      const subjectData = subjects.find(s => s.name === sub)
      const filtered    = tasks
        .filter(t => t.subject === sub)
        .filter(t => filter === 'all' || t.derivedStatus === filter)
      return {
        sub,
        icon:  subjectData?.tag || SUBJECT_ICONS[sub] || '📋',
        color: subjectData?.color || SUBJECT_COLORS[sub] || '#14d6b8',
        tasks: filtered,
      }
    })
    .filter(g => g.tasks.length > 0)

  // Tasks without a matching subject (fallback group)
  const otherTasks = tasks
    .filter(t => !subjectList.includes(t.subject))
    .filter(t => filter === 'all' || t.derivedStatus === filter)

  const allTasks   = tasks
  const overdue    = allTasks.filter(t => t.derivedStatus === 'overdue').length
  const inProgress = allTasks.filter(t => t.derivedStatus === 'in-progress').length
  const done       = allTasks.filter(t => t.derivedStatus === 'done').length

  const handleAdd = () => {
    if (!form.title.trim()) return
    addTask({ ...form })
    setForm(BLANK_TASK)
    setShowForm(false)
    setCustomSubject(false)
  }

  const subjectsForSelect = subjectList.length > 0 ? subjectList : Object.keys(SUBJECT_ICONS)

  return (
    <div className="pg-wrap">
      <DeleteConfirmModal
        open={!!deleteTarget}
        itemType="assignment"
        onConfirm={() => { deleteTask(deleteTarget); setDeleteTarget(null) }}
        onCancel={() => setDeleteTarget(null)}
      />
      <div className="pg-header">
        <div>
          <h1 className="pg-title">✅ Assignment <span className="gradient-text">Manager</span></h1>
          <p className="pg-sub">All your assignments organized by subject, priority, and deadline.</p>
        </div>
        <button className="btn-primary" onClick={() => setShowForm(s => !s)}>
          {showForm ? '✕ Cancel' : '+ Add Assignment'}
        </button>
      </div>

      {/* Add Form */}
      {showForm && (
        <div className="pg-card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className="pg-card-header"><span className="pg-card-title">📝 New Assignment</span></div>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <div style={{ flex: 3, minWidth: 180 }}>
              <label className="settings-label">Title *</label>
              <input className="settings-input" placeholder="e.g. Integration Practice Sheet"
                value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} />
            </div>
            <div style={{ flex: 1.5, minWidth: 130 }}>
              <label className="settings-label">Subject</label>
              {customSubject ? (
                <div style={{ display: 'flex', gap: 6 }}>
                  <input className="settings-input" style={{ flex: 1 }} placeholder="Enter subject"
                    value={form.subject} onChange={e => setForm(f => ({ ...f, subject: e.target.value }))} />
                  <button className="btn-ghost" style={{ padding: '6px 10px', fontSize: 11 }}
                    onClick={() => { setCustomSubject(false); setForm(f => ({ ...f, subject: 'Mathematics' })) }}>↩</button>
                </div>
              ) : (
                <div style={{ display: 'flex', gap: 6 }}>
                  <select className="settings-input" style={{ flex: 1 }} value={form.subject}
                    onChange={e => setForm(f => ({ ...f, subject: e.target.value }))}>
                    {subjectsForSelect.map(s => <option key={s}>{s}</option>)}
                  </select>
                  <button className="btn-ghost" style={{ padding: '6px 10px', fontSize: 11 }}
                    onClick={() => setCustomSubject(true)} title="Custom subject">✎</button>
                </div>
              )}
            </div>
            <div style={{ flex: 1, minWidth: 120 }}>
              <label className="settings-label">Due Date</label>
              <input className="settings-input" type="date" value={form.due}
                onChange={e => setForm(f => ({ ...f, due: e.target.value }))} />
            </div>
            <div style={{ flex: 1, minWidth: 110 }}>
              <label className="settings-label">Priority</label>
              <select className="settings-input" value={form.priority} onChange={e => setForm(f => ({ ...f, priority: e.target.value }))}>
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>
            </div>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="btn-primary" style={{ padding: '8px 20px' }} onClick={handleAdd}>Add Assignment</button>
            <button className="btn-ghost"   style={{ padding: '8px 16px' }} onClick={() => setShowForm(false)}>Cancel</button>
          </div>
        </div>
      )}

      {/* Stats */}
      <div className="pg-grid-4">
        {[
          { l: 'Total',       v: allTasks.length, icon: '📋' },
          { l: 'Overdue',     v: overdue,         icon: '🔴' },
          { l: 'In Progress', v: inProgress,      icon: '🔄' },
          { l: 'Completed',   v: done,            icon: '✅' },
        ].map(s => (
          <div key={s.l} className="mini-stat">
            <div className="mini-stat-val">{s.icon} {s.v}</div>
            <div className="mini-stat-lbl">{s.l}</div>
          </div>
        ))}
      </div>

      {/* Filter */}
      <div className="tabs-row">
        {['all', 'overdue', 'pending', 'in-progress', 'done'].map(f => (
          <button key={f} className={`tab-btn${filter === f ? ' active' : ''}`} onClick={() => setFilter(f)}>
            {f === 'all' ? 'All' : f === 'in-progress' ? 'In Progress' : f.charAt(0).toUpperCase() + f.slice(1)}
          </button>
        ))}
      </div>

      {/* Empty state */}
      {allTasks.length === 0 && (
        <div className="pg-card">
          <div className="empty-state">
            <span className="empty-icon">✅</span>
            <span className="empty-text">No assignments yet. Add your first one above!</span>
            <button className="btn-primary" onClick={() => setShowForm(true)}>+ Add Assignment</button>
          </div>
        </div>
      )}

      {/* Grouped by subject */}
      {groups.map(g => (
        <div key={g.sub} className="pg-card">
          <div className="pg-card-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span style={{ fontSize: 20 }}>{g.icon}</span>
              <span className="pg-card-title" style={{ color: g.color }}>{g.sub}</span>
              <span className="chip chip-gray">{g.tasks.length} tasks</span>
            </div>
            <button className="btn-ghost" style={{ padding: '5px 12px', fontSize: 11 }}
              onClick={() => { setForm(f => ({ ...f, subject: g.sub })); setShowForm(true) }}>
              + Add
            </button>
          </div>
          <div className="list-items">
            {g.tasks.map(t => (
              <div key={t.id} className="list-item"
                style={{ borderLeft: `2px solid ${g.color}`, borderColor: t.derivedStatus === 'overdue' ? 'rgba(255,91,91,.3)' : undefined }}>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text)', marginBottom: 6, textDecoration: t.done ? 'line-through' : 'none', opacity: t.done ? 0.6 : 1 }}>{t.title}</div>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                    <span className={`chip ${STATUS_CHIP[t.derivedStatus]}`} style={{ fontSize: 10 }}>{STATUS_LABEL[t.derivedStatus]}</span>
                    <span className={`chip ${PRI_CHIP[t.priority]}`} style={{ fontSize: 10 }}>{t.priority}</span>
                    {t.due && <span style={{ fontSize: 11, color: t.derivedStatus === 'overdue' ? 'var(--red)' : 'var(--text3)' }}>📅 {t.due}</span>}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                  <button onClick={() => toggleTask(t.id)}
                    className="btn-ghost" style={{ padding: '4px 10px', fontSize: 11 }}>
                    {t.done ? '↩ Undo' : '✓ Done'}
                  </button>
                  <button onClick={() => setDeleteTarget(t.id)}
                    style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text3)', fontSize: 13 }}>🗑️</button>
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}

      {/* Other tasks (no subject match) */}
      {otherTasks.length > 0 && (
        <div className="pg-card">
          <div className="pg-card-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span style={{ fontSize: 20 }}>📋</span>
              <span className="pg-card-title">Other</span>
            </div>
          </div>
          <div className="list-items">
            {otherTasks.map(t => (
              <div key={t.id} className="list-item">
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 13, color: 'var(--text)', fontWeight: 600 }}>{t.title}</div>
                  <div style={{ display: 'flex', gap: 6, marginTop: 4 }}>
                    <span className={`chip ${STATUS_CHIP[t.derivedStatus]}`} style={{ fontSize: 10 }}>{STATUS_LABEL[t.derivedStatus]}</span>
                    {t.due && <span style={{ fontSize: 11, color: 'var(--text3)' }}>📅 {t.due}</span>}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 6 }}>
                  <button onClick={() => toggleTask(t.id)} className="btn-ghost" style={{ padding: '4px 10px', fontSize: 11 }}>{t.done ? '↩ Undo' : '✓ Done'}</button>
                  <button onClick={() => setDeleteTarget(t.id)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text3)', fontSize: 13 }}>🗑️</button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
