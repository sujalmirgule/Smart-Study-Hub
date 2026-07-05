/**
 * FocusTimerPage.jsx
 *
 * Three-phase focus session system:
 *  Phase A — Setup    : configure subject, mode, duration, topic
 *  Phase B — Running  : live countdown, pause/resume, distraction tracking
 *  Phase C — Done     : summary with actual minutes, XP, streak
 *
 * Backend: POST /api/focus-sessions/start → /stop | /complete
 * Custom subject: dropdown starts empty; free-text input overrides if non-empty
 */

import { useState, useEffect, useRef, useCallback } from 'react'
import { useAppContext } from '../context/AppContext'
import { focusAPI } from '../services/api'
import '../pages/Pages.css'

/* ──────────────────────────── constants ──────────────────────────────────── */
const MODES = [
  { id: 'pomodoro',   label: '🍅 Pomodoro',   desc: '25 min focus, short breaks' },
  { id: 'deep_focus', label: '🧠 Deep Focus',  desc: 'Long uninterrupted sessions' },
  { id: 'custom',     label: '⚙️ Custom',      desc: 'Your own duration' },
]
const DURATIONS = [25, 50, 90]

const MOTIVATIONAL = [
  'Stay locked in. Every minute counts.',
  'Deep work is your superpower.',
  'Champions study when others don\'t.',
  'This session is bringing you closer to your goal.',
  'Focus. Execute. Repeat.',
]

/* XP calculation: base 10 + 1 per minute + bonus for low distractions */
function calcXP(mins, distractions) {
  const base  = 10 + Math.round(mins * 1.2)
  const bonus = distractions === 0 ? 20 : distractions <= 2 ? 10 : 0
  return base + bonus
}

