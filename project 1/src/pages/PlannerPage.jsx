/**
 * PlannerPage.jsx
 *
 * Two-tab planner:
 *  - Weekly  → recurring weekday timetable (backend: PlannerBlock)
 *  - Monthly → exact-date one-time entries (local: AppContext.monthlyPlans)
 *
 * Custom subject:
 *  - Dropdown always starts EMPTY (value "")
 *  - Text input below for typing any custom subject
 *  - finalSubject = customSubject.trim() ? customSubject : dropdown value
 */

import { useState, useMemo } from 'react'
import { useAppContext } from '../context/AppContext'
import './Pages.css'

/* ──────────────────────────── constants ──────────────────────────────────── */
const DAYS          = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const DAY_FULL      = { Mon: 'Monday', Tue: 'Tuesday', Wed: 'Wednesday', Thu: 'Thursday', Fri: 'Friday', Sat: 'Saturday', Sun: 'Sunday' }
const SLOT_TIMES    = ['06:00','07:00','08:00','09:00','10:00','11:00','12:00','13:00','14:00','15:00','16:00','17:00','18:00','19:00','20:00']
const PRESET_SUBJECTS = ['Mathematics', 'Physics', 'Chemistry', 'English', 'Biology', 'Computer Science', 'History', 'Geography', 'Mock Test', 'Revision', 'Break']
const COLORS        = ['#14d6b8','#f7c948','#f97316','#3b82f6','#a855f7','#ef4444','#22c55e','#06b6d4']

const SUB_COLORS = { Mathematics: '#3b82f6', Physics: '#a855f7', Chemistry: '#f97316', English: '#22c55e', Biology: '#14d6b8', 'Mock Test': '#ef4444', Revision: '#f7c948', Break: '#6b7280' }

const subjectBg = (name) => {
  const c = SUB_COLORS[name] || '#14d6b8'
  return { background: c + '22', borderLeft: `3px solid ${c}`, color: c }
}

/* blank form states */
const BLANK_WEEKLY  = { day: 'Mon', time: '08:00', endTime: '09:00', subject: '', topic: '' }
const BLANK_MONTHLY = { date: '', time: '09:00', endTime: '10:00', subject: '', description: '', color: '#14d6b8' }

/* calendar helpers */
function daysInMonth(y, m) { return new Date(y, m + 1, 0).getDate() }
function firstWeekday(y, m) { return (new Date(y, m, 1).getDay() + 6) % 7 } // 0=Mon



