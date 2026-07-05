import { useState } from 'react'
import '../pages/Pages.css'
import { useAppContext } from '../context/AppContext'
import { quizService } from '../services/quizService'

/* ══════════════════════════════════════════════════════════════
   NOTES TO QUIZ
   Convert pasted notes into MCQs, flashcards, or short questions.
   Requires GEMINI_API_KEY on the backend.
══════════════════════════════════════════════════════════════ */

const TYPES = [
  { id: 'mcq',       label: 'MCQs',          emoji: '🔵', desc: 'Multiple choice questions (4 options)' },
  { id: 'flashcard', label: 'Flashcards',     emoji: '🃏', desc: 'Front/back cards for term revision' },
  { id: 'short',     label: 'Short Questions',emoji: '✏️',  desc: '1-2 sentence answer questions' },
]

/* ── MCQ component ─────────────────────────────────────────── */
function MCQItem({ item, idx, userAnswer, onAnswer }) {
  const isAnswered = userAnswer !== undefined
  return (
    <div style={{ background: 'var(--surface)', borderRadius: 10, padding: '14px 16px', marginBottom: 10 }}>
      <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text)', marginBottom: 10 }}>
        {idx + 1}. {item.q}
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        {(item.options || []).map((opt, oi) => {
          let bg = 'transparent', bc = 'var(--border)', col = 'var(--text2)'
          if (isAnswered) {
            if (opt === item.answer) { bg = 'rgba(20,214,184,.12)'; bc = 'rgba(20,214,184,.4)'; col = 'var(--teal)' }
            else if (opt === userAnswer && opt !== item.answer) { bg = 'rgba(255,91,91,.1)'; bc = 'rgba(255,91,91,.3)'; col = 'var(--red)' }
          }
          if (!isAnswered && opt === userAnswer) { bg = 'rgba(20,214,184,.06)'; bc = 'rgba(20,214,184,.3)' }
          return (
            <button key={oi} onClick={() => !isAnswered && onAnswer(idx, opt)}
              style={{ padding: '8px 12px', borderRadius: 8, border: `1px solid ${bc}`, background: bg, color: col, textAlign: 'left', fontSize: 12, cursor: isAnswered ? 'default' : 'pointer', transition: 'all .2s' }}>
              {String.fromCharCode(65 + oi)}. {opt}
            </button>
          )
        })}
      </div>
      {isAnswered && (
        <div style={{ marginTop: 8, fontSize: 11, color: userAnswer === item.answer ? 'var(--teal)' : 'var(--red)' }}>
          {userAnswer === item.answer ? '✓ Correct!' : `✗ Correct: ${item.answer}`}
        </div>
      )}
    </div>
  )
}