/* format seconds → MM:SS */
const fmt = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`

/* SVG circle progress ring */
function Ring({ pct, size = 220, stroke = 10, color = '#14d6b8', children }) {
  const r  = (size - stroke) / 2
  const c  = 2 * Math.PI * r
  const d  = c * (1 - pct / 100)
  return (
    <div style={{ position: 'relative', width: size, height: size }}>
      <svg width={size} height={size} style={{ transform: 'rotate(-90deg)' }}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(255,255,255,.06)" strokeWidth={stroke} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={stroke}
          strokeLinecap="round" strokeDasharray={c} strokeDashoffset={d}
          style={{ transition: 'stroke-dashoffset 0.5s linear' }} />
      </svg>
      <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
        {children}
      </div>
    </div>
  )
}

/* ──────────────────────────── initial timer state ─────────────────────────── */
const INIT = {
  phase:         'setup',   // 'setup' | 'running' | 'paused' | 'done'
  subject:       '',
  customSubject: '',
  finalSubject:  '',
  mode:          'pomodoro',
  durationMins:  25,
  customDur:     '',
  topic:         '',
  secs:          25 * 60,
  startedAt:     null,      // ms timestamp when last started/resumed
  secsAtStart:   25 * 60,   // secs remaining when last started
  totalPausedMs: 0,
  distractions:  0,
  sessionId:     null,
  summary:       null,
}

/* ──────────────────────────── component ──────────────────────────────────── */
export default function FocusTimerPage() {
  const { state, logFocusSession } = useAppContext()
  const savedSubjects = (state.subjects || []).map(s => s.name)

  const [ts, setTs] = useState(INIT)   // timer state
  const [showCustomDur, setShowCustomDur] = useState(false)
  const [showCustomSub, setShowCustomSub] = useState(false)
  const [stopConfirm, setStopConfirm]    = useState(false)
  const [apiErr, setApiErr]              = useState('')
  const [motivIdx, setMotivIdx] = useState(0)

  const intervalRef   = useRef(null)
  const startedAtRef  = useRef(null)
  const secsAtStartRef = useRef(0)

  /* rotate motivational text */
  useEffect(() => {
    const id = setInterval(() => setMotivIdx(i => (i + 1) % MOTIVATIONAL.length), 8000)
    return () => clearInterval(id)
  }, [])

  /* ──── resolved subject ──── */
  const finalSubject = (ts.customSubject || '').trim() || ts.subject

  /* ──── duration in secs ──── */
  const totalSecs = ts.durationMins * 60

  /* ──── timer tick ──── */
  useEffect(() => {
    if (ts.phase !== 'running') {
      clearInterval(intervalRef.current)
      return
    }
    startedAtRef.current  = ts.startedAt
    secsAtStartRef.current = ts.secsAtStart

    intervalRef.current = setInterval(() => {
      const elapsed   = Math.floor((Date.now() - startedAtRef.current) / 1000)
      const remaining = Math.max(0, secsAtStartRef.current - elapsed)
      setTs(prev => {
        if (remaining <= 0 && prev.phase === 'running') {
          clearInterval(intervalRef.current)
          handleNaturalComplete()
          return { ...prev, secs: 0 }
        }
        return { ...prev, secs: remaining }
      })
    }, 500)

    return () => clearInterval(intervalRef.current)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ts.phase, ts.startedAt])

  /* ──── validation ──── */
  const validate = () => {
    if (!finalSubject) { setApiErr('Please select or type a subject before starting.'); return false }
    if (ts.durationMins < 1 || ts.durationMins > 480) { setApiErr('Duration must be between 1 and 480 minutes.'); return false }
    setApiErr('')
    return true
  }

  /* ──── START ──── */
  const handleStart = async () => {
    if (!validate()) return
    const now = Date.now()
    const dur = ts.durationMins * 60
    setTs(prev => ({
      ...prev,
      phase:        'running',
      finalSubject,
      secs:         dur,
      secsAtStart:  dur,
      startedAt:    now,
      totalPausedMs: 0,
      distractions: 0,
      sessionId:    null,
      summary:      null,
    }))
    secsAtStartRef.current = dur
    startedAtRef.current   = now
    try {
      const res = await focusAPI.start({
        subject:        finalSubject,
        mode:           ts.mode,
        plannedMinutes: ts.durationMins,
        topic:          ts.topic || undefined,
      })
      if (res?.data?.id) {
        setTs(prev => ({ ...prev, sessionId: res.data.id }))
      }
    } catch (err) {
      console.warn('[FocusTimer] /start failed (continuing offline):', err.message)
    }
  }

  /* ──── PAUSE ──── */
  const handlePause = () => {
    clearInterval(intervalRef.current)
    setTs(prev => ({
      ...prev,
      phase:   'paused',
      pausedAt: Date.now(),
    }))
  }

  /* ──── RESUME ──── */
  const handleResume = () => {
    const now = Date.now()
    setTs(prev => {
      const pausedMs = now - (prev.pausedAt || now)
      return {
        ...prev,
        phase:         'running',
        startedAt:     now,
        secsAtStart:   prev.secs,
        totalPausedMs: prev.totalPausedMs + pausedMs,
        pausedAt:      null,
      }
    })
  }

  /* ──── NATURAL COMPLETE (countdown hits 0) ──── */
  const handleNaturalComplete = useCallback(async () => {
    setTs(prev => {
      const xp      = calcXP(prev.durationMins, prev.distractions)
      const summary = {
        subject:     prev.finalSubject,
        mins:        prev.durationMins,
        distractions: prev.distractions,
        xp,
        completed:   true,
      }
      return { ...prev, phase: 'done', summary }
    })
    setTs(prev => {
      logFocusSession({
        subject:          prev.finalSubject,
        mins:             prev.durationMins,
        mode:             prev.mode,
        distractionCount: prev.distractions,
        distracted:       prev.distractions > 0,
      })
      return prev
    })
    // Backend complete
    try {
      if (ts.sessionId) await focusAPI.complete(ts.sessionId)
    } catch (err) {
      console.warn('[FocusTimer] /complete failed:', err.message)
    }
  }, [ts.sessionId, logFocusSession])

  /* ──── STOP (early) ──── */
  const handleStopConfirm = async () => {
    clearInterval(intervalRef.current)
    setStopConfirm(false)
    const now         = Date.now()
    const startedAt   = ts.startedAt || now
    const elapsedMs   = (now - startedAt) + ts.totalPausedMs  // wrong: exclude paused
    // Correct elapsed = wall clock - paused time
    const elapsedMs2  = (now - (INIT.startedAt || startedAt)) - ts.totalPausedMs
    const elapsedMins = Math.max(1, Math.round((ts.durationMins * 60 - ts.secs) / 60))
    const xp          = calcXP(elapsedMins, ts.distractions)
    const summary     = {
      subject:      ts.finalSubject,
      mins:         elapsedMins,
      distractions: ts.distractions,
      xp,
      completed:    false,
    }
    setTs(prev => ({ ...prev, phase: 'done', summary }))
    if (elapsedMins >= 1) {
      logFocusSession({
        subject:          ts.finalSubject,
        mins:             elapsedMins,
        mode:             ts.mode,
        distractionCount: ts.distractions,
        distracted:       ts.distractions > 0,
      })
    }
    try {
      if (ts.sessionId) await focusAPI.stop(ts.sessionId, {
        pausedSeconds:    Math.round(ts.totalPausedMs / 1000),
        distracted:       ts.distractions > 0,
        distractionCount: ts.distractions,
      })
    } catch (err) {
      console.warn('[FocusTimer] /stop failed:', err.message)
    }
  }

  /* ──── DISTRACTED ──── */
  const handleDistracted = () => setTs(prev => ({ ...prev, distractions: prev.distractions + 1 }))

  /* ──── RESET ──── */
  const handleReset = () => {
    clearInterval(intervalRef.current)
    setTs(INIT)
    setShowCustomDur(false)
    setShowCustomSub(false)
    setStopConfirm(false)
    setApiErr('')
  }

  /* ──── progress % ──── */
  const progressPct = totalSecs > 0 ? ((totalSecs - ts.secs) / totalSecs) * 100 : 0
  const modeColor   = ts.mode === 'pomodoro' ? '#ef4444' : ts.mode === 'deep_focus' ? '#3b82f6' : '#14d6b8'

  /* ════════════════════════════════════════════════════════════════════════
     PHASE A — SETUP
  ════════════════════════════════════════════════════════════════════════ */
  if (ts.phase === 'setup') return (
    <div className="pg-wrap">
      <div className="pg-header">
        <div>
          <h1 className="pg-title">⏱️ Focus <span className="gradient-text">Timer</span></h1>
          <p className="pg-sub">Set up your study session and start focusing.</p>
        </div>
      </div>

      {apiErr && (
        <div style={{ background: 'rgba(239,68,68,.12)', border: '1px solid rgba(239,68,68,.3)', borderRadius: 10, padding: '10px 14px', fontSize: 13, color: '#f87171' }}>
          ⚠ {apiErr}
        </div>
      )}

      <div style={{ display: 'flex', gap: 24, flexWrap: 'wrap', alignItems: 'flex-start' }}>

        {/* ── Setup Card ── */}
        <div className="pg-card" style={{ flex: 2, minWidth: 320, display: 'flex', flexDirection: 'column', gap: 20 }}>
          <div className="pg-card-header">
            <span className="pg-card-title">🎯 Session Setup</span>
          </div>

          {/* Subject */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <label className="settings-label">Subject</label>
            <select className="settings-input" value={ts.subject}
              onChange={e => setTs(prev => ({ ...prev, subject: e.target.value, customSubject: '' }))}>
              <option value="">— select a subject —</option>
              {[...new Set(['Mathematics','Physics','Chemistry','English','Biology','Computer Science', ...savedSubjects])].map(s => <option key={s}>{s}</option>)}
            </select>

            {/* Custom subject toggle */}
            {!showCustomSub ? (
              <button style={{ alignSelf: 'flex-start', background: 'none', border: '1px solid var(--border)', borderRadius: 8, padding: '5px 12px', fontSize: 12, color: 'var(--text2)', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6 }}
                onClick={() => setShowCustomSub(true)}>
                ✏️ + Custom Subject
              </button>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <div style={{ display: 'flex', gap: 8 }}>
                  <input className="settings-input" style={{ flex: 1 }}
                    autoFocus
                    placeholder="Type your subject (e.g. OS Lab, DBMS, Interview Prep...)"
                    value={ts.customSubject}
                    onChange={e => setTs(prev => ({ ...prev, customSubject: e.target.value }))} />
                  <button style={{ background: 'none', border: '1px solid var(--border)', borderRadius: 8, padding: '5px 10px', fontSize: 12, color: 'var(--text3)', cursor: 'pointer' }}
                    onClick={() => { setShowCustomSub(false); setTs(prev => ({ ...prev, customSubject: '' })) }}>✕</button>
                </div>
                {ts.customSubject.trim() && (
                  <div style={{ fontSize: 11, color: 'var(--teal)', fontStyle: 'italic' }}>✓ Custom: <b>{ts.customSubject.trim()}</b></div>
                )}
              </div>
            )}

            {finalSubject && (
              <div style={{ fontSize: 12, color: 'var(--teal)', fontWeight: 600 }}>
                Session subject: <span style={{ background: 'rgba(20,214,184,.12)', padding: '2px 10px', borderRadius: 20 }}>{finalSubject}</span>
              </div>
            )}
          </div>

          {/* Mode */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <label className="settings-label">Mode</label>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {MODES.map(m => (
                <button key={m.id} onClick={() => setTs(prev => ({ ...prev, mode: m.id }))}
                  style={{
                    flex: 1, minWidth: 100, padding: '10px 12px', borderRadius: 10, cursor: 'pointer',
                    border: ts.mode === m.id ? `2px solid ${modeColor}` : '1px solid var(--border)',
                    background: ts.mode === m.id ? modeColor + '18' : 'var(--surface)',
                    color: ts.mode === m.id ? modeColor : 'var(--text2)',
                    fontFamily: 'Outfit,sans-serif', fontWeight: 700, fontSize: 13,
                    display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3,
                    transition: 'all .15s',
                  }}>
                  <span>{m.label}</span>
                  <span style={{ fontSize: 10, fontWeight: 400, opacity: .7 }}>{m.desc}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Duration */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <label className="settings-label">Duration</label>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {DURATIONS.map(d => (
                <button key={d} onClick={() => { setTs(prev => ({ ...prev, durationMins: d, secs: d * 60 })); setShowCustomDur(false) }}
                  style={{
                    padding: '8px 18px', borderRadius: 10, cursor: 'pointer', fontFamily: 'Outfit,sans-serif', fontWeight: 700, fontSize: 14,
                    border: ts.durationMins === d && !showCustomDur ? '2px solid var(--teal)' : '1px solid var(--border)',
                    background: ts.durationMins === d && !showCustomDur ? 'rgba(20,214,184,.12)' : 'var(--surface)',
                    color: ts.durationMins === d && !showCustomDur ? 'var(--teal)' : 'var(--text2)',
                    transition: 'all .15s',
                  }}>
                  {d}m
                </button>
              ))}
              <button onClick={() => setShowCustomDur(v => !v)}
                style={{
                  padding: '8px 16px', borderRadius: 10, cursor: 'pointer', fontFamily: 'Outfit,sans-serif', fontWeight: 700, fontSize: 14,
                  border: showCustomDur ? '2px solid var(--teal)' : '1px solid var(--border)',
                  background: showCustomDur ? 'rgba(20,214,184,.12)' : 'var(--surface)',
                  color: showCustomDur ? 'var(--teal)' : 'var(--text2)',
                }}>
                Custom
              </button>
            </div>
            {showCustomDur && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <input type="number" min={1} max={480} className="settings-input" style={{ width: 100 }}
                  placeholder="mins"
                  value={ts.customDur}
                  onChange={e => {
                    const v = Math.max(1, Math.min(480, parseInt(e.target.value) || 1))
                    setTs(prev => ({ ...prev, customDur: e.target.value, durationMins: v, secs: v * 60 }))
                  }} />
                <span style={{ fontSize: 13, color: 'var(--text2)' }}>minutes</span>
              </div>
            )}
          </div>

          {/* Topic */}
          <div>
            <label className="settings-label">Study Goal / Topic (optional)</label>
            <input className="settings-input"
              placeholder="e.g. Chapter 3 revision, Past paper practice..."
              value={ts.topic}
              onChange={e => setTs(prev => ({ ...prev, topic: e.target.value }))} />
          </div>

          {/* Start button */}
          <button className="btn-primary"
            style={{ justifyContent: 'center', padding: '14px 24px', fontSize: 16, fontWeight: 800, borderRadius: 14, marginTop: 4 }}
            onClick={handleStart}>
            ▶ Start Focus Session
            {finalSubject && <span style={{ marginLeft: 8, fontSize: 13, opacity: .8 }}>— {finalSubject}</span>}
          </button>
        </div>

        {/* ── Tips Card ── */}
        <div style={{ flex: 1, minWidth: 220, display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="pg-card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div className="pg-card-header"><span className="pg-card-title">💡 Focus Tips</span></div>
            {[
              { e: '📵', t: 'Phone on silent or face-down' },
              { e: '💧', t: 'Keep water on your desk' },
              { e: '🎵', t: 'Lo-fi music reduces distraction' },
              { e: '🪑', t: 'Sit upright — it sharpens alertness' },
              { e: '📋', t: 'Set one clear goal per session' },
            ].map((tip, i) => (
              <div key={i} style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                <span style={{ fontSize: 18 }}>{tip.e}</span>
                <span style={{ fontSize: 12, color: 'var(--text2)' }}>{tip.t}</span>
              </div>
            ))}
          </div>

          {/* Recent sessions */}
          <div className="pg-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div className="pg-card-header"><span className="pg-card-title">🕐 Recent Sessions</span></div>
            {(state.focusSessions || []).slice(0, 5).length === 0 ? (
              <div style={{ fontSize: 12, color: 'var(--text3)', textAlign: 'center', padding: '10px 0' }}>No sessions yet</div>
            ) : (state.focusSessions || []).slice(0, 5).map((s, i) => (
              <div key={i} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12, padding: '6px 0', borderBottom: '1px solid rgba(255,255,255,.04)' }}>
                <span style={{ color: 'var(--text2)', fontWeight: 600 }}>{s.subject}</span>
                <span style={{ color: 'var(--teal)', fontWeight: 700 }}>{s.mins}m</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )

  /* ════════════════════════════════════════════════════════════════════════
     PHASE B — RUNNING / PAUSED
  ════════════════════════════════════════════════════════════════════════ */
  if (ts.phase === 'running' || ts.phase === 'paused') {
    const isPaused = ts.phase === 'paused'
    const mLabel   = MODES.find(m => m.id === ts.mode)?.label || ts.mode
    return (
      <div className="pg-wrap" style={{ alignItems: 'center' }}>
        {/* Stop confirm modal */}
        {stopConfirm && (
          <div style={{ position: 'fixed', inset: 0, zIndex: 200, background: 'rgba(0,0,0,.7)', backdropFilter: 'blur(6px)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
            onClick={() => setStopConfirm(false)}>
            <div style={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 18, padding: '32px 36px', maxWidth: 360, textAlign: 'center', boxShadow: '0 30px 80px rgba(0,0,0,.6)' }}
              onClick={e => e.stopPropagation()}>
              <div style={{ fontSize: 42, marginBottom: 12 }}>⏹</div>
              <div style={{ fontFamily: 'Outfit,sans-serif', fontWeight: 800, fontSize: 18, color: 'var(--text)', marginBottom: 8 }}>Stop this session?</div>
              <div style={{ fontSize: 13, color: 'var(--text2)', marginBottom: 24 }}>
                Your actual focused time will be saved — <b>{Math.max(1, Math.round((ts.durationMins * 60 - ts.secs) / 60))} minutes</b>
              </div>
              <div style={{ display: 'flex', gap: 10, justifyContent: 'center' }}>
                <button className="btn-primary" style={{ background: 'rgba(239,68,68,.2)', color: '#f87171', border: '1px solid rgba(239,68,68,.4)', boxShadow: 'none' }} onClick={handleStopConfirm}>
                  Yes, Stop &amp; Save
                </button>
                <button className="btn-ghost" onClick={() => setStopConfirm(false)}>Keep Going</button>
              </div>
            </div>
          </div>
        )}

        {/* Session header */}
        <div style={{ width: '100%', maxWidth: 520, display: 'flex', flexDirection: 'column', gap: 20, alignItems: 'center', padding: '20px 0' }}>

          {/* Subject + mode badges */}
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
            <span style={{ background: modeColor + '22', color: modeColor, padding: '5px 14px', borderRadius: 20, fontSize: 13, fontWeight: 700, border: `1px solid ${modeColor}40` }}>
              {mLabel}
            </span>
            <span style={{ background: 'rgba(255,255,255,.06)', color: 'var(--text)', padding: '5px 14px', borderRadius: 20, fontSize: 13, fontWeight: 700 }}>
              📚 {ts.finalSubject}
            </span>
            {ts.topic && (
              <span style={{ background: 'rgba(255,255,255,.04)', color: 'var(--text2)', padding: '5px 14px', borderRadius: 20, fontSize: 12 }}>
                🎯 {ts.topic}
              </span>
            )}
          </div>

          {/* Paused banner */}
          {isPaused && (
            <div style={{ background: 'rgba(247,201,72,.12)', border: '1px solid rgba(247,201,72,.3)', borderRadius: 12, padding: '8px 20px', fontSize: 13, color: '#f7c948', fontWeight: 700 }}>
              ⏸ Session Paused
            </div>
          )}

          {/* Ring timer */}
          <Ring pct={progressPct} color={isPaused ? '#6b7280' : modeColor} size={240} stroke={12}>
            <div style={{ fontFamily: 'Outfit,sans-serif', fontWeight: 900, fontSize: 46, color: 'var(--text)', letterSpacing: -1, lineHeight: 1 }}>
              {fmt(ts.secs)}
            </div>
            <div style={{ fontSize: 12, color: 'var(--text3)', marginTop: 4 }}>
              {ts.durationMins}m session
            </div>
          </Ring>

          {/* Motivational text */}
          <div style={{ fontSize: 13, color: 'var(--text3)', fontStyle: 'italic', textAlign: 'center', minHeight: 20, transition: 'opacity .4s' }}>
            "{MOTIVATIONAL[motivIdx]}"
          </div>

          {/* Distraction counter */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 12, padding: '10px 20px' }}>
            <span style={{ fontSize: 20 }}>⚠️</span>
            <div>
              <div style={{ fontSize: 12, color: 'var(--text3)', marginBottom: 1 }}>Distractions</div>
              <div style={{ fontFamily: 'Outfit,sans-serif', fontWeight: 800, fontSize: 22, color: ts.distractions === 0 ? 'var(--teal)' : '#f97316', lineHeight: 1 }}>
                {ts.distractions}
              </div>
            </div>
            <button onClick={handleDistracted}
              style={{
                marginLeft: 12, background: 'rgba(249,115,22,.12)', border: '1px solid rgba(249,115,22,.25)',
                borderRadius: 10, padding: '8px 14px', cursor: 'pointer', fontSize: 12, fontWeight: 700,
                color: '#f97316', fontFamily: 'Outfit,sans-serif',
              }}>
              + Got Distracted
            </button>
          </div>

          {/* Controls */}
          <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
            {isPaused ? (
              <button className="btn-primary" style={{ justifyContent: 'center', padding: '12px 28px', fontSize: 15, fontWeight: 800 }}
                onClick={handleResume}>
                ▶ Resume
              </button>
            ) : (
              <button className="btn-ghost" style={{ padding: '12px 28px', fontSize: 15, fontWeight: 700 }}
                onClick={handlePause}>
                ⏸ Pause
              </button>
            )}
            <button style={{
              background: 'rgba(239,68,68,.12)', border: '1px solid rgba(239,68,68,.25)', borderRadius: 12,
              padding: '12px 22px', cursor: 'pointer', fontSize: 14, fontWeight: 700, color: '#f87171', fontFamily: 'Outfit,sans-serif',
            }}
              onClick={() => setStopConfirm(true)}>
              ⏹ Stop
            </button>
          </div>
        </div>
      </div>
    )
  }

  /* ════════════════════════════════════════════════════════════════════════
     PHASE C — DONE / SUMMARY
  ════════════════════════════════════════════════════════════════════════ */
  if (ts.phase === 'done' && ts.summary) {
    const { subject, mins, distractions, xp, completed } = ts.summary
    const perfect = distractions === 0
    return (
      <div className="pg-wrap" style={{ alignItems: 'center' }}>
        <div style={{ width: '100%', maxWidth: 480, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 24, paddingTop: 20 }}>

          {/* Result icon */}
          <div style={{ fontSize: 72, lineHeight: 1, filter: 'drop-shadow(0 0 24px rgba(20,214,184,.4))' }}>
            {completed ? '🎉' : '✅'}
          </div>

          <div style={{ textAlign: 'center' }}>
            <div style={{ fontFamily: 'Outfit,sans-serif', fontWeight: 900, fontSize: 26, color: 'var(--text)', marginBottom: 6 }}>
              {completed ? 'Session Complete!' : 'Session Saved!'}
            </div>
            <div style={{ fontSize: 14, color: 'var(--text2)' }}>
              {completed ? `You completed your full ${mins} minute session.` : `You focused for ${mins} minute${mins !== 1 ? 's' : ''}.`}
            </div>
          </div>

          {/* Stats grid */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12, width: '100%' }}>
            {[
              { label: 'Subject', value: subject, icon: '📚', color: 'var(--teal)' },
              { label: 'Time Focused', value: `${mins}m`, icon: '⏱️', color: '#3b82f6' },
              { label: 'Distractions', value: distractions, icon: '⚠️', color: distractions === 0 ? 'var(--teal)' : '#f97316' },
            ].map((s, i) => (
              <div key={i} style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 14, padding: '16px 12px', textAlign: 'center' }}>
                <div style={{ fontSize: 22, marginBottom: 6 }}>{s.icon}</div>
                <div style={{ fontFamily: 'Outfit,sans-serif', fontWeight: 800, fontSize: 18, color: s.color, lineHeight: 1, marginBottom: 4 }}>{s.value}</div>
                <div style={{ fontSize: 11, color: 'var(--text3)' }}>{s.label}</div>
              </div>
            ))}
          </div>

          {/* XP banner */}
          <div style={{ width: '100%', background: 'rgba(20,214,184,.08)', border: '1px solid rgba(20,214,184,.2)', borderRadius: 14, padding: '16px 20px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div>
              <div style={{ fontFamily: 'Outfit,sans-serif', fontWeight: 800, fontSize: 24, color: 'var(--teal)', lineHeight: 1 }}>+{xp} XP</div>
              <div style={{ fontSize: 12, color: 'var(--text2)', marginTop: 4 }}>
                {perfect ? '🌟 Perfect session — no distractions!' : distractions <= 2 ? '⭐ Good focus!' : '📈 Keep improving!'}
              </div>
            </div>
            <div style={{ fontSize: 48 }}>🏆</div>
          </div>

          {/* Action buttons */}
          <div style={{ display: 'flex', gap: 10, width: '100%' }}>
            <button className="btn-primary" style={{ flex: 1, justifyContent: 'center', padding: '13px 20px', fontSize: 15, fontWeight: 800 }}
              onClick={handleReset}>
              ▶ Start Another Session
            </button>
            <button className="btn-ghost" style={{ padding: '13px 18px', fontSize: 14 }}
              onClick={handleReset}>
              ← Back
            </button>
          </div>
        </div>
      </div>
    )
  }

  return null
}