/* ──────────────────────────── component ──────────────────────────────────── */
export default function PlannerPage() {
  const { state, addPlannerBlock, deletePlannerBlock, addMonthlyPlan, deleteMonthlyPlan, addScheduleItem } = useAppContext()
  const planner      = state.planner      || {}
  const monthlyPlans = state.monthlyPlans || []
  const savedSubjects = (state.subjects || []).map(s => s.name)

  /* ── tab state ── */
  const [tab, setTab] = useState('weekly')  // 'weekly' | 'monthly'

  /* ── weekly form ── */
  const [showWForm, setShowWForm]   = useState(false)
  const [wForm, setWForm]           = useState(BLANK_WEEKLY)
  const [wError, setWError]         = useState('')
  const [wSaved, setWsaved]         = useState(false)

  /* ── monthly state ── */
  const today   = new Date()
  const [calY, setCalY] = useState(today.getFullYear())
  const [calM, setCalM] = useState(today.getMonth())

  const [showMForm, setShowMForm]   = useState(false)
  const [mForm, setMForm]           = useState(BLANK_MONTHLY)
  const [mError, setMError]         = useState('')
  const [mSaved, setMSaved]         = useState(false)

  const [showWeeklyInMonth, setShowWeeklyInMonth] = useState(false)

  /* ── weekly filter ── */
  const [filterSub, setFilterSub]   = useState('All')

  /* ──────── WEEKLY HANDLERS ──────── */
  const handleAddWeekly = () => {
    const final = wForm.subject === 'custom' ? (wForm.customSubject || 'General') : wForm.subject
    if (!final) { setWError('Please select a subject.'); return }
    if (!wForm.time) { setWError('Please select a start time.'); return }
    addPlannerBlock(wForm.day, {
      time:    wForm.time,
      subject: final,
      topic:   wForm.topic || final,
    })
    addScheduleItem({
      time:    wForm.time,
      subject: final,
      topic:   wForm.topic || final,
      tag:     state.subjects?.find(s => s.name === final)?.tag || '📚',
      status:  'upcoming',
      day:     wForm.day,
    })
    setWaved(true)
    setTimeout(() => { setWaved(false); setWForm(BLANK_WEEKLY); setShowWForm(false); setWError('') }, 1000)
  }
  const [waved, setWaved] = useState(false)

  /* ──────── MONTHLY HANDLERS ──────── */
  const handleAddMonthly = () => {
    if (!mForm.date) { setMError('Please select an exact date.'); return }
    const final = mForm.subject === 'custom' ? (mForm.customSubject || 'General') : mForm.subject
    if (!final) { setMError('Please select a subject.'); return }
    addMonthlyPlan({ ...mForm, finalSubject: final })
    setMSaved(true)
    setTimeout(() => { setMSaved(false); setMForm(BLANK_MONTHLY); setShowMForm(false); setMError('') }, 1000)
  }

  /* ──────── calendar data ──────── */
  const dim  = daysInMonth(calY, calM)
  const fw   = firstWeekday(calY, calM)
  const monthLabel = new Date(calY, calM, 1).toLocaleString('en-US', { month: 'long', year: 'numeric' })

  /* monthly plans indexed by date string for fast lookup */
  const mpByDate = useMemo(() => {
    const m = {}
    monthlyPlans.forEach(p => {
      if (!m[p.date]) m[p.date] = []
      m[p.date].push(p)
    })
    return m
  }, [monthlyPlans])

  /* Planner filtering logic (Sirf jo din khatam hua usse reset karo) */
  const activePlanner = useMemo(() => {
    const today = new Date().getDay(); // 0=Sun, 1=Mon...
    const fullDayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    // Map today to 0=Mon, 6=Sun to match DAYS array
    const todayIndex = (today + 6) % 7;
    
    const newPlanner = {};
    DAYS.forEach((d, i) => {
      newPlanner[d] = i >= todayIndex ? (planner[d] || []) : [];
    });
    return newPlanner;
  }, [planner]);

  /* weekly recurring sessions indexed by weekday index (0=Mon) for optional display */
  const weekdayBlocks = useMemo(() => {
    const m = {}
    DAYS.forEach((d, i) => { m[i] = (activePlanner[d] || []) })
    return m
  }, [activePlanner])

  const prevMonth = () => { if (calM === 0) { setCalM(11); setCalY(y => y - 1) } else setCalM(m => m - 1) }
  const nextMonth = () => { if (calM === 11) { setCalM(0); setCalY(y => y + 1) } else setCalM(m => m + 1) }

  /* ──────── all known subjects for filter ──────── */
  const allSubs = ['All', ...new Set([...PRESET_SUBJECTS, ...savedSubjects])]

  /* subject input is inlined directly — never define components inside render functions */

  return (
    <div className="pg-wrap">
      {/* ── Header ── */}
      <div className="pg-header">
        <div>
          <h1 className="pg-title">📅 Study <span className="gradient-text">Planner</span></h1>
          <p className="pg-sub">Weekly recurring timetable · Monthly one-time events</p>
        </div>
        <div className="pg-actions">
          {/* Tab toggle */}
          <div className="tabs-row">
            {[['weekly','🔁 Weekly'], ['monthly','📆 Monthly']].map(([v, label]) => (
              <button key={v} className={`tab-btn${tab === v ? ' active' : ''}`} onClick={() => setTab(v)}>
                {label}
              </button>
            ))}
          </div>
          {/* Add button */}
          <button className="btn-primary"
            onClick={() => tab === 'weekly'
              ? (setShowWForm(s => !s), setWError(''), !showWForm && setWForm(BLANK_WEEKLY))
              : (setShowMForm(s => !s), setMError(''), !showMForm && setMForm(BLANK_MONTHLY))
            }>
            {tab === 'weekly'
              ? (showWForm ? '✕ Cancel' : '+ Add Weekly Plan')
              : (showMForm ? '✕ Cancel' : '+ Add Monthly Plan')}
          </button>
        </div>
      </div>

      {/* ═══════════════════════════ WEEKLY TAB ═══════════════════════════ */}
      {tab === 'weekly' && (
        <>
          {/* Weekly Add Form */}
          {showWForm && (
            <div className="pg-card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div className="pg-card-header">
                <span className="pg-card-title">🔁 Add Weekly Recurring Session</span>
                <span style={{ fontSize: 11, color: 'var(--teal)', background: 'rgba(20,214,184,.12)', padding: '3px 10px', borderRadius: 20 }}>
                  Repeats every week on selected day
                </span>
              </div>
              {wError && <div style={{ fontSize: 12, color: 'var(--red)' }}>⚠ {wError}</div>}
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                {/* Day */}
                <div style={{ flex: 1, minWidth: 120 }}>
                  <label className="settings-label">Day of Week</label>
                  <select className="settings-input" value={wForm.day}
                    onChange={e => setWForm(f => ({ ...f, day: e.target.value }))}>
                    {DAYS.map(d => <option key={d} value={d}>{DAY_FULL[d]}</option>)}
                  </select>
                </div>
                {/* Start time */}
                <div style={{ flex: 1, minWidth: 110 }}>
                  <label className="settings-label">Start Time</label>
                  <select className="settings-input" value={wForm.time}
                    onChange={e => setWForm(f => ({ ...f, time: e.target.value }))}>
                    {SLOT_TIMES.map(t => <option key={t}>{t}</option>)}
                  </select>
                </div>
                {/* End time */}
                <div style={{ flex: 1, minWidth: 110 }}>
                  <label className="settings-label">End Time</label>
                  <select className="settings-input" value={wForm.endTime}
                    onChange={e => setWForm(f => ({ ...f, endTime: e.target.value }))}>
                    {SLOT_TIMES.map(t => <option key={t}>{t}</option>)}
                  </select>
                </div>
                {/* Topic */}
                <div style={{ flex: 2, minWidth: 160 }}>
                  <label className="settings-label">Topic (optional)</label>
                  <input className="settings-input" placeholder="e.g. Integration, Thermodynamics"
                    value={wForm.topic}
                    onChange={e => setWForm(f => ({ ...f, topic: e.target.value }))} />
                </div>
              </div>
              {/* Subject inline */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <label className="settings-label">Subject</label>
                <select className="settings-input" value={wForm.subject}
                  onChange={e => setWForm(f => ({ ...f, subject: e.target.value }))}>
                  <option value="" disabled>-- select --</option>
                  {[...new Set([...PRESET_SUBJECTS, ...savedSubjects])].map(s => <option key={s} value={s}>{s}</option>)}
                  <option value="custom">+ Custom Subject</option>
                </select>
                {wForm.subject === 'custom' && (
                  <input className="settings-input" placeholder="Type subject name"
                    value={wForm.customSubject || ''} onChange={e => setWForm(f => ({ ...f, customSubject: e.target.value }))} />
                )}
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <button className="btn-primary" style={{ padding: '8px 20px' }} onClick={handleAddWeekly}>
                  {waved ? '✓ Added!' : '+ Add to Weekly Timetable'}
                </button>
                <button className="btn-ghost" style={{ padding: '8px 16px' }}
                  onClick={() => { setShowWForm(false); setWError('') }}>Cancel</button>
              </div>
            </div>
          )}

          {/* Filter chips */}
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {['All', ...DAYS].map(d => (
              <button key={d}
                className={`chip ${filterSub === d ? 'chip-teal' : 'chip-gray'}`}
                style={{ cursor: 'pointer', border: 'none' }}
                onClick={() => setFilterSub(d)}>
                {d === 'All' ? 'All Days' : DAY_FULL[d]}
              </button>
            ))}
          </div>

          {/* Week grid */}
          <div className="pg-card" style={{ padding: 0, overflow: 'auto' }}>
            <div style={{ minWidth: 700 }}>
              {/* Day headers */}
              <div style={{ display: 'grid', gridTemplateColumns: '70px repeat(7, 1fr)', borderBottom: '1px solid var(--border)' }}>
                <div style={{ padding: '10px 8px', fontSize: 11, color: 'var(--text3)', fontWeight: 700 }}>TIME</div>
                {DAYS.map(d => (
                  <div key={d} style={{
                    padding: '10px 8px', fontSize: 12, fontWeight: 700, textAlign: 'center',
                    color: filterSub === d ? 'var(--teal)' : 'var(--text2)',
                    background: filterSub === d ? 'rgba(20,214,184,.06)' : 'transparent',
                  }}>{d}</div>
                ))}
              </div>
              {/* Time slots */}
              {SLOT_TIMES.map(t => (
                <div key={t} style={{ display: 'grid', gridTemplateColumns: '70px repeat(7, 1fr)', borderBottom: '1px solid rgba(255,255,255,.04)', minHeight: 48 }}>
                  <div style={{ padding: '6px 8px', fontSize: 11, color: 'var(--text3)', display: 'flex', alignItems: 'center' }}>{t}</div>
                  {DAYS.map(d => {
                    const block = (activePlanner[d] || []).find(b => b.time === t)
                    const show  = block && (filterSub === 'All' || filterSub === d)
                    return (
                      <div key={d + t} style={{ padding: 4, display: 'flex', alignItems: 'center' }}>
                        {show && (
                          <div style={{
                            width: '100%', borderRadius: 6, padding: '4px 8px',
                            fontSize: 11, fontWeight: 600, position: 'relative',
                            ...subjectBg(block.subject),
                          }}>
                            {block.subject}
                            {block.topic && block.topic !== block.subject && (
                              <div style={{ fontSize: 9, opacity: .7, marginTop: 1 }}>{block.topic}</div>
                            )}
                            <div style={{ fontSize: 9, marginTop: 2, opacity: .6, display: 'flex', alignItems: 'center', gap: 4 }}>
                              🔁 weekly
                            </div>
                            <button onClick={() => deletePlannerBlock(d, block.id)}
                              style={{ position: 'absolute', top: 2, right: 3, background: 'none', border: 'none', cursor: 'pointer', color: 'rgba(255,255,255,.5)', fontSize: 10, lineHeight: 1, padding: 0 }}
                              title="Remove">×</button>
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>
              ))}
            </div>
          </div>

          {/* Weekly sessions list */}
          <div className="pg-card">
            <div className="pg-card-header">
              <span className="pg-card-title">📋 All Weekly Sessions</span>
              <span style={{ fontSize: 12, color: 'var(--text3)' }}>
                {DAYS.reduce((acc, d) => acc + (planner[d] || []).length, 0)} sessions
              </span>
            </div>
            {DAYS.every(d => !(planner[d] || []).length) ? (
              <div className="empty-state">
                <span className="empty-icon">📅</span>
                <span className="empty-text">No weekly sessions yet — add your first above!</span>
              </div>
            ) : (
              <div className="list-items">
                {DAYS.flatMap(d =>
                  (planner[d] || []).map(b => (
                    <div key={b.id} className="list-item">
                      <div style={{ width: 36, height: 36, borderRadius: 8, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 16, ...subjectBg(b.subject) }}>
                        📚
                      </div>
                      <div style={{ flex: 1 }}>
                        <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text)', marginBottom: 2 }}>
                          {b.subject}{b.topic && b.topic !== b.subject ? ` — ${b.topic}` : ''}
                        </div>
                        <div style={{ fontSize: 11, color: 'var(--text3)' }}>{DAY_FULL[d]} · {b.time}</div>
                      </div>
                      <span style={{ fontSize: 10, padding: '3px 8px', borderRadius: 12, background: 'rgba(20,214,184,.15)', color: 'var(--teal)', fontWeight: 700 }}>
                        🔁 Weekly
                      </span>
                      <button onClick={() => deletePlannerBlock(d, b.id)}
                        style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text3)', fontSize: 14, padding: '4px' }}
                        title="Remove">🗑️</button>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        </>
      )}

      {/* ═══════════════════════════ MONTHLY TAB ═══════════════════════════ */}
      {tab === 'monthly' && (
        <>
          {/* Monthly Add Form */}
          {showMForm && (
            <div className="pg-card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div className="pg-card-header">
                <span className="pg-card-title">📆 Add Monthly One-Time Event</span>
                <span style={{ fontSize: 11, color: '#f7c948', background: 'rgba(247,201,72,.12)', padding: '3px 10px', borderRadius: 20 }}>
                  Appears only on the selected date
                </span>
              </div>
              {mError && <div style={{ fontSize: 12, color: 'var(--red)' }}>⚠ {mError}</div>}
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                {/* Exact date */}
                <div style={{ flex: 2, minWidth: 160 }}>
                  <label className="settings-label">Exact Date</label>
                  <input type="date" className="settings-input" value={mForm.date}
                    onChange={e => setMForm(f => ({ ...f, date: e.target.value }))} />
                </div>
                {/* Start time */}
                <div style={{ flex: 1, minWidth: 110 }}>
                  <label className="settings-label">Start Time</label>
                  <select className="settings-input" value={mForm.time}
                    onChange={e => setMForm(f => ({ ...f, time: e.target.value }))}>
                    {SLOT_TIMES.map(t => <option key={t}>{t}</option>)}
                  </select>
                </div>
                {/* End time */}
                <div style={{ flex: 1, minWidth: 110 }}>
                  <label className="settings-label">End Time</label>
                  <select className="settings-input" value={mForm.endTime}
                    onChange={e => setMForm(f => ({ ...f, endTime: e.target.value }))}>
                    {SLOT_TIMES.map(t => <option key={t}>{t}</option>)}
                  </select>
                </div>
                {/* Color */}
                <div style={{ flex: 1, minWidth: 100 }}>
                  <label className="settings-label">Color</label>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 4 }}>
                    {COLORS.map(c => (
                      <button key={c} onClick={() => setMForm(f => ({ ...f, color: c }))}
                        style={{ width: 22, height: 22, borderRadius: '50%', background: c, border: mForm.color === c ? '2px solid white' : '2px solid transparent', cursor: 'pointer' }} />
                    ))}
                  </div>
                </div>
              </div>
              {/* Subject inline */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <label className="settings-label">Subject / Title</label>
                <select className="settings-input" value={mForm.subject}
                  onChange={e => setMForm(f => ({ ...f, subject: e.target.value }))}>
                  <option value="" disabled>-- select --</option>
                  {[...new Set([...PRESET_SUBJECTS, ...savedSubjects])].map(s => <option key={s} value={s}>{s}</option>)}
                  <option value="custom">+ Custom Subject</option>
                </select>
                {mForm.subject === 'custom' && (
                  <input className="settings-input" placeholder="Type subject name"
                    value={mForm.customSubject || ''} onChange={e => setMForm(f => ({ ...f, customSubject: e.target.value }))} />
                )}
              </div>
              {/* Description */}
              <div>
                <label className="settings-label">Description (optional)</label>
                <input className="settings-input" placeholder="e.g. Exam preparation, assignment deadline..."
                  value={mForm.description}
                  onChange={e => setMForm(f => ({ ...f, description: e.target.value }))} />
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <button className="btn-primary" style={{ padding: '8px 20px' }} onClick={handleAddMonthly}>
                  {mSaved ? '✓ Added!' : '+ Add to Monthly Calendar'}
                </button>
                <button className="btn-ghost" style={{ padding: '8px 16px' }}
                  onClick={() => { setShowMForm(false); setMError('') }}>Cancel</button>
              </div>
            </div>
          )}

          {/* Monthly calendar header */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <button className="btn-ghost" style={{ padding: '5px 14px', fontSize: 13 }} onClick={prevMonth}>‹ Prev</button>
              <span style={{ fontFamily: 'Outfit,sans-serif', fontWeight: 800, fontSize: 16, color: 'var(--text)', minWidth: 180, textAlign: 'center' }}>{monthLabel}</span>
              <button className="btn-ghost" style={{ padding: '5px 14px', fontSize: 13 }} onClick={nextMonth}>Next ›</button>
            </div>
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, color: 'var(--text2)', cursor: 'pointer' }}>
              <input type="checkbox" checked={showWeeklyInMonth} onChange={e => setShowWeeklyInMonth(e.target.checked)}
                style={{ accentColor: 'var(--teal)' }} />
              Show weekly routine
            </label>
          </div>

          {/* Calendar grid */}
          <div className="pg-card" style={{ padding: 16 }}>
            {/* Weekday headers */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 4, marginBottom: 8 }}>
              {['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map(d => (
                <div key={d} style={{ textAlign: 'center', fontSize: 11, fontWeight: 700, color: 'var(--text3)', textTransform: 'uppercase', letterSpacing: '.5px', padding: '4px 0' }}>{d}</div>
              ))}
            </div>

            {/* Day cells */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 4 }}>
              {/* Empty cells before first day */}
              {Array.from({ length: fw }).map((_, i) => (
                <div key={`e${i}`} style={{ minHeight: 84, borderRadius: 8, background: 'rgba(255,255,255,.01)' }} />
              ))}

              {/* Actual days */}
              {Array.from({ length: dim }).map((_, idx) => {
                const dayNum   = idx + 1
                const dateStr  = `${calY}-${String(calM + 1).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`
                const isToday  = dateStr === today.toISOString().slice(0, 10)
                const weekday  = (fw + idx) % 7   // 0=Mon..6=Sun
                const dayName  = DAYS[weekday]

                /* monthly one-time plans for this exact date */
                const mPlans = mpByDate[dateStr] || []

                /* optional weekly recurring for this weekday */
                const wPlans = showWeeklyInMonth ? (planner[dayName] || []) : []

                const totalCount = mPlans.length + wPlans.length

                return (
                  <div key={dayNum} style={{
                    minHeight: 84, borderRadius: 10,
                    background: isToday ? 'rgba(20,214,184,.07)' : 'var(--surface)',
                    border: isToday ? '1.5px solid rgba(20,214,184,.4)' : '1px solid var(--border)',
                    padding: '6px 7px', display: 'flex', flexDirection: 'column', gap: 3,
                    position: 'relative', overflow: 'hidden',
                  }}>
                    {/* Day number */}
                    <span style={{ fontSize: 12, fontWeight: 700, color: isToday ? 'var(--teal)' : 'var(--text2)', lineHeight: 1 }}>{dayNum}</span>

                    {/* Monthly one-time entries */}
                    {mPlans.slice(0, 2).map((p, pi) => (
                      <div key={pi} style={{
                        fontSize: 9, padding: '2px 5px', borderRadius: 4,
                        background: (p.color || '#14d6b8') + '30',
                        color: p.color || '#14d6b8',
                        borderLeft: `2px solid ${p.color || '#14d6b8'}`,
                        whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
                        display: 'flex', alignItems: 'center', gap: 3,
                        cursor: 'pointer',
                      }}
                        onClick={() => deleteMonthlyPlan(p.id)}
                        title={`${p.finalSubject} · Click to delete`}>
                        <span>🟡</span>
                        {p.time} {p.finalSubject}
                      </div>
                    ))}

                    {/* Weekly recurring (optional) */}
                    {wPlans.slice(0, showWeeklyInMonth ? 1 : 0).map((p, pi) => (
                      <div key={`w${pi}`} style={{
                        fontSize: 9, padding: '2px 5px', borderRadius: 4,
                        background: 'rgba(20,214,184,.15)', color: 'var(--teal)',
                        whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
                        display: 'flex', alignItems: 'center', gap: 3,
                      }}>
                        <span>🔵</span>
                        {p.time} {p.subject}
                      </div>
                    ))}

                    {/* Overflow count */}
                    {totalCount > 2 && (
                      <div style={{ fontSize: 9, color: 'var(--text3)', paddingLeft: 2 }}>+{totalCount - 2} more</div>
                    )}
                  </div>
                )
              })}
            </div>

            {/* Legend */}
            <div style={{ display: 'flex', gap: 16, marginTop: 14, paddingTop: 12, borderTop: '1px solid var(--border)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11, color: 'var(--text2)' }}>
                <span style={{ width: 10, height: 10, background: '#f7c948', borderRadius: '50%', display: 'inline-block' }} />
                One-time event (click to delete)
              </div>
              {showWeeklyInMonth && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11, color: 'var(--text2)' }}>
                  <span style={{ width: 10, height: 10, background: 'var(--teal)', borderRadius: '50%', display: 'inline-block' }} />
                  Weekly recurring
                </div>
              )}
            </div>
          </div>

          {/* Monthly plans list */}
          <div className="pg-card">
            <div className="pg-card-header">
              <span className="pg-card-title">📌 All Monthly Plans</span>
              <span style={{ fontSize: 12, color: 'var(--text3)' }}>{monthlyPlans.length} entries</span>
            </div>
            {monthlyPlans.length === 0 ? (
              <div className="empty-state">
                <span className="empty-icon">📆</span>
                <span className="empty-text">No monthly plans yet — add your first one-time event above!</span>
              </div>
            ) : (
              <div className="list-items">
                {[...monthlyPlans]
                  .sort((a, b) => a.date.localeCompare(b.date))
                  .map(p => (
                    <div key={p.id} className="list-item">
                      <div style={{ width: 36, height: 36, borderRadius: 8, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 16, background: (p.color || '#14d6b8') + '25', color: p.color || '#14d6b8' }}>
                        📅
                      </div>
                      <div style={{ flex: 1 }}>
                        <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text)', marginBottom: 2 }}>
                          {p.finalSubject}
                          {p.description ? <span style={{ fontWeight: 400, color: 'var(--text3)', marginLeft: 6 }}>— {p.description}</span> : null}
                        </div>
                        <div style={{ fontSize: 11, color: 'var(--text3)' }}>
                          {p.date} · {p.time}
                        </div>
                      </div>
                      <span style={{ fontSize: 10, padding: '3px 8px', borderRadius: 12, background: 'rgba(247,201,72,.15)', color: '#f7c948', fontWeight: 700 }}>
                        🟡 One-time
                      </span>
                      <button onClick={() => deleteMonthlyPlan(p.id)}
                        style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text3)', fontSize: 14, padding: '4px' }}
                        title="Delete">🗑️</button>
                    </div>
                  ))}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  )
}
