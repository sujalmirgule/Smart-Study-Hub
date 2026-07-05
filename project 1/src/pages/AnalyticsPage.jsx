import { useState } from 'react'
import '../pages/Pages.css'
import { useAppContext } from '../context/AppContext'

const DAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

function getWeekDates() {
  const today = new Date()
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(today)
    d.setDate(today.getDate() - 6 + i)
    return d.toISOString().slice(0, 10)
  })
}

export default function AnalyticsPage() {
  const { state } = useAppContext()
  const [period, setPeriod] = useState('week')
  const [view,   setView]   = useState('hours')

  const focusSessions = state.focusSessions || []
  const tasks         = state.tasks         || []
  const subjects      = state.subjects      || []

  const weekDates  = getWeekDates()
  const totalMins  = focusSessions.reduce((a, s) => a + (s.mins || 0), 0)
  const totalHrs   = parseFloat((totalMins / 60).toFixed(1))

  // Weekly data
  const weekData = weekDates.map((date, i) => {
    const dayMins  = focusSessions.filter(s => s.date === date).reduce((a, s) => a + (s.mins || 0), 0)
    const dayTasks = tasks.filter(t => t.done && t.due === date).length
    return { d: DAY_LABELS[i], h: parseFloat((dayMins / 60).toFixed(1)), tasks: dayTasks }
  })
  const maxH     = Math.max(...weekData.map(w => view === 'hours' ? w.h : w.tasks), 1)

  // Month placeholder (30-day spread from sessions)
  const monthData = Array.from({ length: 30 }, (_, i) => {
    const d = new Date(); d.setDate(d.getDate() - 29 + i)
    const date = d.toISOString().slice(0, 10)
    const mins = focusSessions.filter(s => s.date === date).reduce((a, s) => a + (s.mins || 0), 0)
    return parseFloat((mins / 60).toFixed(1))
  })
  const maxMonth = Math.max(...monthData, 1)

  // Subject breakdown
  const subjectStats = subjects.map(sub => {
    const subSessions = focusSessions.filter(s => s.subject === sub.name)
    const subMins     = subSessions.reduce((a, s) => a + (s.mins || 0), 0)
    const pct         = totalMins > 0 ? Math.round((subMins / totalMins) * 100) : 0
    const h           = `${Math.floor(subMins / 60)}h${subMins % 60 > 0 ? ` ${subMins % 60}m` : ''}`
    return { name: sub.name, icon: sub.tag, color: sub.color, pct, h, sessions: subSessions.length }
  }).sort((a, b) => b.pct - a.pct)

  // KPIs
  const studiedDays   = new Set(focusSessions.map(s => s.date)).size
  const avgDaily      = studiedDays > 0 ? parseFloat((totalHrs / studiedDays).toFixed(1)) : 0
  const doneRate      = tasks.length > 0 ? Math.round((tasks.filter(t => t.done).length / tasks.length) * 100) : 0
  const totalSessions = focusSessions.length

  return (
    <div className="pg-wrap">
      <div className="pg-header">
        <div>
          <h1 className="pg-title">📊 Study <span className="gradient-text">Analytics</span></h1>
          <p className="pg-sub">Deep insights into your productivity, trends, and performance.</p>
        </div>
        <div className="pg-actions">
          <div className="tabs-row">
            {['week', 'month'].map(p => (
              <button key={p} className={`tab-btn${period === p ? ' active' : ''}`} onClick={() => setPeriod(p)}>
                {p.charAt(0).toUpperCase() + p.slice(1)}
              </button>
            ))}
          </div>
          <button className="btn-ghost">↓ Export</button>
        </div>
      </div>

      {/* KPIs */}
      <div className="pg-grid-4">
        {[
          { l: 'Study Hours',     v: `${totalHrs}h`,     delta: null, up: true,  icon: '⏱️' },
          { l: 'Website Time',    v: `${parseFloat(((state.gamification?.stats?.websiteUsageMins || 0) / 60).toFixed(1))}h`, delta: null, up: true, icon: '🌐' },
          { l: 'Sessions Done',   v: `${totalSessions}`, delta: null, up: true,  icon: '✅' },
          { l: 'Tasks Completed', v: `${doneRate}%`,     delta: null, up: doneRate >= 70, icon: '📋' },
        ].map(s => (
          <div key={s.l} className="pg-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 10 }}>
              <span style={{ fontSize: 22 }}>{s.icon}</span>
            </div>
            <div style={{ fontFamily: 'Outfit,sans-serif', fontSize: 26, fontWeight: 900, color: 'var(--text)', marginBottom: 3 }}>{s.v}</div>
            <div style={{ fontSize: 12, color: 'var(--text3)' }}>{s.l}</div>
          </div>
        ))}
      </div>

      {/* Charts */}
      <div className="pg-grid-2">
        {/* Study hours bar chart */}
        <div className="pg-card">
          <div className="pg-card-header">
            <span className="pg-card-title">📅 {period === 'week' ? 'Weekly' : 'Monthly'} Study Hours</span>
            <div className="tabs-row" style={{ padding: 2 }}>
              {['hours', 'tasks'].map(v => (
                <button key={v} className={`tab-btn${view === v ? ' active' : ''}`} style={{ padding: '4px 10px', fontSize: 11 }} onClick={() => setView(v)}>{v}</button>
              ))}
            </div>
          </div>

          {totalMins === 0 && period === 'week' ? (
            <div className="empty-state" style={{ padding: '30px 0' }}>
              <span className="empty-icon">📊</span>
              <span className="empty-text">No focus sessions yet. Start studying to see charts!</span>
            </div>
          ) : period === 'week' ? (
            <>
              <div style={{ display: 'flex', alignItems: 'flex-end', gap: 10, height: 110, paddingBottom: 20 }}>
                {weekData.map((w, i) => {
                  const val = view === 'hours' ? w.h : w.tasks
                  return (
                    <div key={i} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'flex-end', height: '100%', gap: 4 }}>
                      {val > 0 && <span style={{ fontSize: 9, color: 'var(--text3)' }}>{view === 'hours' ? `${val}h` : val}</span>}
                      <div style={{ width: '100%', borderRadius: '4px 4px 0 0', height: `${(val / maxH) * 80}px`, background: i === 3 ? 'linear-gradient(180deg,#14d6b8,#39ff9a)' : 'rgba(20,214,184,.22)', transition: 'height 1s', minHeight: val > 0 ? 4 : 0 }} />
                      <span style={{ fontSize: 10, color: 'var(--text3)' }}>{w.d}</span>
                    </div>
                  )
                })}
              </div>
              <div style={{ borderTop: '1px solid var(--border)', paddingTop: 12, display: 'flex', justifyContent: 'space-between', fontSize: 11, color: 'var(--text3)' }}>
                <span>Total: <strong style={{ color: 'var(--teal)' }}>{weekData.reduce((a, w) => a + w.h, 0).toFixed(1)}h this week</strong></span>
              </div>
            </>
          ) : (
            <>
              <div style={{ display: 'flex', alignItems: 'flex-end', gap: 3, height: 110, paddingBottom: 20 }}>
                {monthData.map((v, i) => (
                  <div key={i} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'flex-end', height: '100%' }}>
                    <div style={{ width: '100%', borderRadius: '2px 2px 0 0', height: `${(v / maxMonth) * 80}px`, background: `rgba(20,214,184,${0.15 + (v / maxMonth) * 0.5})`, minHeight: v > 0 ? 2 : 0 }} />
                  </div>
                ))}
              </div>
              <div style={{ borderTop: '1px solid var(--border)', paddingTop: 12, fontSize: 11, color: 'var(--text3)' }}>
                <span>Total: <strong style={{ color: 'var(--teal)' }}>{monthData.reduce((a, v) => a + v, 0).toFixed(1)}h this month</strong></span>
              </div>
            </>
          )}
        </div>

        {/* Subject breakdown */}
        <div className="pg-card">
          <div className="pg-card-header"><span className="pg-card-title">📚 Subject Breakdown</span></div>
          {subjectStats.length === 0 || totalMins === 0 ? (
            <div className="empty-state" style={{ padding: '20px 0' }}>
              <span className="empty-icon">📚</span>
              <span className="empty-text">Log focus sessions to see subject breakdown.</span>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {subjectStats.map(s => (
                <div key={s.name}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                    <span style={{ fontSize: 13, color: 'var(--text)', display: 'flex', alignItems: 'center', gap: 6 }}>{s.icon} {s.name}</span>
                    <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                      <span style={{ fontSize: 11, color: 'var(--text3)' }}>{s.h} · {s.sessions} sessions</span>
                      <span style={{ fontSize: 12, fontWeight: 700, color: s.color }}>{s.pct}%</span>
                    </div>
                  </div>
                  <div className="prog-track"><div className="prog-fill" style={{ width: `${s.pct}%`, background: s.color }} /></div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Activity heatmap */}
      <div className="pg-card">
        <div className="pg-card-header">
          <span className="pg-card-title">🔥 Activity Heatmap</span>
          <span className="chip chip-teal">Last 30 days</span>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(30, 1fr)', gap: 4 }}>
          {monthData.map((v, i) => (
            <div key={i} title={`Day ${i + 1}: ${v}h`}
              style={{ height: 20, borderRadius: 3, background: `rgba(20,214,184,${v > 0 ? 0.08 + (v / maxMonth) * 0.7 : 0.05})`, cursor: 'pointer', transition: 'all .15s' }} />
          ))}
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: 'var(--text3)', marginTop: 8 }}>
          <span>Less</span>
          <div style={{ display: 'flex', gap: 3 }}>
            {[0.1, 0.25, 0.45, 0.65, 0.85].map(o => (
              <div key={o} style={{ width: 12, height: 12, borderRadius: 2, background: `rgba(20,214,184,${o})` }} />
            ))}
          </div>
          <span>More</span>
        </div>
      </div>
    </div>
  )
}
