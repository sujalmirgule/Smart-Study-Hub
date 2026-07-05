import '../pages/Pages.css'

const features = [
  { id:'smart-planner',   icon:'🗓️', title:'Smart Planner',       desc:'AI-powered scheduling that adapts to your exam dates and study capacity.', color:'rgba(20,214,184,.08)', badge:'AI' },
  { id:'assign-mgr',      icon:'✅', title:'Assignment Manager',   desc:'Track all assignments by subject, due date, and priority in one view.', color:'rgba(88,130,255,.07)', badge:'New' },
  { id:'focus-timer',     icon:'⏱️', title:'Focus Timer',          desc:'Pomodoro and deep work sessions with session history and goal tracking.', color:'rgba(57,255,154,.07)', badge:'' },
  { id:'analytics',       icon:'📊', title:'Analytics',            desc:'Detailed study trends, productivity scores, and performance heatmaps.', color:'rgba(240,200,74,.07)', badge:'Pro' },
  { id:'ai-suggestions',  icon:'🧠', title:'AI Suggestions',       desc:'Personalized study recommendations powered by your performance data.', color:'rgba(160,100,255,.07)', badge:'AI' },
]

const highlights = [
  { icon:'⚡', title:'Adaptive Scheduling', desc:'Your planner automatically adjusts based on exam proximity and recent study load.' },
  { icon:'🔔', title:'Smart Reminders',      desc:'Get context-aware reminders: "You haven\'t studied Chemistry in 3 days."' },
  { icon:'🔍', title:'Weakness Detection',   desc:'AI identifies subjects where you consistently underperform or rush through.' },
  { icon:'🏆', title:'Achievement System',   desc:'Unlock badges for streaks, completed assignments, and exam readiness milestones.' },
]

export default function FeaturesPage({ onSelect }) {
  return (
    <div className="pg-wrap">
      <div className="pg-header">
        <div>
          <h1 className="pg-title">⚡ Feature <span className="gradient-text">Hub</span></h1>
          <p className="pg-sub">Smart tools designed to make your study life easier and more effective.</p>
        </div>
        <span className="chip chip-teal">5 Smart Features</span>
      </div>

      {/* Feature cards */}
      <div className="pg-grid-3">
        {features.map(f => (
          <button key={f.id} className="feat-hub-card" style={{ background: f.color }} onClick={() => onSelect(f.id)}>
            <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start', marginBottom:12 }}>
              <span className="feat-hub-icon" style={{ margin:0 }}>{f.icon}</span>
              {f.badge && <span className={`chip ${f.badge==='AI'?'chip-purple':f.badge==='New'?'chip-green':'chip-gold'}`}>{f.badge}</span>}
            </div>
            <div className="feat-hub-title">{f.title}</div>
            <div className="feat-hub-desc">{f.desc}</div>
            <div style={{ marginTop:14, fontSize:12, color:'var(--teal)', fontWeight:600 }}>Open → </div>
          </button>
        ))}
      </div>

      {/* Platform highlights */}
      <div className="pg-card glow-card">
        <div className="pg-card-header"><span className="pg-card-title">🚀 What Makes Smart Study Hub Different</span></div>
        <div className="pg-grid-2">
          {highlights.map(h => (
            <div key={h.title} className="ai-card">
              <span className="ai-card-icon">{h.icon}</span>
              <div>
                <div className="ai-card-title">{h.title}</div>
                <div className="ai-card-desc">{h.desc}</div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Stats */}
      <div className="pg-grid-4">
        {[
          { l:'Students Using',  v:'12,000+', icon:'👥' },
          { l:'Tasks Tracked',   v:'487K',    icon:'✅' },
          { l:'Study Hours',     v:'2.1M',    icon:'⏱️' },
          { l:'Avg Rating',      v:'4.9 ★',  icon:'⭐' },
        ].map(s => (
          <div key={s.l} className="mini-stat">
            <div className="mini-stat-val">{s.icon} {s.v}</div>
            <div className="mini-stat-lbl">{s.l}</div>
          </div>
        ))}
      </div>
    </div>
  )
}