/* ── Flashcard component ─────────────────────────────────────── */
function FlashCard({ item, idx }) {
  const [flipped, setFlipped] = useState(false)
  return (
    <div onClick={() => setFlipped(f => !f)}
      style={{ cursor: 'pointer', background: flipped ? 'rgba(20,214,184,.08)' : 'var(--surface)', border: `1px solid ${flipped ? 'rgba(20,214,184,.3)' : 'var(--border)'}`, borderRadius: 12, padding: '20px 18px', minHeight: 100, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', textAlign: 'center', transition: 'all .25s', userSelect: 'none' }}>
      <div style={{ fontSize: 10, color: 'var(--text3)', marginBottom: 8 }}>{flipped ? 'ANSWER' : `CARD ${idx + 1} — click to flip`}</div>
      <div style={{ fontSize: 14, fontWeight: flipped ? 400 : 700, color: flipped ? 'var(--teal)' : 'var(--text)', lineHeight: 1.5 }}>
        {flipped ? item.back : item.front}
      </div>
    </div>
  )
}

/* ── Short question component ──────────────────────────────── */
function ShortQItem({ item, idx }) {
  const [show, setShow] = useState(false)
  return (
    <div style={{ background: 'var(--surface)', borderRadius: 10, padding: '14px 16px', marginBottom: 10 }}>
      <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text)', marginBottom: 10 }}>{idx + 1}. {item.q}</div>
      {show ? (
        <div style={{ fontSize: 12, color: 'var(--teal)', lineHeight: 1.6, borderTop: '1px solid var(--border)', paddingTop: 8 }}>{item.a}</div>
      ) : (
        <button className="btn-ghost" style={{ fontSize: 11, padding: '4px 10px' }} onClick={() => setShow(true)}>Show Answer</button>
      )}
    </div>
  )
}

/* ══════════════════════════════════════════════════════════════ */
export default function NotesToQuizPage() {
  const { state } = useAppContext()

  const [notes,      setNotes]      = useState('')
  const [quizType,   setQuizType]   = useState('mcq')
  const [quizTitle,  setQuizTitle]  = useState('My Quiz')
  const [items,      setItems]      = useState([])
  const [loading,    setLoading]    = useState(false)
  const [error,      setError]      = useState(null)
  const [generated,  setGenerated]  = useState(false)
  const [answers,    setAnswers]    = useState({}) // for MCQ practice
  const [saved,      setSaved]      = useState(false)
  const [savedQuizzes, setSavedQuizzes] = useState([])

  const score = Object.keys(answers).length > 0
    ? Math.round((Object.values(answers).filter((a, i) => a === items[+i]?.answer).length / items.length) * 100)
    : null

  const generate = async () => {
    if (notes.trim().length < 20) return setError('Please paste at least 20 characters of notes.')
    setLoading(true); setError(null); setGenerated(false); setItems([]); setAnswers({}); setSaved(false)
    try {
      const result = await quizService.generate(notes, quizType, quizTitle)
      setItems(result.items || [])
      setGenerated(true)
    } catch (e) {
      if (e.notConfigured) {
        setError('Gemini API not configured on the backend. Add GEMINI_API_KEY to backend/.env to enable quiz generation.')
      } else {
        setError(`Failed to generate quiz: ${e.message}`)
      }
    } finally {
      setLoading(false)
    }
  }

  const saveQuiz = async () => {
    try {
      await quizService.save({ title: quizTitle, type: quizType, items })
      setSaved(true)
    } catch {
      // Offline save to context — state update for local persistence
    }
  }

  return (
    <div className="pg-wrap">
      <div className="pg-header">
        <div>
          <h1 className="pg-title">🧪 Notes <span className="gradient-text">to Quiz</span></h1>
          <p className="pg-sub">Paste your notes and convert them into revision questions instantly.</p>
        </div>
      </div>

      <div className="pg-grid-2">
        {/* Left: input panel */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="pg-card">
            <div className="pg-card-header"><span className="pg-card-title">📋 Quiz Title</span></div>
            <input type="text" className="form-input" style={{ width: '100%', padding: '9px 12px', fontSize: 13 }}
              placeholder="e.g. Physics Chapter 3 Quiz"
              value={quizTitle}
              onChange={e => setQuizTitle(e.target.value)} />
          </div>

          <div className="pg-card">
            <div className="pg-card-header"><span className="pg-card-title">🔵 Output Type</span></div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {TYPES.map(t => (
                <button key={t.id} onClick={() => setQuizType(t.id)}
                  style={{ padding: '10px 14px', borderRadius: 10, border: '1px solid', cursor: 'pointer', textAlign: 'left',
                    background: quizType === t.id ? 'rgba(20,214,184,.08)' : 'var(--surface)',
                    borderColor: quizType === t.id ? 'rgba(20,214,184,.35)' : 'var(--border)',
                  }}>
                  <div style={{ fontSize: 13, fontWeight: 700, color: quizType === t.id ? 'var(--teal)' : 'var(--text)', marginBottom: 2 }}>{t.emoji} {t.label}</div>
                  <div style={{ fontSize: 11, color: 'var(--text3)' }}>{t.desc}</div>
                </button>
              ))}
            </div>
          </div>

          <div className="pg-card">
            <div className="pg-card-header"><span className="pg-card-title">📝 Paste Your Notes</span></div>
            <textarea style={{ width: '100%', minHeight: 200, background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 8, padding: '12px', fontSize: 12, color: 'var(--text)', resize: 'vertical', outline: 'none', fontFamily: 'inherit', lineHeight: 1.6 }}
              placeholder="Paste your notes, chapter summaries, definitions, or any study material here...&#10;&#10;The AI will analyze the content and generate relevant questions."
              value={notes}
              onChange={e => setNotes(e.target.value)} />
            <div style={{ fontSize: 10, color: 'var(--text3)', marginTop: 4 }}>{notes.length} characters</div>
          </div>

          {error && (
            <div style={{ background: error.includes('not configured') ? 'rgba(240,200,74,.08)' : 'rgba(255,91,91,.08)', border: `1px solid ${error.includes('not configured') ? 'rgba(240,200,74,.2)' : 'rgba(255,91,91,.2)'}`, borderRadius: 10, padding: '12px 14px', fontSize: 12 }}>
              <div style={{ fontWeight: 700, color: error.includes('not configured') ? 'var(--gold)' : 'var(--red)', marginBottom: 4 }}>
                {error.includes('not configured') ? '⚙️ API Not Configured' : '❌ Generation Failed'}
              </div>
              <div style={{ color: 'var(--text2)', lineHeight: 1.6 }}>{error}</div>
            </div>
          )}

          <button className="btn-primary" style={{ width: '100%', justifyContent: 'center' }} onClick={generate} disabled={loading}>
            {loading ? '⏳ Analyzing notes...' : `✨ Generate ${TYPES.find(t => t.id === quizType)?.label}`}
          </button>
        </div>

        {/* Right: generated quiz */}
        <div>
          {!generated ? (
            <div className="pg-card" style={{ textAlign: 'center', padding: '50px 20px', color: 'var(--text3)' }}>
              <div style={{ fontSize: 48, marginBottom: 14 }}>🧪</div>
              <div style={{ fontSize: 14, color: 'var(--text2)', marginBottom: 8 }}>No quiz generated yet</div>
              <div style={{ fontSize: 12, lineHeight: 1.7 }}>Paste your notes and click Generate.<br />Requires Gemini AI key on the backend.</div>
            </div>
          ) : (
            <div className="pg-card">
              <div className="pg-card-header">
                <span className="pg-card-title">{quizTitle}</span>
                <div style={{ display: 'flex', gap: 8 }}>
                  {quizType === 'mcq' && items.length > 0 && score !== null && (
                    <span className="chip chip-teal" style={{ fontSize: 11 }}>Score: {score}%</span>
                  )}
                  <button className="btn-ghost" style={{ fontSize: 11, padding: '4px 10px' }} onClick={saveQuiz} disabled={saved}>
                    {saved ? '✓ Saved' : '💾 Save Quiz'}
                  </button>
                </div>
              </div>

              <div style={{ fontSize: 11, color: 'var(--text3)', marginBottom: 12 }}>
                {items.length} {TYPES.find(t => t.id === quizType)?.label} generated
                {quizType === 'mcq' && ' — click options to answer'}
                {quizType === 'flashcard' && ' — click cards to flip'}
              </div>

              <div style={{ maxHeight: 600, overflowY: 'auto' }}>
                {quizType === 'mcq' && items.map((item, i) => (
                  <MCQItem key={i} item={item} idx={i} userAnswer={answers[i]} onAnswer={(idx, ans) => setAnswers(a => ({ ...a, [idx]: ans }))} />
                ))}
                {quizType === 'flashcard' && (
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                    {items.map((item, i) => <FlashCard key={i} item={item} idx={i} />)}
                  </div>
                )}
                {quizType === 'short' && items.map((item, i) => <ShortQItem key={i} item={item} idx={i} />)}
              </div>

              {/* MCQ score summary */}
              {quizType === 'mcq' && Object.keys(answers).length === items.length && items.length > 0 && (
                <div style={{ marginTop: 16, padding: '14px 16px', background: score >= 70 ? 'rgba(20,214,184,.1)' : 'rgba(255,150,50,.1)', border: `1px solid ${score >= 70 ? 'rgba(20,214,184,.25)' : 'rgba(255,150,50,.25)'}`, borderRadius: 10, textAlign: 'center' }}>
                  <div style={{ fontSize: 22, fontWeight: 900, color: score >= 70 ? 'var(--teal)' : 'var(--gold)', marginBottom: 4 }}>{score}%</div>
                  <div style={{ fontSize: 12, color: 'var(--text2)' }}>
                    {score >= 80 ? '🎉 Excellent work!' : score >= 60 ? '✅ Good effort — review the wrong ones.' : '📚 Keep studying and retry!'}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
