import { useState, useEffect } from 'react'
import '../pages/Pages.css'
import { useAppContext } from '../context/AppContext'
import { revisionService } from '../services/revisionService'

/* ══════════════════════════════════════════════════════════════
   REVISION PLANNER
   Generate exam-focused revision roadmaps from real exam data.
   Uses backend algorithm — no AI key required.
══════════════════════════════════════════════════════════════ */

const PHASE_CONFIG = {
  concept:  { label: 'Concept Review',   emoji: '📖', color: '#14d6b8' },
  practice: { label: 'Question Practice',emoji: '✏️',  color: '#39ff9a' },
  mock:     { label: 'Mock Test',        emoji: '📝', color: '#f0c84a' },
  final:    { label: 'Final Revision',   emoji: '🔁', color: '#ff9532' },
  exam:     { label: 'Exam Day',         emoji: '🏆', color: '#ff5b5b' },
}

function PlanCard({ item, onToggle, onPushToTasks }) {
  const cfg = PHASE_CONFIG[item.phase] || PHASE_CONFIG.concept
  return (
    <div style={{ display: 'flex', gap: 14, alignItems: 'flex-start', padding: '12px 0', borderBottom: '1px solid var(--border)' }}>
      {/* Day indicator */}
      <div style={{ textAlign: 'center', minWidth: 45, flexShrink: 0 }}>
        <div style={{ fontSize: 10, color: 'var(--text3)', marginBottom: 2 }}>Day</div>
        <div style={{ fontSize: 20, fontWeight: 900, color: item.isExamDay ? '#ff5b5b' : 'var(--text)', lineHeight: 1 }}>{item.day}</div>
        <div style={{ fontSize: 9, color: 'var(--text3)' }}>{item.date}</div>
      </div>

      {/* Phase badge + content */}
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6 }}>
          <div style={{ background: `${cfg.color}22`, border: `1px solid ${cfg.color}44`, borderRadius: 6, padding: '2px 8px', fontSize: 10, fontWeight: 700, color: cfg.color }}>
            {cfg.emoji} {item.phaseLabel}
          </div>
          {item.done && <span style={{ fontSize: 10, color: 'var(--teal)' }}>✓ Done</span>}
        </div>
        {/* Topics */}
        {!item.isExamDay && item.topics?.length > 0 && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
            {item.topics.map((t, i) => (
              <span key={i} className="chip chip-gray" style={{ fontSize: 10 }}>{t}</span>
            ))}
          </div>
        )}
        {item.isExamDay && <div style={{ fontSize: 13, color: 'var(--text2)', fontStyle: 'italic' }}>{item.topics?.[0]}</div>}
      </div>

      {/* Actions */}
      {!item.isExamDay && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 5, flexShrink: 0 }}>
          <button onClick={() => onToggle(item.day - 1)}
            style={{ padding: '4px 10px', borderRadius: 6, border: '1px solid', cursor: 'pointer', fontSize: 10, fontWeight: 600,
              background: item.done ? 'rgba(20,214,184,.12)' : 'var(--surface)',
              color:      item.done ? 'var(--teal)' : 'var(--text3)',
              borderColor: item.done ? 'rgba(20,214,184,.3)' : 'var(--border)',
            }}>
            {item.done ? '✓ Done' : '○ Mark Done'}
          </button>
          <button onClick={() => onPushToTasks(item)}
            style={{ padding: '4px 10px', borderRadius: 6, border: '1px solid var(--border)', cursor: 'pointer', fontSize: 10, color: 'var(--text3)', background: 'var(--surface)' }}>
            → Add to Tasks
          </button>
        </div>
      )}
    </div>
  )
}

