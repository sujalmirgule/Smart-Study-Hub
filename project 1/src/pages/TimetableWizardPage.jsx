import { useState } from 'react'
import '../pages/Pages.css'
import { useAppContext } from '../context/AppContext'
import { timetableService } from '../services/timetableService'

/* ══════════════════════════════════════════════════════════════
   TIMETABLE WIZARD
   Auto-generate a weekly study timetable from subjects/exams/hours.
   Uses backend algorithm — no AI key required.
══════════════════════════════════════════════════════════════ */

const DAYS   = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const COLORS  = ['#14d6b8', '#39ff9a', '#f0c84a', '#ff9532', '#a064ff', '#ff5b5b', '#4a9eff']
const SLOTS   = [
  { id: 'morning',   label: 'Morning',   emoji: '🌅', times: '6–11 AM' },
  { id: 'afternoon', label: 'Afternoon', emoji: '☀️', times: '12–4 PM' },
  { id: 'evening',   label: 'Evening',   emoji: '🌆', times: '5–8 PM' },
  { id: 'night',     label: 'Night',     emoji: '🌙', times: '9–11 PM' },
]
const PRIORITY_LABELS = { 1: 'Low', 2: 'Medium', 3: 'High' }

export default function TimetableWizardPage() {
  const { state, dispatch } = useAppContext()
  const subjectsFromState = (state.subjects || []).map(s => s.name)
  const examsFromState    = (state.exams    || [])

  // Step management
  const [step, setStep] = useState(1) // 1=subjects, 2=hours/slots, 3=generated

  // Step 1: Subject config
  const [subjectConfig, setSubjectConfig] = useState(() =>
    subjectsFromState.map((name, i) => ({ name, priority: 2, color: COLORS[i % COLORS.length] }))
  )
  const [customSubject, setCustomSubject] = useState('')

  // Step 2: Hours/slots
  const [dailyHours,  setDailyHours]  = useState(6)
  const [sessionMins, setSessionMins] = useState(60)
  const [selSlots,    setSelSlots]    = useState(['morning', 'evening'])

  // Step 3: Generated grid
  const [grid,    setGrid]    = useState(null)
  const [gridSource, setGridSource] = useState('client') // 'backend' | 'client'
  const [loading, setLoading] = useState(false)
  const [error,   setError]   = useState(null)
  const [saved,   setSaved]   = useState(false)

  /* ── Helpers ───────────────────────────────────────────────── */
  const addCustomSubject = () => {
    const name = customSubject.trim()
    if (!name || subjectConfig.some(s => s.name === name)) return
    setSubjectConfig(prev => [...prev, { name, priority: 2, color: COLORS[prev.length % COLORS.length] }])
    setCustomSubject('')
  }

  const removeSubject = (name) => setSubjectConfig(prev => prev.filter(s => s.name !== name))

  const setPriority = (name, priority) =>
    setSubjectConfig(prev => prev.map(s => s.name === name ? { ...s, priority } : s))

  const toggleSlot = (id) =>
    setSelSlots(prev => prev.includes(id) ? prev.filter(s => s !== id) : [...prev, id])

  /* ── Generate ────────────────────────────────────────── */
  const generate = async () => {
    if (subjectConfig.length === 0) return setError('Add at least one subject')
    if (selSlots.length === 0)     return setError('Select at least one study slot')
    setLoading(true); setError(null); setSaved(false)
    try {
      const subjects = subjectConfig.map(s => {
        const exam = examsFromState.find(e => e.subject === s.name)
        return { ...s, examDate: exam?.date || null }
      })
      const result = await timetableService.generate({ subjects, dailyHours, slots: selSlots, sessionMins })
      setGrid(result.grid)
      setGridSource(result.source || 'client')
      setStep(3)
    } catch (e) {
      setError(e.message || 'Failed to generate timetable.')
    } finally {
      setLoading(false)
    }
  }

  /* ── Fallback: generate locally if backend offline ─────────── */
  const generateLocally = () => {
    if (subjectConfig.length === 0) return setError('Add at least one subject')
    const slotTimes = { morning: ['06:00','07:00','08:00','09:00'], afternoon: ['12:00','13:00','14:00'], evening: ['17:00','18:00','19:00'], night: ['21:00','22:00'] }
    const times    = selSlots.flatMap(s => slotTimes[s] || [])
    const sessPerDay = Math.min(Math.floor((dailyHours * 60) / sessionMins), times.length)
    const totalW   = subjectConfig.reduce((a, s) => a + s.priority, 0)
    const localGrid = {}
    DAYS.forEach(day => {
      const daySlots = []
      let t = 0
      for (const s of subjectConfig) {
        const count = Math.max(1, Math.round((s.priority / totalW) * sessPerDay))
        for (let i = 0; i < count && t < times.length; i++, t++) {
          daySlots.push({ time: times[t], subject: s.name, topic: '', duration: sessionMins })
        }
      }
      daySlots.sort((a, b) => a.time.localeCompare(b.time))
      localGrid[day] = daySlots
    })
    setGrid(localGrid); setStep(3); setError(null)
  }

  /* ── Save to planner ────────────────────────────────────────── */
  const saveToPlanner = async () => {
    // Push to AppContext planner blocks
    const blocks = []
    DAYS.forEach(day => {
      (grid[day] || []).forEach(slot => {
        blocks.push({ day, time: slot.time, subject: slot.subject, topic: slot.topic || '' })
      })
    })
    dispatch({ type: 'SET_PLANNER_FROM_TIMETABLE', payload: blocks })
    try { await timetableService.save(grid, { dailyHours, slots: selSlots, sessionMins }) } catch {}
    setSaved(true)
  }

  /* ── Update a slot inline ─────────────────────────────────── */
  const updateSlot = (day, idx, field, value) => {
    setGrid(prev => {
      const daySlots = [...(prev[day] || [])]
      daySlots[idx] = { ...daySlots[idx], [field]: value }
      return { ...prev, [day]: daySlots }
    })
  }

  const subjectColor = (name) => subjectConfig.find(s => s.name === name)?.color || 'var(--teal)'

  return (
    <div className="pg-wrap">
      <div className="pg-header">
        <div>
          <h1 className="pg-title">🗓 Timetable <span className="gradient-text">Wizard</span></h1>
          <p className="pg-sub">Auto-generate a balanced weekly study schedule from your subjects.</p>
        </div>
        {step > 1 && <button className="btn-ghost" style={{ fontSize: 12 }} onClick={() => { setStep(1); setGrid(null); setSaved(false) }}>← Restart</button>}
      </div>

      {/* Step indicator */}
      <div style={{ display: 'flex', gap: 6, marginBottom: 20 }}>
        {['Subjects', 'Schedule', 'Timetable'].map((s, i) => (
          <div key={s} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <div style={{ width: 24, height: 24, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 11, fontWeight: 700,
              background: step > i ? 'var(--teal)' : step === i + 1 ? 'rgba(20,214,184,.2)' : 'var(--surface)',
              color:      step > i ? '#000' : step === i + 1 ? 'var(--teal)' : 'var(--text3)',
              border:     step === i + 1 ? '1px solid var(--teal)' : '1px solid var(--border)',
            }}>{step > i + 1 ? '✓' : i + 1}</div>
            <span style={{ fontSize: 11, color: step === i + 1 ? 'var(--teal)' : 'var(--text3)', fontWeight: step === i + 1 ? 700 : 400 }}>{s}</span>
            {i < 2 && <span style={{ color: 'var(--border)', fontSize: 10 }}>──</span>}
          </div>
        ))}
      </div>

      {/* ── Step 1: Subjects ─────────────────────────────────── */}
      {step === 1 && (
        <div style={{ maxWidth: 600 }}>
          <div className="pg-card" style={{ marginBottom: 16 }}>
            <div className="pg-card-header"><span className="pg-card-title">📚 Your Subjects</span><span style={{ fontSize: 11, color: 'var(--text3)' }}>Set priority for each</span></div>

            {subjectConfig.length === 0 && (
              <div style={{ textAlign: 'center', padding: '20px 0', color: 'var(--text3)', fontSize: 12 }}>
                No subjects yet. Add them below or go to <strong>Settings</strong> to set up your subjects.
              </div>
            )}

            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 12 }}>
              {subjectConfig.map(s => (
                <div key={s.name} style={{ display: 'flex', alignItems: 'center', gap: 10, background: 'var(--surface)', borderRadius: 8, padding: '8px 12px' }}>
                  <div style={{ width: 12, height: 12, borderRadius: '50%', background: s.color, flexShrink: 0 }} />
                  <div style={{ flex: 1, fontSize: 13, fontWeight: 600, color: 'var(--text)' }}>{s.name}</div>
                  <div style={{ display: 'flex', gap: 4 }}>
                    {[1, 2, 3].map(p => (
                      <button key={p} onClick={() => setPriority(s.name, p)}
                        style={{ width: 28, height: 24, borderRadius: 6, border: '1px solid', cursor: 'pointer', fontSize: 10, fontWeight: 700,
                          background: s.priority === p ? `${s.color}22` : 'transparent',
                          color:      s.priority === p ? s.color : 'var(--text3)',
                          borderColor: s.priority === p ? `${s.color}55` : 'var(--border)',
                        }}>{PRIORITY_LABELS[p][0]}</button>
                    ))}
                  </div>
                  <button onClick={() => removeSubject(s.name)} style={{ background: 'none', border: 'none', color: 'var(--text3)', cursor: 'pointer', fontSize: 14, padding: '0 4px' }}>✕</button>
                </div>
              ))}
            </div>

            {/* Add custom subject */}
            <div style={{ display: 'flex', gap: 8 }}>
              <input type="text" className="form-input" style={{ flex: 1, padding: '8px 12px', fontSize: 12 }}
                placeholder="Add subject..." value={customSubject}
                onChange={e => setCustomSubject(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && addCustomSubject()} />
              <button className="btn-primary" style={{ padding: '0 16px', fontSize: 12 }} onClick={addCustomSubject}>+ Add</button>
            </div>
          </div>

          <button className="btn-primary" style={{ width: '100%', justifyContent: 'center' }} onClick={() => subjectConfig.length > 0 ? setStep(2) : setError('Add at least one subject')}>
            Next → Configure Schedule
          </button>
          {error && <div style={{ color: 'var(--red)', fontSize: 12, marginTop: 8 }}>⚠ {error}</div>}
        </div>
      )}

      {/* ── Step 2: Hours & slots ────────────────────────────── */}
      {step === 2 && (
        <div style={{ maxWidth: 600 }}>
          <div className="pg-card" style={{ marginBottom: 14 }}>
            <div className="pg-card-header"><span className="pg-card-title">⏱️ Study Hours per Day</span></div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
              <input type="range" min={1} max={12} value={dailyHours} onChange={e => setDailyHours(+e.target.value)} style={{ flex: 1, accentColor: 'var(--teal)' }} />
              <div style={{ fontSize: 24, fontWeight: 900, color: 'var(--teal)', minWidth: 60, textAlign: 'center' }}>{dailyHours}h</div>
            </div>
          </div>

          <div className="pg-card" style={{ marginBottom: 14 }}>
            <div className="pg-card-header"><span className="pg-card-title">📏 Session Length</span></div>
            <div style={{ display: 'flex', gap: 8 }}>
              {[30, 45, 60, 90].map(m => (
                <button key={m} onClick={() => setSessionMins(m)}
                  style={{ padding: '8px 16px', borderRadius: 8, border: '1px solid', cursor: 'pointer', fontSize: 12, fontWeight: 600,
                    background: sessionMins === m ? 'rgba(20,214,184,.12)' : 'var(--surface)',
                    color:      sessionMins === m ? 'var(--teal)' : 'var(--text3)',
                    borderColor: sessionMins === m ? 'rgba(20,214,184,.3)' : 'var(--border)',
                  }}>{m} min</button>
              ))}
            </div>
          </div>

          <div className="pg-card" style={{ marginBottom: 16 }}>
            <div className="pg-card-header"><span className="pg-card-title">🌤 Preferred Study Slots</span></div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              {SLOTS.map(slot => (
                <button key={slot.id} onClick={() => toggleSlot(slot.id)}
                  style={{ padding: '12px 14px', borderRadius: 10, border: '1px solid', cursor: 'pointer', textAlign: 'left',
                    background: selSlots.includes(slot.id) ? 'rgba(20,214,184,.08)' : 'var(--surface)',
                    borderColor: selSlots.includes(slot.id) ? 'rgba(20,214,184,.35)' : 'var(--border)',
                  }}>
                  <div style={{ fontSize: 20, marginBottom: 4 }}>{slot.emoji}</div>
                  <div style={{ fontSize: 12, fontWeight: 700, color: selSlots.includes(slot.id) ? 'var(--teal)' : 'var(--text)' }}>{slot.label}</div>
                  <div style={{ fontSize: 10, color: 'var(--text3)' }}>{slot.times}</div>
                </button>
              ))}
            </div>
          </div>

          {error && <div style={{ color: 'var(--red)', fontSize: 12, marginBottom: 10 }}>⚠ {error}</div>}

          <div style={{ display: 'flex', gap: 10 }}>
            <button className="btn-ghost" onClick={() => setStep(1)}>← Back</button>
            <button className="btn-primary" style={{ flex: 1, justifyContent: 'center' }} onClick={generate} disabled={loading}>
              {loading ? '⏳ Generating...' : '✨ Generate Timetable'}
            </button>
          </div>
          <div style={{ fontSize: 10, color: 'var(--text3)', textAlign: 'center', marginTop: 8 }}>
            💡 Works instantly — no backend or API key needed
          </div>
        </div>
      )}

      {/* ── Step 3: Generated grid ───────────────────────────── */}
      {step === 3 && grid && (
        <>
          {saved && (
            <div style={{ background: 'rgba(20,214,184,.1)', border: '1px solid rgba(20,214,184,.3)', borderRadius: 10, padding: '10px 14px', marginBottom: 14, fontSize: 12, color: 'var(--teal)' }}>
              ✅ Timetable saved to your planner!
            </div>
          )}
          {!saved && gridSource === 'client' && (
            <div style={{ background: 'rgba(88,130,255,.07)', border: '1px solid rgba(88,130,255,.2)', borderRadius: 10, padding: '8px 14px', marginBottom: 14, fontSize: 11, color: '#789dff', display: 'flex', gap: 8, alignItems: 'center' }}>
              <span>📡</span>
              <span>Generated locally (backend offline) — all features work. Start backend to enable cloud sync.</span>
            </div>
          )}

          <div style={{ overflowX: 'auto', marginBottom: 16 }}>
            <div style={{ display: 'grid', gridTemplateColumns: `repeat(${DAYS.length}, minmax(130px, 1fr))`, gap: 8, minWidth: 900 }}>
              {DAYS.map(day => (
                <div key={day}>
                  <div style={{ fontSize: 11, fontWeight: 800, textTransform: 'uppercase', color: 'var(--text3)', textAlign: 'center', marginBottom: 6, letterSpacing: 1 }}>{day}</div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    {(grid[day] || []).map((slot, i) => (
                      <div key={i} style={{ background: `${subjectColor(slot.subject)}18`, border: `1px solid ${subjectColor(slot.subject)}33`, borderRadius: 8, padding: '8px 10px' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                          <span style={{ fontSize: 10, color: 'var(--text3)' }}>⏰ {slot.time}</span>
                          <span style={{ fontSize: 9, color: 'var(--text3)' }}>{slot.duration}m</span>
                        </div>
                        <div style={{ fontSize: 11, fontWeight: 700, color: subjectColor(slot.subject), marginBottom: 4 }}>{slot.subject}</div>
                        <input type="text" placeholder="Topic..." value={slot.topic}
                          onChange={e => updateSlot(day, i, 'topic', e.target.value)}
                          style={{ width: '100%', background: 'transparent', border: 'none', outline: 'none', fontSize: 10, color: 'var(--text2)', padding: 0 }}
                        />
                      </div>
                    ))}
                    {(!grid[day] || grid[day].length === 0) && (
                      <div style={{ textAlign: 'center', padding: '10px 0', fontSize: 10, color: 'var(--text3)' }}>Rest day</div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div style={{ display: 'flex', gap: 10 }}>
            <button className="btn-ghost" onClick={() => { setStep(2); setGrid(null) }}>↺ Regenerate</button>
            <button className="btn-primary" style={{ flex: 1, justifyContent: 'center' }} onClick={saveToPlanner} disabled={saved}>
              {saved ? '✓ Saved to Planner' : '💾 Save to My Planner'}
            </button>
          </div>
        </>
      )}
    </div>
  )
}
