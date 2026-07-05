import { useState } from 'react'
import '../pages/Pages.css'
import { useAppContext } from '../context/AppContext'
import DeleteConfirmModal from '../components/DeleteConfirmModal'

const URGENCY_COLOR = { urgent: 'var(--red)', medium: 'var(--gold)', low: 'var(--teal)' }
const URGENCY_CHIP  = { urgent: 'chip-red',   medium: 'chip-gold',   low:  'chip-teal'  }
const SUBJECT_ICONS = { Mathematics: '📘', Physics: '⚛️', Chemistry: '🧪', English: '📝', Biology: '🧬', History: '📜', Computer: '💻', Other: '📋' }

const BLANK_EXAM = { subject: 'Physics', date: '', icon: '⚛️', topics: '', chapters: 0, done: 0 }

// Auto-calculate prep % from done/total chapters
function calcPrep(done, chapters) {
  if (!chapters || chapters <= 0) return 0
  return Math.min(100, Math.round((done / chapters) * 100))
}

export default function ExamsPage() {
  const { state, addExam, deleteExam, updateExam, computeDays, computeUrgency } = useAppContext()

  // Live exams from shared state — recompute days on render
  const exams = (state.exams || []).map(e => ({
    ...e,
    days:    computeDays(e.date),
    urgency: computeUrgency(computeDays(e.date)),
    // Auto-compute prep from chapters if available, else keep stored prep
    prep: (e.chapters > 0) ? calcPrep(e.done || 0, e.chapters) : (e.prep || 0),
  })).sort((a, b) => a.days - b.days)

  const [selected,      setSelected]      = useState(null)
  const [showForm,      setShowForm]      = useState(false)
  const [form,          setForm]          = useState(BLANK_EXAM)
  const [error,         setError]         = useState('')
  // Delete modal state
  const [deleteTarget,  setDeleteTarget]  = useState(null) // exam id to delete

  // Stats
  const nextExamDays = exams.length > 0 ? exams[0].days : null
  const avgPrep      = exams.length > 0 ? Math.round(exams.reduce((a, e) => a + (e.prep || 0), 0) / exams.length) : 0
  const fullyReady   = exams.filter(e => (e.prep || 0) >= 80).length

  const handleSubjectChange = (sub) => {
    const icon = SUBJECT_ICONS[sub] || '📋'
    setForm(f => ({ ...f, subject: sub, icon }))
  }

  const handleAdd = () => {
    if (!form.subject.trim()) { setError('Subject is required.'); return }
    if (!form.date)           { setError('Exam date is required.'); return }
    const topicsArr = form.topics ? form.topics.split(',').map(t => t.trim()).filter(Boolean) : []
    const chaptersN = parseInt(form.chapters) || 0
    const doneN     = parseInt(form.done) || 0
    const autoPrep  = chaptersN > 0 ? calcPrep(doneN, chaptersN) : 0
    addExam({
      subject:  form.subject.trim(),
      date:     form.date,
      icon:     form.icon || SUBJECT_ICONS[form.subject] || '📋',
      topics:   topicsArr,
      chapters: chaptersN,
      done:     doneN,
      prep:     autoPrep,
    })
    setForm(BLANK_EXAM)
    setShowForm(false)
    setError('')
  }

  const handleChapterUpdate = (id, field, val) => {
    const exam = exams.find(e => e.id === id)
    if (!exam) return
    const updated = { ...exam, [field]: Math.max(0, val) }
    const newPrep = updated.chapters > 0 ? calcPrep(updated.done, updated.chapters) : updated.prep
    updateExam(id, { [field]: Math.max(0, val), prep: newPrep })
  }

  const confirmDelete = (id) => setDeleteTarget(id)

  const doDelete = () => {
    if (deleteTarget) { deleteExam(deleteTarget); setDeleteTarget(null) }
  }



  return (
    <div className="pg-wrap">
      <DeleteConfirmModal
        open={!!deleteTarget}
        itemType="exam"
        onConfirm={doDelete}
        onCancel={() => setDeleteTarget(null)}
      />

      <div className="pg-header">
        <div>
          <h1 className="pg-title">📅 Exam <span className="gradient-text">Countdown</span></h1>
          <p className="pg-sub">Track upcoming exams, prep progress, and revision checklists.</p>
        </div>
        <button className="btn-primary" onClick={() => { setShowForm(s => !s); setError('') }}>
          {showForm ? '✕ Cancel' : '+ Add Exam'}
        </button>
      </div>

      {/* Add Exam Form */}
      {showForm && (
        <div className="pg-card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className="pg-card-header"><span className="pg-card-title">📝 New Exam</span></div>
          {error && <div style={{ fontSize: 12, color: 'var(--red)', fontWeight: 600 }}>⚠ {error}</div>}
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <div style={{ flex: 2, minWidth: 160 }}>
              <label className="settings-label">Subject *</label>
              <select className="settings-input" value={form.subject}
                onChange={e => handleSubjectChange(e.target.value)}>
                {Object.keys(SUBJECT_ICONS).map(s => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div style={{ flex: 2, minWidth: 160 }}>
              <label className="settings-label">Exam Date *</label>
              <input className="settings-input" type="date" value={form.date}
                onChange={e => setForm(f => ({ ...f, date: e.target.value }))} />
            </div>
            <div style={{ flex: 1, minWidth: 100 }}>
              <label className="settings-label">Total Chapters</label>
              <input className="settings-input" type="number" min="0" value={form.chapters}
                onChange={e => setForm(f => ({ ...f, chapters: e.target.value }))} />
            </div>
            <div style={{ flex: 1, minWidth: 100 }}>
              <label className="settings-label">Done Chapters</label>
              <input className="settings-input" type="number" min="0" value={form.done}
                onChange={e => setForm(f => ({ ...f, done: e.target.value }))} />
            </div>
          </div>

          {/* Auto prep preview */}
          {(parseInt(form.chapters) > 0) && (
            <div style={{ fontSize: 11, color: 'var(--text3)', background: 'rgba(20,214,184,.06)', borderRadius: 8, padding: '6px 12px' }}>
              📊 Prep will be auto-calculated: {calcPrep(parseInt(form.done) || 0, parseInt(form.chapters) || 1)}%
              ({form.done || 0}/{form.chapters} chapters)
            </div>
          )}

          <div>
            <label className="settings-label">Revision Topics (comma-separated)</label>
            <input className="settings-input" placeholder="e.g. Thermodynamics, Waves, Optics"
              value={form.topics} onChange={e => setForm(f => ({ ...f, topics: e.target.value }))} />
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="btn-primary" style={{ padding: '8px 20px' }} onClick={handleAdd}>Add Exam</button>
            <button className="btn-ghost"   style={{ padding: '8px 16px' }} onClick={() => { setShowForm(false); setError(''); }}>Cancel</button>
          </div>
        </div>
      )}

      {/* Overview stats */}
      <div className="pg-grid-4">
        {[
          { l: 'Total Exams',  v: exams.length,                                         icon: '📋' },
          { l: 'Next Exam In', v: nextExamDays !== null ? `${nextExamDays} Days` : 'N/A', icon: '🔴' },
          { l: 'Avg Prep',     v: `${avgPrep}%`,                                         icon: '📊' },
          { l: 'Fully Ready',  v: fullyReady,                                             icon: '✅' },
        ].map(s => (
          <div key={s.l} className="mini-stat">
            <div className="mini-stat-val">{s.icon} {s.v}</div>
            <div className="mini-stat-lbl">{s.l}</div>
          </div>
        ))}
      </div>

      {/* Empty state */}
      {exams.length === 0 && (
        <div className="pg-card">
          <div className="empty-state">
            <span className="empty-icon">📅</span>
            <span className="empty-text">No exams added yet. Add your first exam to start tracking!</span>
            <button className="btn-primary" onClick={() => setShowForm(true)}>+ Add Exam</button>
          </div>
        </div>
      )}

      {/* Exam cards */}
      {exams.length > 0 && (
        <div className="pg-grid-2">
          {exams.map((e) => (
            <div key={e.id} className={`pg-card${selected === e.id ? ' glow-card' : ''}`}
              style={{ cursor: 'pointer', borderColor: selected === e.id ? 'rgba(20,214,184,.3)' : 'var(--border)' }}
              onClick={() => setSelected(selected === e.id ? null : e.id)}>
              <div className="pg-card-header">
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <span style={{ fontSize: 24 }}>{e.icon}</span>
                  <div>
                    <div className="pg-card-title">{e.subject}</div>
                    <div style={{ fontSize: 11, color: 'var(--text3)', marginTop: 2 }}>
                      {e.date ? new Date(e.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : ''}
                    </div>
                  </div>
                </div>
                <div style={{ textAlign: 'center', background: 'var(--surface)', borderRadius: 10, padding: '8px 14px' }}>
                  <div style={{ fontFamily: 'Outfit,sans-serif', fontWeight: 900, fontSize: 22, color: URGENCY_COLOR[e.urgency] }}>{e.days}</div>
                  <div style={{ fontSize: 10, color: 'var(--text3)' }}>days left</div>
                </div>
              </div>

              {/* Prep bar — auto-calculated */}
              <div style={{ marginBottom: 12 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: 'var(--text3)', marginBottom: 6 }}>
                  <span>Preparation Progress</span>
                  <span style={{ color: URGENCY_COLOR[e.urgency], fontWeight: 700 }}>{e.prep || 0}%</span>
                </div>
                <div className="prog-track">
                  <div className="prog-fill" style={{ width: `${e.prep || 0}%`, background: URGENCY_COLOR[e.urgency] }} />
                </div>
              </div>

              {/* Chapter inline edit */}
              {e.chapters > 0 && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10, fontSize: 12, color: 'var(--text3)' }}>
                  <span>Chapters:</span>
                  <button onClick={ev => { ev.stopPropagation(); handleChapterUpdate(e.id, 'done', (e.done || 0) - 1) }}
                    style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text3)', fontSize: 13 }}>−</button>
                  <span style={{ fontWeight: 700, color: 'var(--text)', minWidth: 50, textAlign: 'center' }}>
                    {e.done || 0} / {e.chapters}
                  </span>
                  <button onClick={ev => { ev.stopPropagation(); handleChapterUpdate(e.id, 'done', (e.done || 0) + 1) }}
                    style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--teal)', fontSize: 13 }}>+</button>
                </div>
              )}

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span className={`chip ${URGENCY_CHIP[e.urgency]}`}>
                  {e.urgency === 'urgent' ? '🔴 Urgent' : e.urgency === 'medium' ? '🟡 Medium' : '🟢 On Track'}
                </span>
                <button onClick={ev => { ev.stopPropagation(); confirmDelete(e.id) }}
                  style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text3)', fontSize: 13 }} title="Delete exam">🗑️</button>
              </div>

              {/* Expanded: topics + Start Revision */}
              {selected === e.id && e.topics?.length > 0 && (
                <div style={{ marginTop: 14, borderTop: '1px solid var(--border)', paddingTop: 14 }}>
                  <div className="section-label">Revision Topics</div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 14 }}>
                    {e.topics.map(t => <span key={t} className="chip chip-gray">{t}</span>)}
                  </div>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button className="btn-primary" style={{ flex: 1, justifyContent: 'center' }}>📋 Start Revision</button>
                    <button className="btn-ghost" style={{ flex: 1, justifyContent: 'center' }}>View Schedule</button>
                  </div>
                </div>
              )}
              {selected === e.id && (!e.topics || e.topics.length === 0) && (
                <div style={{ marginTop: 14, borderTop: '1px solid var(--border)', paddingTop: 14 }}>
                  <div style={{ fontSize: 12, color: 'var(--text3)', marginBottom: 10 }}>No revision topics added for this exam.</div>
                  <button className="btn-primary" style={{ width: '100%', justifyContent: 'center' }}>📋 Start Revision</button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Timeline */}
      {exams.length > 0 && (
        <div className="pg-card">
          <div className="pg-card-header"><span className="pg-card-title">📍 Exam Timeline</span></div>
          <div style={{ display: 'flex', gap: 0, overflowX: 'auto', paddingBottom: 8 }}>
            {exams.map((e) => (
              <div key={e.id} style={{ flex: 1, minWidth: 120, display: 'flex', flexDirection: 'column', alignItems: 'center', position: 'relative' }}>
                <div style={{ width: 2, height: 20, background: URGENCY_COLOR[e.urgency] }} />
                <div style={{ width: 14, height: 14, borderRadius: '50%', background: URGENCY_COLOR[e.urgency], boxShadow: `0 0 10px ${URGENCY_COLOR[e.urgency]}` }} />
                <div style={{ width: '100%', height: 2, background: 'var(--border)', marginTop: -7, zIndex: -1 }} />
                <div style={{ marginTop: 10, textAlign: 'center' }}>
                  <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text)' }}>{e.icon} {e.subject}</div>
                  <div style={{ fontSize: 11, color: 'var(--text3)', marginTop: 2 }}>
                    {e.date ? new Date(e.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : ''}
                  </div>
                  <span className={`chip ${URGENCY_CHIP[e.urgency]}`} style={{ marginTop: 6 }}>{e.days}d left</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