export default function RevisionPlannerPage() {
  const { state, dispatch } = useAppContext()
  const exams = (state.exams || []).filter(e => new Date(e.date) > new Date())

  const [selectedExam,   setSelectedExam]   = useState(exams[0]?.id || '')
  const [customTopics,   setCustomTopics]   = useState('')
  const [availableDays,  setAvailableDays]  = useState(7)
  const [plan,           setPlan]           = useState(null)
  const [loading,        setLoading]        = useState(false)
  const [error,          setError]          = useState(null)
  const [saved,          setSaved]          = useState(false)

  const exam = exams.find(e => e.id === selectedExam)

  const generate = async () => {
    if (!exam) return setError('Select an exam first')
    const topics = customTopics.split('\n').map(t => t.trim()).filter(Boolean)
    if (topics.length === 0 && (exam.topics || []).length === 0) return setError('Enter at least one topic to revise')
    setLoading(true); setError(null); setSaved(false)

    const allTopics = topics.length > 0 ? topics : (exam.topics || [exam.subject])

    try {
      const result = await revisionService.generate({
        examTitle:    exam.subject,
        topics:       allTopics,
        examDate:     exam.date,
        availableDays,
      })
      setPlan(result.plan)
    } catch (e) {
      // Offline fallback — pure JS version
      generateOffline(exam.subject, allTopics, exam.date, availableDays)
    } finally {
      setLoading(false)
    }
  }

  const generateOffline = (examTitle, topics, examDate, days) => {
    const phases = [
      { id: 'concept',  label: 'Concept Review',   emoji: '📖', color: '#14d6b8', weight: 0.35 },
      { id: 'practice', label: 'Question Practice', emoji: '✏️',  color: '#39ff9a', weight: 0.35 },
      { id: 'mock',     label: 'Mock Test',         emoji: '📝', color: '#f0c84a', weight: 0.15 },
      { id: 'final',    label: 'Final Revision',    emoji: '🔁', color: '#ff9532', weight: 0.15 },
    ]
    const today = new Date(); today.setHours(0,0,0,0)
    const examDay = new Date(examDate); examDay.setHours(0,0,0,0)
    const daysToExam = Math.max(1, Math.round((examDay - today) / 86400000))
    const effectiveDays = Math.min(days, daysToExam - 1 || 1)
    const result = []; let offset = 0
    for (const phase of phases) {
      const pDays = Math.max(1, Math.round(phase.weight * effectiveDays))
      const tpd   = Math.max(1, Math.ceil(topics.length / pDays))
      for (let d = 0; d < pDays; d++) {
        const date = new Date(today); date.setDate(today.getDate() + offset)
        result.push({ day: offset + 1, date: date.toISOString().slice(0,10), phase: phase.id, phaseLabel: phase.label, emoji: phase.emoji, color: phase.color, topics: topics.slice(d*tpd,(d+1)*tpd) || topics, done: false })
        offset++
      }
    }
    const examDate2 = new Date(examDate)
    result.push({ day: offset+1, date: examDate2.toISOString().slice(0,10), phase:'exam', phaseLabel:'Exam Day 🎯', emoji:'🏆', color:'#ff5b5b', topics:["Good luck!"], done:false, isExamDay:true })
    setPlan(result)
  }

  const toggleDone = (idx) => setPlan(prev => prev.map((item, i) => i === idx ? { ...item, done: !item.done } : item))

  const pushToTasks = (item) => {
    dispatch({
      type: 'ADD_TASK',
      payload: {
        id:       Date.now().toString(),
        title:    `${item.phaseLabel}: ${item.topics.join(', ')}`,
        subject:  exam?.subject || '',
        due:      item.date,
        priority: 'high',
        done:     false,
        status:   'pending',
        progress: 0,
      }
    })
  }

  const doneCount = plan?.filter(p => p.done && !p.isExamDay).length || 0
  const totalCount = plan?.filter(p => !p.isExamDay).length || 0
  const pct = totalCount > 0 ? Math.round((doneCount / totalCount) * 100) : 0

  return (
    <div className="pg-wrap">
      <div className="pg-header">
        <div>
          <h1 className="pg-title">📋 Revision <span className="gradient-text">Planner</span></h1>
          <p className="pg-sub">Generate a day-by-day revision roadmap tailored to your exam.</p>
        </div>
      </div>

      {exams.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '60px 20px' }}>
          <div style={{ fontSize: 56, marginBottom: 16 }}>📅</div>
          <div style={{ fontSize: 16, fontWeight: 600, color: 'var(--text2)', marginBottom: 8 }}>No upcoming exams</div>
          <div style={{ fontSize: 12, color: 'var(--text3)', lineHeight: 1.7 }}>
            Add your exams in the <strong style={{ color: 'var(--teal)' }}>Exams</strong> section first,<br />then come back to generate your revision plan.
          </div>
        </div>
      ) : (
        <div className="pg-grid-2">
          {/* Setup panel */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div className="pg-card">
              <div className="pg-card-header"><span className="pg-card-title">🎯 Select Exam</span></div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {exams.map(e => {
                  const days = Math.round((new Date(e.date) - new Date()) / 86400000)
                  return (
                    <button key={e.id} onClick={() => { setSelectedExam(e.id); setPlan(null) }}
                      style={{ padding: '10px 14px', borderRadius: 10, border: '1px solid', cursor: 'pointer', textAlign: 'left', display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                        background: selectedExam === e.id ? 'rgba(20,214,184,.08)' : 'var(--surface)',
                        borderColor: selectedExam === e.id ? 'rgba(20,214,184,.35)' : 'var(--border)',
                      }}>
                      <div>
                        <div style={{ fontSize: 13, fontWeight: 700, color: selectedExam === e.id ? 'var(--teal)' : 'var(--text)' }}>{e.subject}</div>
                        <div style={{ fontSize: 10, color: 'var(--text3)' }}>{new Date(e.date).toLocaleDateString()}</div>
                      </div>
                      <span style={{ fontSize: 11, background: days <= 7 ? 'rgba(255,91,91,.12)' : 'rgba(20,214,184,.1)', color: days <= 7 ? 'var(--red)' : 'var(--teal)', borderRadius: 6, padding: '3px 8px' }}>
                        {days}d left
                      </span>
                    </button>
                  )
                })}
              </div>
            </div>

            <div className="pg-card">
              <div className="pg-card-header"><span className="pg-card-title">📝 Topics to Revise</span></div>
              <div style={{ fontSize: 11, color: 'var(--text3)', marginBottom: 8 }}>One per line. Leave blank to use all exam topics.</div>
              <textarea style={{ width: '100%', minHeight: 100, background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 8, padding: '10px 12px', fontSize: 12, color: 'var(--text)', resize: 'vertical', outline: 'none', fontFamily: 'inherit' }}
                placeholder={`e.g.\nNewton's Laws\nThermodynamics\nWave Optics`}
                value={customTopics}
                onChange={e => setCustomTopics(e.target.value)} />
            </div>

            <div className="pg-card">
              <div className="pg-card-header"><span className="pg-card-title">📅 Available Revision Days</span></div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 8 }}>
                <input type="range" min={1} max={30} value={availableDays} onChange={e => setAvailableDays(+e.target.value)} style={{ flex: 1, accentColor: 'var(--teal)' }} />
                <div style={{ fontSize: 22, fontWeight: 900, color: 'var(--teal)', minWidth: 40, textAlign: 'center' }}>{availableDays}</div>
              </div>
              <div style={{ fontSize: 10, color: 'var(--text3)' }}>Actual days used = min({availableDays}, days until exam - 1)</div>
            </div>

            {error && <div style={{ color: 'var(--red)', fontSize: 12, padding: '8px 12px', background: 'rgba(255,91,91,.08)', borderRadius: 8 }}>⚠ {error}</div>}

            <button className="btn-primary" style={{ width: '100%', justifyContent: 'center' }} onClick={generate} disabled={loading || !exam}>
              {loading ? '⏳ Generating...' : '🗺 Generate Revision Plan'}
            </button>
          </div>

          {/* Plan display */}
          <div>
            {!plan ? (
              <div className="pg-card" style={{ textAlign: 'center', padding: '40px 20px', color: 'var(--text3)' }}>
                <div style={{ fontSize: 40, marginBottom: 12 }}>🗺</div>
                <div style={{ fontSize: 14, color: 'var(--text2)', marginBottom: 6 }}>No plan generated yet</div>
                <div style={{ fontSize: 12 }}>Select an exam and click Generate.</div>
              </div>
            ) : (
              <div className="pg-card">
                <div className="pg-card-header">
                  <span className="pg-card-title">🗓 Your Revision Plan — {exam?.subject}</span>
                </div>
                {/* Progress */}
                <div style={{ marginBottom: 14 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: 'var(--text3)', marginBottom: 6 }}>
                    <span>{doneCount}/{totalCount} days completed</span><span style={{ color: 'var(--teal)' }}>{pct}%</span>
                  </div>
                  <div className="prog-track"><div className="prog-fill prog-teal" style={{ width: `${pct}%` }} /></div>
                </div>
                {/* Plan items */}
                <div style={{ maxHeight: 500, overflowY: 'auto' }}>
                  {plan.map((item, idx) => (
                    <PlanCard key={idx} item={item} onToggle={toggleDone} onPushToTasks={pushToTasks} />
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
