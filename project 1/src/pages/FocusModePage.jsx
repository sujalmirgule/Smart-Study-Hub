import { useState, useEffect, useRef, useCallback } from 'react'
import '../pages/Pages.css'
import { useAppContext } from '../context/AppContext'
import { focusAPI } from '../services/api'

/*
 * ════════════════════════════════════════════════════════════════════════
 * BROWSER LIMITATIONS FOR FOCUS/DISTRACTION ENFORCEMENT
 * ════════════════════════════════════════════════════════════════════════
 *
 * What a web app CAN do (implemented below):
 *   ✓ Detect tab switches via `document.visibilitychange` API
 *   ✓ Detect window focus loss via `window.blur` event
 *   ✓ Request browser fullscreen via `document.requestFullscreen()`
 *   ✓ Show a warning modal/banner when distraction is detected
 *   ✓ Pause the timer automatically on tab switch
 *   ✓ Log distraction count per session
 *   ✓ Mark a session as "distracted" if switches exceed threshold
 *
 * What a web app CANNOT do (browser security model):
 *   ✗ Block navigation to other websites or tabs
 *   ✗ Prevent the user from pressing Escape to exit fullscreen
 *   ✗ Close other browser tabs
 *   ✗ Monitor which apps the user opens outside the browser
 *   ✗ Intercept keyboard shortcuts (Alt+Tab, etc.)
 *
 * For stronger enforcement, consider:
 *   → A browser extension (can intercept requests, block domains)
 *   → A native desktop wrapper (Electron/Tauri) with OS-level focus lock
 *   → External apps like Cold Turkey, Freedom, or BlockSite
 *
 * The fullscreen API requires a user gesture to activate.
 * Users can always press Escape to exit fullscreen (browser-enforced).
 * ════════════════════════════════════════════════════════════════════════
 */

const MODES = [
  { id: 'pomodoro', label: 'Pomodoro',       mins: 25, icon: '🍅', desc: '25 min focus + 5 min break' },
  { id: 'deep',     label: 'Deep Work',      mins: 90, icon: '🧠', desc: '90 min deep concentration' },
  { id: 'revision', label: 'Quick Revision', mins: 15, icon: '⚡', desc: '15 min rapid review session' },
]

const TIPS = [
  'Keep water nearby — hydration boosts retention.',
  'Commit fully to the timer for best results.',
  'Take short walks during breaks to reset focus.',
  'Silence your phone before you start.',
  'Pomodoro: 25 min focus, 5 min break.',
]

// Max distractions before session is marked "distracted"
const DISTRACTION_THRESHOLD = 2

/* ── Distraction Warning Modal ─────────────────────────────────────── */
function DistractionWarning({ count, onResume, onMarkDistracted, onAbandon }) {
  return (
    <div style={{
      position: 'fixed', inset: 0, zIndex: 9999,
      background: 'rgba(0,0,0,.75)', backdropFilter: 'blur(6px)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
    }}>
      <div style={{
        background: 'var(--card)', border: '1px solid rgba(255,150,50,.35)',
        borderRadius: 18, padding: '28px 32px', maxWidth: 420, width: '100%',
        boxShadow: '0 30px 80px rgba(0,0,0,.6)',
        textAlign: 'center',
      }}>
        <div style={{ fontSize: 42, marginBottom: 12 }}>⚠️</div>
        <div style={{ fontFamily: 'Outfit,sans-serif', fontWeight: 800, fontSize: 18, color: 'var(--text)', marginBottom: 8 }}>
          You left your focus session!
        </div>
        <div style={{ fontSize: 13, color: 'var(--text3)', lineHeight: 1.6, marginBottom: 6 }}>
          Tab switch detected. Your timer has been paused.
        </div>
        <div style={{ display: 'inline-block', background: 'rgba(255,91,91,.1)', border: '1px solid rgba(255,91,91,.25)', borderRadius: 8, padding: '6px 14px', fontSize: 12, color: 'var(--red)', marginBottom: 22 }}>
          🚨 Distraction #{count} {count >= DISTRACTION_THRESHOLD ? `— Session marked as distracted` : ''}
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <button className="btn-primary" style={{ width: '100%', justifyContent: 'center' }} onClick={onResume}>
            ▶ Resume Session
          </button>
          {count < DISTRACTION_THRESHOLD && (
            <button className="btn-ghost" style={{ width: '100%', justifyContent: 'center', fontSize: 12 }} onClick={onMarkDistracted}>
              ⚠ Log as Distracted Session
            </button>
          )}
          <button className="btn-ghost" style={{ width: '100%', justifyContent: 'center', fontSize: 12, color: 'var(--red)', borderColor: 'rgba(255,91,91,.3)' }} onClick={onAbandon}>
            ✕ Abandon Session
          </button>
        </div>
        <div style={{ fontSize: 11, color: 'var(--text3)', marginTop: 16, lineHeight: 1.5 }}>
          ℹ️ Web browsers cannot block other sites. For stronger focus,{' '}
          consider a browser extension (e.g., BlockSite, LeechBlock) or a native desktop app.
        </div>
      </div>
    </div>
  )
}

