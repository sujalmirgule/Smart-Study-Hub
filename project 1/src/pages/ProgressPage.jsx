import { useState } from 'react'
import '../pages/Pages.css'
import { useAppContext, computeStreak } from '../context/AppContext'

const DAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

function getWeekDates() {
  const today = new Date()
  const day   = today.getDay() // 0 = Sun
  // Build last 7 days ending today
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(today)
    d.setDate(today.getDate() - 6 + i)
    return d.toISOString().slice(0, 10)
  })
}

export default function ProgressPage() {
  const { state } = useAppContext()

  const focusSessions = state.focusSessions || []
  const tasks         = state.tasks         || []
  const exams         = state.exams         || []
  const subjects      = state.subjects      || []

  const currentStreak = computeStreak(focusSessions)

  const weekDates  = getWeekDates()
  const todayStr   = new Date().toISOString().slice(0, 10)

  // Weekly hours per day
  const weekData = weekDates.map((date, i) => {
    const mins = focusSessions.filter(s => s.date === date).reduce((a, s) => a + (s.mins || 0), 0)
    return { d: DAY_LABELS[i] || DAY_LABELS[i % 7], h: parseFloat((mins / 60).toFixed(1)) }
  })
  const maxH     = Math.max(...weekData.map(w => w.h), 1)
  const totalMins = focusSessions.reduce((a, s) => a + (s.mins || 0), 0)
  const totalHrs  = parseFloat((totalMins / 60).toFixed(1))
  const dailyAvg  = focusSessions.length > 0 ? parseFloat((totalMins / 60 / Math.max(1, weekDates.filter(d => focusSessions.some(s => s.date === d)).length)).toFixed(1)) : 0
  const doneCount = tasks.filter(t => t.done).length
  const compRate  = tasks.length > 0 ? Math.round((doneCount / tasks.length) * 100) : 0

  // Subject session counts → progress percentage
  const subjectStats = subjects.map(sub => {
    const subSessions = focusSessions.filter(s => s.subject === sub.name)
    const subMins     = subSessions.reduce((a, s) => a + (s.mins || 0), 0)
    const totalSubMins = Math.max(totalMins, 1)
    const pct         = Math.round((subMins / totalSubMins) * 100)
    const hrs         = `${Math.floor(subMins / 60)}h`
    return { name: sub.name, icon: sub.tag, color: sub.color, pct, hrs, sessions: subSessions.length, trend: '+0%' }
  })

  const bestSub  = subjectStats.length > 0 ? [...subjectStats].sort((a, b) => b.pct - a.pct)[0]   : null
  const worstSub = subjectStats.length > 0 ? [...subjectStats].sort((a, b) => a.pct - b.pct)[0]   : null

  // Insights
  const urgentExam = exams.find(e => (e.days ?? 99) <= 7)
  const insights   = [
    bestSub && bestSub.pct > 0 && { icon: '⭐', text: `Your strongest subject is ${bestSub.name} with ${bestSub.pct}% of study time!`, type: 'teal' },
    worstSub && worstSub !== bestSub && worstSub.pct < 15 && { icon: '⚠️', text: `${worstSub.name} needs attention — less than 15% of your sessions.`, type: 'gold' },
    { icon: '🔥', text: `You're on a ${currentStreak}-day streak! Keep the momentum going.`, type: 'green' },
    urgentExam && { icon: '📅', text: `${urgentExam.subject} exam in ${urgentExam.days} days! Focus on revision.`, type: 'gold' },
  ].filter(Boolean)

  return (
    <div className="pg-wrap">
      <div className="pg-header">
        <div>
          <h1 className="pg-title">📊 Progress & <span className="gradient-text">Analytics</span></h1>
          <p className="pg-sub">Track your study habits, streaks, and subject performance.</p>
        </div>
      </div>

      {/* KPI row */}
      <div className="pg-grid-4">
        {[
          { l: 'Total Hours',     v: `${totalHrs}h`,  icon: '⏱️', c: 'c-teal'  },
          { l: 'Daily Average',   v: `${dailyAvg}h`,  icon: '📈', c: 'c-green' },
          { l: 'Study Streak',    v: `${currentStreak}d`, icon: '🔥', c: 'c-gold'  },
          { l: 'Completion Rate', v: `${compRate}%`,  icon: '✅', c: 'c-teal'  },
        ].map(s => (
          <div key={s.l} className="pg-card" style={{ textAlign: 'center' }}>
            <div style={{ fontSize: 28, marginBottom: 8 }}>{s.icon}</div>
            <div style={{ fontFamily: 'Outfit,sans-serif', fontWeight: 900, fontSize: 26, color: 'var(--text)', marginBottom: 4 }}>{s.v}</div>
            <div style={{ fontSize: 12, color: 'var(--text3)' }}>{s.l}</div>
          </div>
        ))}
      </div>

      <div className="pg-grid-2">
        {/* Bar chart */}
        <div className="pg-card">
          <div className="pg-card-header">
            <span className="pg-card-title">📅 Weekly Study Hours</span>
            <span className="chip chip-teal">This Week</span>
          </div>
          {totalMins === 0 ? (
            <div className="empty-state" style={{ padding: '30px 0' }}>
              <span className="empty-icon">📊</span>
              <span className="empty-text">No focus sessions logged yet. Start a session to see analytics!</span>
            </div>
          ) : (
            <>
              <div style={{ display: 'flex', alignItems: 'flex-end', gap: 10, height: 120, paddingBottom: 24, position: 'relative' }}>
                {weekData.map((w, i) => (
                  <div key={i} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'flex-end', height: '100%', gap: 6 }}>
                    {w.h > 0 && <span style={{ fontSize: 10, color: 'var(--text3)', marginBottom: 2 }}>{w.h}h</span>}
                    <div style={{ width: '100%', borderRadius: '4px 4px 0 0', height: `${(w.h / maxH) * 80}px`, background: i === 6 ? 'linear-gradient(180deg,#14d6b8,#39ff9a)' : 'rgba(20,214,184,0.22)', transition: 'height 1s ease', minHeight: w.h > 0 ? 4 : 0 }} />
                    <span style={{ fontSize: 10, color: 'var(--text3)' }}>{w.d}</span>
                  </div>
                ))}
              </div>
              <div style={{ borderTop: '1px solid var(--border)', paddingTop: 12, display: 'flex', justifyContent: 'space-between', fontSize: 12, color: 'var(--text3)' }}>
                <span>Total this week: <strong style={{ color: 'var(--teal)' }}>{weekData.reduce((a, w) => a + w.h, 0).toFixed(1)}h</strong></span>
              </div>
            </>
          )}
        </div>

        {/* Subject bars */}
        <div className="pg-card">
          <div className="pg-card-header">
            <span className="pg-card-title">📚 Subject Progress</span>
            <button className="pg-card-action">Details →</button>
          </div>
          {subjectStats.length === 0 || totalMins === 0 ? (
            <div className="empty-state" style={{ padding: '20px 0' }}>
              <span className="empty-icon">📚</span>
              <span className="empty-text">Log focus sessions to see subject breakdown.</span>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {subjectStats.map(s => (
                <div key={s.name}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
                    <span style={{ fontSize: 13, color: 'var(--text)', display: 'flex', alignItems: 'center', gap: 6 }}>{s.icon} {s.name}</span>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span style={{ fontSize: 11, color: 'var(--text3)' }}>{s.hrs} · {s.sessions} sessions</span>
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

      {/* Insights */}
      {insights.length > 0 && (
        <div className="pg-card">
          <div className="pg-card-header"><span className="pg-card-title">⚡ Smart Insights</span></div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {insights.map((ins, i) => (
              <div key={i} className="ai-card"
                style={{ borderColor: ins.type === 'teal' ? 'rgba(20,214,184,.2)' : ins.type === 'gold' ? 'rgba(240,200,74,.2)' : 'rgba(57,255,154,.15)' }}>
                <span className="ai-card-icon">{ins.icon}</span>
                <span style={{ fontSize: 13, color: 'var(--text2)', lineHeight: 1.5 }}>{ins.text}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Best/Worst */}
      {bestSub && worstSub && (
        <div className="pg-grid-2">
          <div className="pg-card" style={{ borderColor: 'rgba(57,255,154,.15)' }}>
            <div className="pg-card-header"><span className="pg-card-title">🏆 Strongest Subject</span><span className="chip chip-green">Top Performer</span></div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
              <span style={{ fontSize: 40 }}>{bestSub.icon}</span>
              <div>
                <div style={{ fontFamily: 'Outfit,sans-serif', fontWeight: 800, fontSize: 20, color: 'var(--text)' }}>{bestSub.name}</div>
                <div style={{ fontSize: 12, color: 'var(--text3)', marginTop: 2 }}>{bestSub.pct}% of sessions · {bestSub.hrs} studied</div>
                <div style={{ marginTop: 8 }} className="prog-track"><div className="prog-fill prog-green" style={{ width: `${bestSub.pct}%` }} /></div>
              </div>
            </div>
          </div>
          <div className="pg-card" style={{ borderColor: 'rgba(255,91,91,.12)' }}>
            <div className="pg-card-header"><span className="pg-card-title">⚠️ Needs Attention</span><span className="chip chip-red">Low Score</span></div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
              <span style={{ fontSize: 40 }}>{worstSub.icon}</span>
              <div>
                <div style={{ fontFamily: 'Outfit,sans-serif', fontWeight: 800, fontSize: 20, color: 'var(--text)' }}>{worstSub.name}</div>
                <div style={{ fontSize: 12, color: 'var(--text3)', marginTop: 2 }}>{worstSub.pct}% of sessions · {worstSub.hrs} studied</div>
                <div style={{ marginTop: 8 }} className="prog-track"><div className="prog-fill prog-red" style={{ width: `${worstSub.pct}%` }} /></div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
