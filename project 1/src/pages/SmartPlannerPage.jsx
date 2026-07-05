import '../pages/Pages.css'
import { useAppContext } from '../context/AppContext'

const SUBJECT_ICONS  = { Mathematics: '📘', Physics: '⚛️', Chemistry: '🧪', English: '📝', Biology: '🧬' }
const SUB_TAG        = { Mathematics: 'block-math', Physics: 'block-phy', Chemistry: 'block-chem', English: 'block-eng' }
const TIMES_POOL     = ['08:00', '10:00', '11:30', '14:00', '16:00']

// Derive time suggestion from index
const pickTime = (i) => TIMES_POOL[i % TIMES_POOL.length] + '–' + TIMES_POOL[(i + 1) % TIMES_POOL.length]

export default function SmartPlannerPage() {
  const { state, addScheduleItem, addPlannerBlock, computeDays } = useAppContext()

  const exams         = (state.exams        || []).map(e => ({ ...e, days: computeDays(e.date) }))
  const tasks         = state.tasks         || []
  const focusSessions = state.focusSessions || []
  const subjects      = state.subjects      || []

  // Generate AI suggestions from real state
  const suggestions = []

  // 1. Exams due within 7 days → priority sessions
  exams
    .filter(e => e.days <= 7)
    .slice(0, 3)
    .forEach((e, i) => {
      suggestions.push({
        id:      `exam-${e.id}`,
        icon:    e.icon,
        sub:     e.subject,
        topic:   e.topics?.[0] || e.subject + ' Revision',
        time:    pickTime(i),
        reason:  `Exam in ${e.days} day${e.days !== 1 ? 's' : ''}`,
        urgent:  e.days <= 3,
        action:  'Add Session',
        addData: { subject: e.subject, topic: e.topics?.[0] || 'Revision', icon: e.icon, day: 'Mon' },
      })
    })

  // 2. High-priority tasks due today or overdue
  const today = new Date().toISOString().slice(0, 10)
  tasks
    .filter(t => !t.done && (t.due <= today || t.priority === 'high'))
    .slice(0, 2)
    .forEach((t, i) => {
      const icon = SUBJECT_ICONS[t.subject] || '📋'
      suggestions.push({
        id:      `task-${t.id}`,
        icon,
        sub:     t.subject || 'General',
        topic:   t.title,
        time:    pickTime(suggestions.length + i),
        reason:  t.due <= today ? 'Overdue — complete ASAP' : 'High priority assignment',
        urgent:  t.due <= today,
        action:  'Open Tasks',
        addData: { subject: t.subject, topic: t.title, icon, day: 'Mon' },
      })
    })

  // 3. Subject with fewest focus sessions
  if (subjects.length > 0 && focusSessions.length > 0) {
    const sessBySubject = subjects.map(sub => ({
      sub,
      count: focusSessions.filter(s => s.subject === sub.name).length,
    })).sort((a, b) => a.count - b.count)
    const weakest = sessBySubject[0]?.sub
    if (weakest && !suggestions.find(s => s.sub === weakest.name)) {
      suggestions.push({
        id:      `weak-${weakest.id}`,
        icon:    weakest.tag,
        sub:     weakest.name,
        topic:   'Catch-up Session',
        time:    pickTime(suggestions.length),
        reason:  `Fewest sessions among your subjects`,
        urgent:  false,
        action:  'Schedule Session',
        addData: { subject: weakest.name, topic: 'Catch-up', icon: weakest.tag, day: 'Mon' },
      })
    }
  }

  // Fallback if state is empty
  if (suggestions.length === 0) {
    suggestions.push(
      { id: 'tip1', icon: '📅', sub: 'Start here', topic: 'Add exams and tasks to get AI-generated suggestions', time: '', reason: 'No data yet', urgent: false, action: null, addData: null },
    )
  }

  // Workload balance: compute % from focusSessions
  const totalMins = focusSessions.reduce((a, s) => a + (s.mins || 0), 0) || 1
  const workload  = subjects.map(sub => {
    const mins = focusSessions.filter(s => s.subject === sub.name).reduce((a, s) => a + (s.mins || 0), 0)
    return { sub: sub.name, icon: sub.tag, w: Math.round((mins / totalMins) * 100), color: sub.color, cls: SUB_TAG[sub.name] || 'block-eng' }
  }).sort((a, b) => b.w - a.w)

  const aiTips = [
    { icon: '⏰', text: 'Schedule hard subjects in the morning when focus is highest.' },
    { icon: '📉', text: workload.length > 0 && workload[workload.length - 1].w < 15 ? `Spend more time on ${workload[workload.length - 1].sub} — it's falling behind.` : 'Balanced workload — keep it consistent.' },
    { icon: '🔄', text: focusSessions.length > 0 ? `Last session: ${focusSessions[0].subject} (${focusSessions[0].mins}m). Schedule a follow-up for retention.` : 'Log your first focus session to unlock personalised tips.' },
  ]

  const handleAddSession = (item) => {
    if (!item.addData) return
    const { subject, topic, icon, day } = item.addData
    addPlannerBlock(day, { time: TIMES_POOL[0], subject, topic })
    addScheduleItem({ time: TIMES_POOL[0], subject, topic, tag: icon || '📚', status: 'upcoming', day })
  }

  return (
    <div className="pg-wrap">
      <div className="pg-header">
        <div>
          <h1 className="pg-title">🗓️ Smart <span className="gradient-text">Planner</span></h1>
          <p className="pg-sub">AI-assisted scheduling that adapts to your goals and exam deadlines.</p>
        </div>
        <div className="pg-actions">
          <span className="chip chip-gray">{suggestions.filter(s => s.urgent).length} urgent</span>
          <button className="btn-ghost">↻ Regenerate</button>
        </div>
      </div>

      {/* AI bar */}
      <div className="pg-card glow-card" style={{ background: 'rgba(20,214,184,.04)', borderColor: 'rgba(20,214,184,.2)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
          <span style={{ fontSize: 28 }}>🤖</span>
          <div style={{ flex: 1 }}>
            <div style={{ fontFamily: 'Outfit,sans-serif', fontWeight: 700, fontSize: 14, color: 'var(--text)', marginBottom: 4 }}>Today's AI-Generated Plan</div>
            <div style={{ fontSize: 13, color: 'var(--text2)' }}>
              Based on {exams.filter(e => e.days <= 7).length} upcoming exams, {tasks.filter(t => !t.done).length} pending tasks, and your study history.
            </div>
          </div>
          <span className="chip chip-purple">AI Powered</span>
        </div>
      </div>

      <div className="pg-grid-2">
        {/* Suggested sessions */}
        <div className="pg-card">
          <div className="pg-card-header">
            <span className="pg-card-title">📋 Recommended Sessions</span>
            <span className="chip chip-teal">{suggestions.length} sessions</span>
          </div>
          <div className="list-items">
            {suggestions.map(s => (
              <div key={s.id} className="list-item" style={{ borderColor: s.urgent ? 'rgba(255,91,91,.15)' : 'var(--border)' }}>
                <span style={{ fontSize: 20 }}>{s.icon}</span>
                <div style={{ flex: 1 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                    <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--text)' }}>{s.sub}</span>
                    {s.urgent && <span className="chip chip-red" style={{ fontSize: 9 }}>Priority</span>}
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--text3)' }}>
                    {s.topic}{s.time ? ` · ${s.time}` : ''}
                  </div>
                  <div style={{ fontSize: 11, color: 'var(--teal)', marginTop: 4 }}>💡 {s.reason}</div>
                </div>
                {s.addData && (
                  <button className="btn-ghost" style={{ padding: '5px 10px', fontSize: 11 }}
                    onClick={() => handleAddSession(s)}>
                    Add →
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {/* Workload balance */}
          <div className="pg-card">
            <div className="pg-card-header"><span className="pg-card-title">⚖️ Workload Balance</span></div>
            {workload.length === 0 || totalMins <= 1 ? (
              <div style={{ fontSize: 12, color: 'var(--text3)', textAlign: 'center', padding: '10px 0' }}>
                Log focus sessions to see workload balance.
              </div>
            ) : workload.map(s => (
              <div key={s.sub} style={{ marginBottom: 10 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: 'var(--text2)', marginBottom: 4 }}>
                  <span>{s.icon} {s.sub}</span>
                  <span style={{ color: s.color }}>{s.w}%</span>
                </div>
                <div className="prog-track">
                  <div className="prog-fill" style={{ width: `${s.w}%`, background: s.color }} />
                </div>
              </div>
            ))}
          </div>

          {/* AI tips */}
          <div className="pg-card">
            <div className="pg-card-header"><span className="pg-card-title">🧠 AI Insights</span></div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {aiTips.map((t, i) => (
                <div key={i} style={{ display: 'flex', gap: 10, padding: '10px 12px', background: 'var(--surface)', borderRadius: 8, fontSize: 12, color: 'var(--text2)', lineHeight: 1.5 }}>
                  <span style={{ fontSize: 16, flexShrink: 0 }}>{t.icon}</span>{t.text}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