export default function FocusModePage() {
  const { state, logFocusSession, refreshFocusSessions } = useAppContext()

  const todayStr      = new Date().toISOString().slice(0, 10)
  const todaySessions = (state.focusSessions || []).filter(s => s.date === todayStr)
  const totalMinsToday = todaySessions.reduce((a, s) => a + (s.mins || 0), 0)
  const fmtTotal      = () => {
    const h = Math.floor(totalMinsToday / 60), m = totalMinsToday % 60
    return h > 0 ? `${h}h ${m}m` : `${m}m`
  }
  const dailyGoal    = state.settings?.dailyGoalSessions || 8
  const dailyGoalPct = Math.min(100, Math.round((todaySessions.length / dailyGoal) * 100))

  // Subject list from real state only — no hardcoded fallback
  const subjectList = (state.subjects || []).map(s => s.name)
  const hasSubjects = subjectList.length > 0

  // Timer state
  const [mode,    setMode]    = useState(MODES[0])
  const [secs,    setSecs]    = useState(MODES[0].mins * 60)
  const [running, setRunning] = useState(false)
  const [subject, setSubject] = useState(subjectList[0] || '')
  const [pulse,   setPulse]   = useState(false)
  const [tip,     setTip]     = useState(0)
  const intervalRef           = useRef(null)

  // Distraction tracking
  const [distractionCount,   setDistractionCount]   = useState(0)
  const [showWarning,        setShowWarning]         = useState(false)
  const [sessionDistracted,  setSessionDistracted]   = useState(false)
  const [isFullscreen,       setIsFullscreen]        = useState(false)
  const [pausedByDistraction,setPausedByDistraction] = useState(false)

  // Active session tracking (backend)
  const sessionIdRef = useRef(null)   // id returned by POST /focus-sessions/start
  const startSecsRef = useRef(null)   // total seconds when session started

  // Rotate tips
  useEffect(() => {
    const t = setInterval(() => setTip(i => (i + 1) % TIPS.length), 12000)
    return () => clearInterval(t)
  }, [])

  // Main countdown timer
  useEffect(() => {
    if (running) {
      intervalRef.current = setInterval(() => {
        setSecs(s => {
          if (s <= 1) {
            clearInterval(intervalRef.current)
            setRunning(false)
            // Natural completion — call stop API with elapsed = full session
            const onComplete = async () => {
              try {
                if (sessionIdRef.current) {
                  await focusAPI.complete(sessionIdRef.current)
                } else {
                  await focusAPI.create({
                    subject:    subject || 'General',
                    mins:       mode.mins,
                    mode:       mode.label,
                    distracted: sessionDistracted || distractionCount > DISTRACTION_THRESHOLD,
                    distractionCount,
                  })
                }
                sessionIdRef.current = null
                await refreshFocusSessions()
              } catch (err) {
                // Fallback to local log
                logFocusSession({
                  subject:          subject || 'General',
                  mins:             mode.mins,
                  mode:             mode.label,
                  distracted:       sessionDistracted || distractionCount > DISTRACTION_THRESHOLD,
                  distractionCount,
                })
              }
            }
            onComplete()
            return 0
          }
          return s - 1
        })
        setPulse(p => !p)
      }, 1000)
    } else {
      clearInterval(intervalRef.current)
    }
    return () => clearInterval(intervalRef.current)
  }, [running, subject, mode, logFocusSession, sessionDistracted, distractionCount, refreshFocusSessions])

  /* ── TAB SWITCH DETECTION (visibilitychange) ─────────────────────────
   * Fires when the user switches to another tab or minimizes the window.
   * Browser limitation: we can only detect the switch, not prevent it.
   * ──────────────────────────────────────────────────────────────────── */
  useEffect(() => {
    if (!running) return

    const handleVisibility = () => {
      if (document.hidden) {
        // User switched away while timer was running
        clearInterval(intervalRef.current) // pause
        setRunning(false)
        setPausedByDistraction(true)
        setDistractionCount(c => {
          const next = c + 1
          if (next > DISTRACTION_THRESHOLD) setSessionDistracted(true)
          return next
        })
        setShowWarning(true)
      }
    }

    document.addEventListener('visibilitychange', handleVisibility)
    return () => document.removeEventListener('visibilitychange', handleVisibility)
  }, [running])

  /* ── WINDOW BLUR DETECTION ───────────────────────────────────────────
   * Fires when the browser window loses focus (e.g., Alt+Tab to another app).
   * We treat this as a potential distraction and log it separately.
   * Note: This also fires on legitimate actions (e.g., clicking the OS taskbar).
   * We debounce slightly to avoid false positives.
   * ──────────────────────────────────────────────────────────────────── */
  useEffect(() => {
    if (!running) return

    let blurTimeout = null
    const handleBlur = () => {
      // Debounce: only act if blur lasts more than 300ms
      blurTimeout = setTimeout(() => {
        if (!document.hidden) {
          // Window blurred but tab is still visible (alt-tabbed to OS)
          setDistractionCount(c => {
            const next = c + 1
            if (next > DISTRACTION_THRESHOLD) setSessionDistracted(true)
            return next
          })
          // For OS app switches we show a softer warning (don't pause)
          // visibilitychange handles actual tab switches with full pause
        }
      }, 300)
    }

    const handleFocus = () => clearTimeout(blurTimeout)

    window.addEventListener('blur',  handleBlur)
    window.addEventListener('focus', handleFocus)
    return () => {
      clearTimeout(blurTimeout)
      window.removeEventListener('blur',  handleBlur)
      window.removeEventListener('focus', handleFocus)
    }
  }, [running])

  /* ── FULLSCREEN API ──────────────────────────────────────────────────
   * Requests fullscreen when session starts.
   * BROWSER LIMITATION: User can press Escape to exit at any time.
   * We cannot force fullscreen to stay on (browser security).
   * ──────────────────────────────────────────────────────────────────── */
  const requestFullscreen = useCallback(() => {
    const el = document.documentElement
    try {
      if (el.requestFullscreen)            el.requestFullscreen()
      else if (el.webkitRequestFullscreen) el.webkitRequestFullscreen()
    } catch { /* Fullscreen can be blocked by browser policy — ignore */ }
  }, [])

  const exitFullscreen = useCallback(() => {
    try {
      if (document.exitFullscreen)            document.exitFullscreen()
      else if (document.webkitExitFullscreen) document.webkitExitFullscreen()
    } catch { /* ignore */ }
  }, [])

  // Track fullscreen state
  useEffect(() => {
    const onChange = () => setIsFullscreen(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange', onChange)
    document.addEventListener('webkitfullscreenchange', onChange)
    return () => {
      document.removeEventListener('fullscreenchange', onChange)
      document.removeEventListener('webkitfullscreenchange', onChange)
    }
  }, [])

  // ── Actions ───────────────────────────────────────────────────────────
  const selectMode = (m) => {
    setMode(m); setSecs(m.mins * 60); setRunning(false)
    setDistractionCount(0); setSessionDistracted(false); setPausedByDistraction(false)
  }

  const startSession = async () => {
    if (!subject && hasSubjects) return
    setDistractionCount(0)
    setSessionDistracted(false)
    setPausedByDistraction(false)
    startSecsRef.current = mode.mins * 60
    try {
      const res = await focusAPI.start({ subject: subject || 'General', mode: mode.label })
      sessionIdRef.current = res?.data?.id || null
    } catch {
      sessionIdRef.current = null // will fall back to logFocusSession on stop
    }
    setRunning(true)
    requestFullscreen()
  }

  const reset = () => {
    setSecs(mode.mins * 60); setRunning(false)
    setDistractionCount(0); setSessionDistracted(false); setPausedByDistraction(false)
    setShowWarning(false)
    sessionIdRef.current = null
  }

  // Manual stop (pause button when running) — save actual elapsed
  const handleManualStop = async () => {
    const elapsed = mode.mins * 60 - secs
    setRunning(false)
    if (elapsed >= 60) {
      const elapsedMins = Math.round(elapsed / 60)
      try {
        if (sessionIdRef.current) {
          await focusAPI.stop(sessionIdRef.current, {
            pausedSeconds:    elapsed,
            distracted:       sessionDistracted || distractionCount > DISTRACTION_THRESHOLD,
            distractionCount,
          })
          sessionIdRef.current = null
          await refreshFocusSessions()
        } else {
          await logFocusSession({
            subject:          subject || 'General',
            mins:             elapsedMins,
            mode:             mode.label,
            distracted:       sessionDistracted || distractionCount > DISTRACTION_THRESHOLD,
            distractionCount,
          })
        }
      } catch {
        logFocusSession({
          subject:          subject || 'General',
          mins:             elapsedMins,
          mode:             mode.label,
          distracted:       sessionDistracted || distractionCount > DISTRACTION_THRESHOLD,
          distractionCount,
        })
      }
    }
    reset()
  }

  // Distraction modal actions
  const handleResume = () => {
    setShowWarning(false)
    setPausedByDistraction(false)
    setRunning(true)
  }

  const handleMarkDistracted = async () => {
    setShowWarning(false)
    setSessionDistracted(true)
    const elapsed = mode.mins * 60 - secs
    const elapsedMins = Math.max(1, Math.round(elapsed / 60))
    try {
      if (sessionIdRef.current) {
        await focusAPI.stop(sessionIdRef.current, { pausedSeconds: elapsed, distracted: true, distractionCount })
        sessionIdRef.current = null
        await refreshFocusSessions()
      } else {
        logFocusSession({ subject: subject || 'General', mins: elapsedMins, mode: mode.label, distracted: true, distractionCount })
      }
    } catch {
      logFocusSession({ subject: subject || 'General', mins: elapsedMins, mode: mode.label, distracted: true, distractionCount })
    }
    reset()
  }

  // Abandon: save actual elapsed time
  const handleAbandon = async () => {
    const elapsed = mode.mins * 60 - secs
    if (elapsed >= 60) {
      const elapsedMins = Math.round(elapsed / 60)
      try {
        if (sessionIdRef.current) {
          await focusAPI.stop(sessionIdRef.current, {
            pausedSeconds:    elapsed,
            distracted:       sessionDistracted || distractionCount > DISTRACTION_THRESHOLD,
            distractionCount,
          })
          sessionIdRef.current = null
          await refreshFocusSessions()
        } else {
          logFocusSession({ subject: subject || 'General', mins: elapsedMins, mode: mode.label, distracted: true, distractionCount })
        }
      } catch {
        logFocusSession({ subject: subject || 'General', mins: elapsedMins, mode: mode.label, distracted: true, distractionCount })
      }
    } else if (sessionIdRef.current) {
      // Abandon with < 1 min — just delete if possible
      try { await focusAPI.remove(sessionIdRef.current) } catch { /* ignore */ }
      sessionIdRef.current = null
    }
    setShowWarning(false)
    reset()
  }

  const pct = ((mode.mins * 60 - secs) / (mode.mins * 60)) * 100
  const fmt = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`

  return (
    <>
      {/* Distraction Warning Modal */}
      {showWarning && (
        <DistractionWarning
          count={distractionCount}
          onResume={handleResume}
          onMarkDistracted={handleMarkDistracted}
          onAbandon={handleAbandon}
        />
      )}

      <div className="pg-wrap">
        <div className="pg-header">
          <div>
            <h1 className="pg-title">🛡️ Focus <span className="gradient-text">Mode</span></h1>
            <p className="pg-sub">Enter deep focus. Eliminate distractions. Study smarter.</p>
          </div>
          {/* Fullscreen toggle */}
          <button className="btn-ghost" style={{ fontSize: 12 }}
            onClick={isFullscreen ? exitFullscreen : requestFullscreen}
            title="Toggle fullscreen (reduces distractions)">
            {isFullscreen ? '⊠ Exit Fullscreen' : '⊞ Go Fullscreen'}
          </button>
        </div>

        {/* Distraction count banner (shown during active session) */}
        {running && distractionCount > 0 && (
          <div style={{ background: 'rgba(255,91,91,.08)', border: '1px solid rgba(255,91,91,.2)', borderRadius: 10, padding: '8px 14px', marginBottom: 12, fontSize: 12, color: 'var(--red)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span>⚠️ {distractionCount} distraction{distractionCount > 1 ? 's' : ''} detected this session</span>
            {sessionDistracted && <span style={{ fontWeight: 700 }}>Session marked as distracted</span>}
          </div>
        )}

        {/* Browser limitations info note */}
        <div style={{ background: 'rgba(20,214,184,.04)', border: '1px solid rgba(20,214,184,.1)', borderRadius: 10, padding: '10px 14px', marginBottom: 16, fontSize: 11.5, color: 'var(--text3)', lineHeight: 1.6 }}>
          🌐 <strong style={{ color: 'var(--text2)' }}>Web limitation:</strong> This app can detect tab switches and window blur, but
          <strong> cannot block other websites</strong> — that requires a browser extension or native app.
          Fullscreen mode helps reduce distractions but can always be exited with <kbd style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 3, padding: '1px 5px' }}>Esc</kbd>.
        </div>

        {/* Mode selector */}
        <div className="pg-grid-3">
            {MODES.map(m => (
              <button key={m.id} onClick={() => selectMode(m)}
                className="pg-card"
                style={{ cursor: 'pointer', textAlign: 'left', border: mode.id === m.id ? '1px solid var(--teal)' : '1px solid var(--border)', background: mode.id === m.id ? 'var(--teal-dim)' : 'var(--surface)', boxSizing: 'border-box', width: '100%' }}>
                <div style={{ fontSize: 28, marginBottom: 8 }}>{m.icon}</div>
                <div style={{ fontFamily: 'Outfit,sans-serif', fontWeight: 700, fontSize: 14, color: 'var(--text)', marginBottom: 4 }}>{m.label}</div>
                <div style={{ fontSize: 12, color: 'var(--text3)' }}>{m.desc}</div>
                {mode.id === m.id && <span className="chip chip-teal" style={{ marginTop: 10 }}>Active</span>}
              </button>
            ))}
          </div>

        {/* Main timer + right panel */}
        <div className="pg-grid-2">
          <div className="pg-card glow-card" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '36px 24px' }}>
            <div style={{ position: 'relative', marginBottom: 24 }}>
              {running && <div style={{ position: 'absolute', inset: -20, borderRadius: '50%', background: 'rgba(20,214,184,.06)', animation: pulse ? 'breathe 1s ease' : 'none' }} />}
              <svg width="180" height="180" viewBox="0 0 180 180">
                <circle cx="90" cy="90" r="78" fill="none" stroke="rgba(255,255,255,.05)" strokeWidth="10" />
                <circle cx="90" cy="90" r="78" fill="none"
                  stroke={sessionDistracted ? 'url(#fgWarn)' : 'url(#fg)'}
                  strokeWidth="10"
                  strokeDasharray={`${2 * Math.PI * 78}`}
                  strokeDashoffset={`${2 * Math.PI * 78 * (1 - pct / 100)}`}
                  strokeLinecap="round" transform="rotate(-90 90 90)"
                  style={{ transition: 'stroke-dashoffset 0.9s' }} />
                <defs>
                  <linearGradient id="fg" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%"   stopColor="#14d6b8" />
                    <stop offset="100%" stopColor="#39ff9a" />
                  </linearGradient>
                  <linearGradient id="fgWarn" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%"   stopColor="#ff9532" />
                    <stop offset="100%" stopColor="#ff5b5b" />
                  </linearGradient>
                </defs>
              </svg>
              <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
                <span style={{ fontFamily: 'Outfit,sans-serif', fontWeight: 900, fontSize: 38, color: 'var(--text)', letterSpacing: -2 }}>{fmt(secs)}</span>
                <span style={{ fontSize: 12, color: sessionDistracted ? 'var(--red)' : 'var(--teal)', marginTop: 2 }}>
                  {running ? (sessionDistracted ? '⚠ Distracted' : 'Focusing...') : pausedByDistraction ? '⏸ Tab switch detected' : 'Ready'}
                </span>
              </div>
            </div>

            <div style={{ marginBottom: 16, textAlign: 'center' }}>
              <span style={{ fontSize: 12, color: 'var(--text3)' }}>Studying: </span>
              <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--teal)' }}>{subject || 'Select a subject below'}</span>
            </div>

            <div style={{ display: 'flex', gap: 10, width: '100%', marginBottom: 10, justifyContent: 'center' }}>
              <button className="btn-primary"
                style={{ flex: 1, justifyContent: 'center' }}
                onClick={() => running ? handleManualStop() : startSession()}>
                {running ? '⏹ Stop & Save' : '▶ Start Focus'}
              </button>
              {!running && <button className="btn-ghost" onClick={reset}>↺ Reset</button>}
            </div>
            {!running && (
              <button className="btn-ghost" style={{ width: '100%', justifyContent: 'center', fontSize: 12 }}
                onClick={() => {
                  const elapsed = mode.mins * 60 - secs
                  logFocusSession({
                    subject: subject || 'General',
                    mins: elapsed > 0 ? Math.round(elapsed / 60) : mode.mins,
                    mode: mode.label,
                    distracted: false,
                    distractionCount: 0,
                  })
                  reset()
                }}>
                ✓ Log Session Manually
              </button>
            )}

            {/* Distractions during session */}
            {(running || pausedByDistraction) && (
              <div style={{ marginTop: 14, fontSize: 11, color: 'var(--text3)', textAlign: 'center' }}>
                {distractionCount === 0 ? '✅ No distractions yet — great focus!' : `⚠️ ${distractionCount} tab switch${distractionCount > 1 ? 'es' : ''} detected`}
              </div>
            )}
          </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {/* Subject select */}
              <div className="pg-card">
                <div className="pg-card-header"><span className="pg-card-title">📚 Current Subject</span></div>
                {hasSubjects ? (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                    {subjectList.map(s => (
                      <button key={s} onClick={() => setSubject(s)}
                        className={`chip ${subject === s ? 'chip-teal' : 'chip-gray'}`}
                        style={{ cursor: 'pointer', border: 'none', padding: '8px 14px' }}>
                        {s}
                      </button>
                    ))}
                  </div>
                ) : (
                  <div style={{ textAlign: 'center', padding: '12px 0', fontSize: 12, color: 'var(--text3)' }}>
                    No subjects set up.{' '}
                    <span style={{ color: 'var(--teal)' }}>Go to Settings to add your subjects.</span>
                  </div>
                )}
              </div>

              {/* Daily stats — hidden during active session to reduce distractions */}
              <div className="pg-card">
                <div className="pg-card-header"><span className="pg-card-title">📊 Today's Stats</span></div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  {[
                    { l: 'Sessions',   v: todaySessions.length,  icon: '🍅' },
                    { l: 'Focus Time', v: fmtTotal(),             icon: '⏱️' },
                    { l: 'Daily Goal', v: `${dailyGoal} sessions`,icon: '🎯' },
                    { l: 'Progress',   v: `${dailyGoalPct}%`,     icon: '⚡' },
                  ].map(s => (
                    <div key={s.l} className="mini-stat">
                      <div className="mini-stat-val">{s.icon} {s.v}</div>
                      <div className="mini-stat-lbl">{s.l}</div>
                    </div>
                  ))}
                </div>
                <div style={{ marginTop: 14 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: 'var(--text3)', marginBottom: 6 }}>
                    <span>Daily Goal</span><span style={{ color: 'var(--teal)' }}>{dailyGoalPct}%</span>
                  </div>
                  <div className="prog-track"><div className="prog-fill prog-teal" style={{ width: `${dailyGoalPct}%` }} /></div>
                </div>
              </div>

              {/* Focus Tip */}
              <div className="pg-card">
                <div className="pg-card-header"><span className="pg-card-title">💡 Focus Tip</span></div>
                <p style={{ fontSize: 13, color: 'var(--text2)', lineHeight: 1.6, transition: 'opacity .3s' }}>
                  {TIPS[tip]}
                </p>
              </div>

              {/* Session Log */}
              {todaySessions.length > 0 && (
                <div className="pg-card">
                  <div className="pg-card-header"><span className="pg-card-title">🕓 Today's Sessions</span></div>
                  <div className="list-items" style={{ maxHeight: 180, overflowY: 'auto' }}>
                    {todaySessions.slice(0, 8).map(s => {
                      const subData = (state.subjects || []).find(sub => sub.name === s.subject)
                      return (
                        <div key={s.id} className="list-item" style={{ padding: '8px 10px' }}>
                          <span style={{ fontSize: 16 }}>{subData?.tag || '📚'}</span>
                          <div style={{ flex: 1 }}>
                            <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text)' }}>
                              {s.subject}
                              {s.distracted && <span style={{ marginLeft: 6, fontSize: 10, color: 'var(--red)', background: 'rgba(255,91,91,.1)', padding: '1px 6px', borderRadius: 8 }}>⚠ distracted</span>}
                            </div>
                            <div style={{ fontSize: 11, color: 'var(--text3)', marginTop: 1 }}>{s.time} · {s.mode}</div>
                          </div>
                          <span className="chip chip-teal">{s.mins}m</span>
                        </div>
                      )
                    })}
                  </div>
                </div>
              )}

              {/* Web limitation callout */}
              <div className="pg-card" style={{ background: 'rgba(160,100,255,.04)', borderColor: 'rgba(160,100,255,.15)' }}>
                <div className="pg-card-header"><span className="pg-card-title">🔒 Need Stronger Blocking?</span></div>
                <div style={{ fontSize: 12, color: 'var(--text3)', lineHeight: 1.7 }}>
                  Web apps cannot block other websites. For full distraction blocking:
                  <div style={{ marginTop: 8, display: 'flex', flexDirection: 'column', gap: 5 }}>
                    {[
                      '🧩 Browser extension — BlockSite, LeechBlock, or Cold Turkey',
                      '🖥 Desktop app — Freedom or Cold Turkey (OS-level)',
                      '📱 App timer — Screen Time (iOS) / Digital Wellbeing (Android)',
                    ].map(t => (
                      <div key={t} style={{ display: 'flex', gap: 6, alignItems: 'flex-start' }}>
                        <span style={{ fontSize: 10, marginTop: 2 }}>→</span>
                        <span>{t}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
        </div>
      </div>
    </>
  )
}
