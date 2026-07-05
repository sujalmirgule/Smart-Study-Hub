import { useState, useEffect } from 'react'
import './Pages.css'
import { useAppContext } from '../context/AppContext'

const LEVELS = ['High School', 'Competitive Exam', 'College', 'Post-Graduate', 'Professional']
const GOALS  = ['Crack JEE 2025', 'Board Exams A+', 'NEET Preparation', 'UPSC Prep', 'College Finals', 'Skill Building', 'Custom']

export default function SettingsPage() {
  const { state, updateUser, updateSettings } = useAppContext()

  const [profile, setProfile] = useState({ ...state.user })
  const [prefs,   setPrefs]   = useState({ ...state.settings })
  const [saved,   setSaved]   = useState(false)
  const [tab,     setTab]     = useState('profile')

  // Sync from context on open
  useEffect(() => { setProfile({ ...state.user }) },    [state.user])
  useEffect(() => { setPrefs({ ...state.settings }) },  [state.settings])

  const derivedInitials = (name) => {
    const parts = (name || '').trim().split(' ')
    return parts.map(p => p[0]).join('').toUpperCase().slice(0, 2) || 'U'
  }

  const handleSave = () => {
    updateUser({ ...profile, avatar: derivedInitials(profile.name) })
    updateSettings(prefs)
    setSaved(true)
    setTimeout(() => setSaved(false), 2000)
  }

  const Toggle = ({ k }) => (
    <div
      onClick={() => setPrefs(p => ({ ...p, [k]: !p[k] }))}
      style={{ width: 44, height: 24, borderRadius: 12, background: prefs[k] ? 'var(--teal)' : 'var(--border)', cursor: 'pointer', position: 'relative', transition: 'background .2s', flexShrink: 0 }}>
      <div style={{ position: 'absolute', top: 4, left: prefs[k] ? 24 : 4, width: 16, height: 16, borderRadius: '50%', background: '#fff', transition: 'left .2s' }} />
    </div>
  )

  return (
    <div className="pg-wrap">
      <div className="pg-header">
        <div>
          <h1 className="pg-title">⚙️ <span className="gradient-text">Settings</span></h1>
          <p className="pg-sub">Manage your profile, study goals, and app preferences.</p>
        </div>
        <button
          className="btn-primary"
          onClick={handleSave}
          style={{ background: saved ? 'rgba(57,255,154,.15)' : undefined, color: saved ? 'var(--green)' : undefined, border: saved ? '1px solid rgba(57,255,154,.3)' : undefined }}>
          {saved ? '✓ Saved!' : '💾 Save Changes'}
        </button>
      </div>

      {/* Tabs */}
      <div className="tabs-row" style={{ marginBottom: 0 }}>
        {[['profile', '👤 Profile'], ['study', '📚 Study Goals'], ['notif', '🔔 Notifications'], ['privacy', '🔒 Privacy']].map(([k, l]) => (
          <button key={k} className={`tab-btn${tab === k ? ' active' : ''}`} onClick={() => setTab(k)}>{l}</button>
        ))}
      </div>

      {/* Profile Tab */}
      {tab === 'profile' && (
        <div className="pg-grid-2">
          {/* Avatar + basic */}
          <div className="pg-card">
            <div className="pg-card-header"><span className="pg-card-title">Profile Info</span></div>
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16, marginBottom: 24 }}>
              <div style={{ width: 80, height: 80, borderRadius: '50%', background: 'linear-gradient(135deg,#14d6b8,#39ff9a)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'Outfit,sans-serif', fontWeight: 900, fontSize: 28, color: '#0d1224', boxShadow: '0 0 30px rgba(20,214,184,.3)' }}>
                {derivedInitials(profile.name)}
              </div>
              <div style={{ textAlign: 'center' }}>
                <div style={{ fontFamily: 'Outfit,sans-serif', fontWeight: 800, fontSize: 18, color: 'var(--text)' }}>{profile.name || 'Your Name'}</div>
                <div style={{ fontSize: 12, color: 'var(--text3)', marginTop: 2 }}>{profile.role}</div>
              </div>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {[
                { label: 'Full Name',    key: 'name',  type: 'text', placeholder: 'Your name' },
                { label: 'Email',        key: 'gmail', type: 'email',placeholder: 'your@email.com' },
                { label: 'Phone',        key: 'phone', type: 'text', placeholder: '10-digit number' },
              ].map(f => (
                <div key={f.key}>
                  <label className="settings-label">{f.label}</label>
                  <input className="settings-input" type={f.type} placeholder={f.placeholder}
                    value={profile[f.key] || ''}
                    onChange={e => setProfile(p => ({ ...p, [f.key]: e.target.value }))} />
                </div>
              ))}
            </div>
          </div>

          {/* Role + level */}
          <div className="pg-card">
            <div className="pg-card-header"><span className="pg-card-title">Academic Profile</span></div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div>
                <label className="settings-label">Role / Description</label>
                <input className="settings-input" placeholder="e.g. JEE Aspirant"
                  value={profile.role || ''}
                  onChange={e => setProfile(p => ({ ...p, role: e.target.value }))} />
              </div>
              <div>
                <label className="settings-label">Academic Level</label>
                <select className="settings-input" value={profile.level || 'Competitive Exam'}
                  onChange={e => setProfile(p => ({ ...p, level: e.target.value }))}>
                  {LEVELS.map(l => <option key={l}>{l}</option>)}
                </select>
              </div>
              <div>
                <label className="settings-label">Primary Goal</label>
                <select className="settings-input" value={profile.goal || GOALS[0]}
                  onChange={e => setProfile(p => ({ ...p, goal: e.target.value }))}>
                  {GOALS.map(g => <option key={g}>{g}</option>)}
                </select>
              </div>
              <div style={{ marginTop: 8, padding: '14px', background: 'var(--surface)', borderRadius: 10, border: '1px solid var(--border)' }}>
                <div style={{ fontSize: 11, color: 'var(--text3)', marginBottom: 6 }}>PREVIEW</div>
                <div style={{ fontFamily: 'Outfit,sans-serif', fontWeight: 700, color: 'var(--text)' }}>{profile.name || '—'}</div>
                <div style={{ fontSize: 12, color: 'var(--text3)' }}>{profile.role} · {profile.level}</div>
                <div style={{ fontSize: 12, color: 'var(--teal)', marginTop: 4 }}>🎯 {profile.goal}</div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Study Goals Tab */}
      {tab === 'study' && (
        <div className="pg-grid-2">
          <div className="pg-card">
            <div className="pg-card-header"><span className="pg-card-title">⏱️ Daily Targets</span></div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {[
                { label: 'Daily Study Hours Goal',     key: 'dailyGoalHours',    min: 1, max: 16, step: 0.5 },
                { label: 'Daily Sessions Goal',        key: 'dailyGoalSessions', min: 1, max: 20 },
                { label: 'Weekly Target Hours',        key: 'weeklyTargetHours', min: 5, max: 80 },
              ].map(f => (
                <div key={f.key}>
                  <label className="settings-label" style={{ display: 'flex', justifyContent: 'space-between' }}>
                    {f.label}
                    <strong style={{ color: 'var(--teal)' }}>{prefs[f.key]}{f.key.includes('Hours') ? 'h' : ' sessions'}</strong>
                  </label>
                  <input className="settings-input" type="range" min={f.min} max={f.max} step={f.step || 1}
                    value={prefs[f.key] || f.min}
                    onChange={e => setPrefs(p => ({ ...p, [f.key]: parseFloat(e.target.value) }))}
                    style={{ padding: 0, height: 6, accentColor: 'var(--teal)' }} />
                </div>
              ))}
            </div>
          </div>
          <div className="pg-card">
            <div className="pg-card-header"><span className="pg-card-title">📊 Current Stats</span></div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {[
                { l: 'Study Streak', v: `${state.user?.streak || 0} days`, icon: '🔥', color: 'var(--gold)'  },
                { l: 'Total Tasks',             v: state.tasks?.length || 0,              icon: '📋', color: 'var(--text)' },
                { l: 'Completed Tasks',  v: state.tasks?.filter(t => t.done).length || 0,icon: '✅', color: 'var(--teal)' },
                { l: 'Focus Sessions',  v: state.focusSessions?.length || 0,             icon: '⏱️', color: 'var(--text)' },
              ].map(s => (
                <div key={s.l} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 14px', background: 'var(--surface)', borderRadius: 8, border: '1px solid var(--border)' }}>
                  <span style={{ fontSize: 13, color: 'var(--text2)' }}>{s.icon} {s.l}</span>
                  <span style={{ fontFamily: 'Outfit,sans-serif', fontWeight: 800, fontSize: 14, color: s.color }}>{s.v}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Notifications Tab */}
      {tab === 'notif' && (
        <div className="pg-card">
          <div className="pg-card-header"><span className="pg-card-title">🔔 Notifications & Reminders</span></div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 0 }}>
            {[
              { k: 'notifications', l: 'Push Notifications', d: 'Session start/end reminders and alerts.' },
              { k: 'reminders',     l: 'Study Reminders',    d: 'Get reminded before an upcoming session.' },
              { k: 'examAlerts',    l: 'Exam Alerts',        d: 'Countdown notifications for exams this week.' },
              { k: 'weeklyReport',  l: 'Weekly Report',      d: 'Receive a summary of your week every Sunday.' },
              { k: 'focusDND',      l: 'Focus Do Not Disturb', d: 'Silence non-essential alerts during focus mode.' },
            ].map((item, i) => (
              <div key={item.k} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '16px 0', borderBottom: i < 4 ? '1px solid var(--border)' : 'none' }}>
                <div>
                  <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text)', marginBottom: 4 }}>{item.l}</div>
                  <div style={{ fontSize: 12, color: 'var(--text3)' }}>{item.d}</div>
                </div>
                <Toggle k={item.k} />
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Privacy Tab */}
      {tab === 'privacy' && (
        <div className="pg-card">
          <div className="pg-card-header"><span className="pg-card-title">🔒 Privacy & Data</span></div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ padding: '14px', background: 'var(--surface)', borderRadius: 10, border: '1px solid var(--border)' }}>
              <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text)', marginBottom: 4 }}>📦 Local Storage</div>
              <div style={{ fontSize: 12, color: 'var(--text3)', lineHeight: 1.6 }}>
                All your data is stored locally in your browser. No data is sent to any server. Clearing your browser's local storage will erase all app data.
              </div>
            </div>
            <div style={{ padding: '14px', background: 'rgba(255,91,91,.05)', borderRadius: 10, border: '1px solid rgba(255,91,91,.15)' }}>
              <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--red)', marginBottom: 8 }}>⚠️ Danger Zone</div>
              <div style={{ fontSize: 12, color: 'var(--text3)', marginBottom: 10 }}>This will permanently delete all your tasks, exams, notes, and progress data.</div>
              <button className="btn-ghost" style={{ color: 'var(--red)', borderColor: 'rgba(255,91,91,.3)', fontSize: 12 }}
                onClick={() => { if (window.confirm('Are you sure? This cannot be undone.')) { localStorage.removeItem('studyhub_data'); window.location.reload() } }}>
                🗑️ Clear All Data & Reset
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Save button at bottom */}
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
        <button className="btn-ghost" onClick={() => { setProfile({ ...state.user }); setPrefs({ ...state.settings }) }}>Discard Changes</button>
        <button className="btn-primary" onClick={handleSave}>
          {saved ? '✓ Saved!' : '💾 Save Changes'}
        </button>
      </div>
    </div>
  )
}
