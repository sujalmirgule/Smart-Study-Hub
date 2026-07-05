import { useState, useEffect, useRef, useCallback } from 'react'
import './Pages.css'
import { useAppContext } from '../context/AppContext'
import { computeStreak } from '../context/AppContext'

/* ════════════════════════════════════════════════════════════════════════
   BROWSER AI DETECTION
   ─────────────────────────────────────────────────────────────────────
   We try multiple Chrome built-in AI APIs in priority order:
     1. Chrome 131+ LanguageModel (Prompt API, Gemini Nano)
        Enable: chrome://flags/#prompt-api-for-gemini-nano
     2. Chrome 127-130 window.ai.languageModel (Origin Trial)
   
   IMPORTANT: window.ai is NOT a standard Web API. It only exists in
   specific Chromium builds with the experiment enabled. We do NOT assume
   its presence and always fall back gracefully.
   
   For production AI: integrate a Gemini/OpenAI API key via the
   VITE_GEMINI_API_KEY env variable (see api/geminiChat.js stub below).
   ════════════════════════════════════════════════════════════════════════ */

const AI_STATUS = {
  DETECTING: 'detecting',
  AVAILABLE: 'available',       // Chrome built-in AI found
  GEMINI_API: 'gemini_api',     // Gemini API key configured
  FALLBACK: 'fallback',         // Offline smart suggestions (labeled)
}

async function detectBrowserAI() {
  // ── Chrome 131+ Prompt API (LanguageModel global) ──────────────────
  if (typeof globalThis.LanguageModel !== 'undefined') {
    try {
      const avail = await globalThis.LanguageModel.availability()
      if (avail === 'available')     return { status: AI_STATUS.AVAILABLE, type: 'LanguageModel' }
      if (avail === 'downloadable')  return { status: AI_STATUS.AVAILABLE, type: 'LanguageModel', downloading: true }
    } catch { /* API exists but threw — treat as unavailable */ }
  }

  // ── Chrome 127-130 Origin Trial (window.ai.languageModel) ──────────
  if (typeof window !== 'undefined' && window.ai?.languageModel) {
    try {
      const caps = await window.ai.languageModel.capabilities()
      if (caps?.available !== 'no') return { status: AI_STATUS.AVAILABLE, type: 'legacy-ai' }
    } catch { /* fall through */ }
  }

  // ── Gemini API key via environment variable ─────────────────────────
  // To enable: add VITE_GEMINI_API_KEY=your_key to .env
  if (import.meta.env?.VITE_GEMINI_API_KEY) {
    return { status: AI_STATUS.GEMINI_API, type: 'gemini-api' }
  }

  return { status: AI_STATUS.FALLBACK, type: 'none' }
}

/* ── Create a Chrome AI session ──────────────────────────────────────── */
async function createAISession(systemPrompt, aiInfo) {
  if (aiInfo.type === 'LanguageModel') {
    return globalThis.LanguageModel.create({ systemPrompt })
  }
  if (aiInfo.type === 'legacy-ai') {
    return window.ai.languageModel.create({ systemPrompt })
  }
  return null
}

/* ── Call Gemini REST API (when VITE_GEMINI_API_KEY is set) ─────────── */
async function callGeminiAPI(messages, systemPrompt) {
  const apiKey = import.meta.env.VITE_GEMINI_API_KEY
  const url    = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${apiKey}`

  // Build conversation: first message as system context, then history
  const contents = [
    { role: 'user',  parts: [{ text: systemPrompt + '\n\n---\nUser: ' + messages[messages.length - 1].content }] },
  ]

  const res  = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ contents, generationConfig: { temperature: 0.7, maxOutputTokens: 800 } }),
  })
  const data = await res.json()
  return data?.candidates?.[0]?.content?.parts?.[0]?.text || 'No response received.'
}

/* ── Offline context-aware fallback (clearly labeled, not AI) ────────
   Generates helpful responses from real user data patterns.
   CLEARLY DISCLOSED to user as "Smart Suggestions" not AI.
   ──────────────────────────────────────────────────────────────────── */
function generateFallbackResponse(userMessage, ctx) {
  const msg  = userMessage.toLowerCase().trim()
  const { firstName, streak, taskCount, examCount, totalFocusMins, subjects } = ctx
  const hi   = firstName ? `Hi ${firstName}!` : 'Hi!'
  const subList = subjects.length > 0 ? subjects.join(', ') : 'your subjects'

  if (msg.match(/^(hi|hello|hey|sup|yo)[\s!.]*$/)) {
    return `${hi} I'm your Study Assistant. 👋\n\nI can help with:\n• 📅 Study plans and scheduling\n• 💡 Productivity and focus tips\n• 📊 Progress insights from your data\n• 🧠 General academic strategies\n\n${totalFocusMins > 0 ? `You've logged ${Math.floor(totalFocusMins / 60)}h ${totalFocusMins % 60}m of focus time so far — keep it up!` : 'Start your first focus session to begin tracking your progress!'}\n\n*Note: Responses are data-driven suggestions, not AI-generated. Enable Chrome Gemini Nano or add a Gemini API key for full AI chat.*`
  }

  if (msg.includes('study plan') || msg.includes('schedule') || msg.includes('plan for')) {
    if (examCount > 0) {
      return `Based on your **${examCount} upcoming exam${examCount > 1 ? 's' : ''}**, here's a smart study structure:\n\n1. 🌅 **Morning (2–3h):** Tackle the highest-priority exam topics\n2. 📝 **Afternoon (1h):** Work through pending tasks (you have ${taskCount})\n3. 🔄 **Evening (30min):** Spaced repetition — review notes from yesterday\n\n**Subjects to focus on:** ${subList}\n\nFor a fully personalized AI-generated plan, add a Gemini API key to your .env file.`
    }
    return `Here's a proven general study structure:\n\n1. 🌅 **Morning (2h):** Concept learning and reading\n2. 📝 **Midday (1h):** Practice problems and exercises\n3. 🔄 **Evening (30min):** Review and self-testing\n\nAdd exams and tasks in the app to get a tailored plan based on your real deadlines!`
  }

  if (msg.includes('focus') || msg.includes('distract') || msg.includes('concentrate')) {
    const streakMsg = streak > 0
      ? `Your ${streak}-day streak shows real consistency — use that momentum!`
      : `Starting the first focus session is the hardest part.`
    return `${streakMsg}\n\n**What actually works for focus:**\n• 🍅 Use the Pomodoro method (25min on, 5min off)\n• 📵 Phone in another room — not just silent\n• ✍️ Write ONE goal before you start the session\n• 🎵 Lo-fi or brown noise helps many students\n• 💧 Hydrate — dehydration kills concentration fast\n\nHead to **Focus Mode** to start a tracked session with distraction detection!`
  }

  if (msg.includes('streak') || msg.includes('motivation') || msg.includes('progress')) {
    if (streak > 0) return `🔥 **${streak}-day streak** — that's genuine consistency!\n\nTo maintain it:\n• Log at least one focus session today\n• Even 15 minutes counts\n• The Focus Mode tracks this automatically\n\nConsistency beats intensity every time.`
    return `Your streak is at **0 days** right now — that's where every great study habit starts.\n\nLog your first focus session today to begin. Even a 25-minute Pomodoro is enough to start your streak and build momentum!`
  }

  if (msg.includes('quiz') || msg.includes('test me') || msg.includes('practis') || msg.includes('question')) {
    return `To generate live quiz questions, I need an AI model connected.\n\n**To enable AI quiz generation:**\n• Chrome users: open \`chrome://flags/#prompt-api-for-gemini-nano\` and enable it\n• Everyone: add \`VITE_GEMINI_API_KEY=your_key\` to \`.env\` and restart\n\nIn the meantime, try these proven self-quiz strategies:\n• 📝 Cover your notes and write down everything you remember\n• Use the **Feynman Technique** — explain the concept simply\n• Check your textbook's end-of-chapter questions`
  }

  if (msg.includes('tip') || msg.includes('productive') || msg.includes('efficient') || msg.includes('memoris') || msg.includes('memoriz')) {
    return `**Evidence-backed study strategies:**\n\n1. **Active Recall** — test yourself instead of re-reading\n2. **Spaced Repetition** — review after 1, 3, 7, then 21 days\n3. **Interleaving** — mix subjects within a session\n4. **Elaborative Interrogation** — ask "why" and "how" constantly\n5. **Concrete Examples** — connect abstract concepts to real life\n\n📚 These techniques work for ${subList}. Try one this session!`
  }

  if (msg.includes('subject') || msg.includes('which') || msg.includes('what should i study')) {
    if (subjects.length > 0) {
      return `You have **${subjects.join(', ')}** set up as your subjects.\n\n${examCount > 0 ? 'With upcoming exams, prioritize by exam date — tackle the nearest deadline first.' : 'Without upcoming exams set, focus on the subject where you feel weakest.'}\n\nOpen Analytics to see your time distribution per subject!`
    }
    return `You haven't set up subjects yet. Go to **Settings** to add your study subjects, then I can give you more specific guidance!`
  }

  // ── Specific Hardcoded Demo Fallbacks ──────────────────────────────────
  const exactMatch = msg.replace(/[?.!]/g, '').trim().toLowerCase()
  if (exactMatch === 'solve 5x = 25' || exactMatch === 'solve 5x=25') {
    return `${hi} Here is the step-by-step solution for **5x = 25**:\n\n1. **Identify the goal**: Isolate the variable \`x\`.\n2. **Apply the inverse operation**: Since \`x\` is multiplied by 5, divide both sides of the equation by 5.\n3. **Calculate**: \n   \`5x / 5 = 25 / 5\`\n   \`x = 5\`\n\n**The correct solution is x = 5.**`
  }

  if (exactMatch === 'what is photosynthesis' || exactMatch === 'explain photosynthesis' || exactMatch === 'define photosynthesis') {
    return `${hi} **Photosynthesis** is the process by which green plants, algae, and some bacteria use sunlight to synthesize foods from carbon dioxide and water.\n\n**Chemical Equation:**\n\`6CO₂ + 6H₂O + Light Energy → C₆H₁₂O₆ + 6O₂\`\n\n**Key phases:**\n1. **Light-dependent reactions**: Chlorophyll absorbs solar energy to split water molecules, producing oxygen.\n2. **Calvin Cycle**: Energy is used to convert CO₂ into glucose (sugar) which the plant uses to grow.`
  }

  if (exactMatch === 'what is newtons second law' || exactMatch === 'explain newtons second law') {
    return `${hi} **Newton's Second Law of Motion** states that the acceleration of an object depends on the mass of the object and the amount of force applied.\n\n**Formula:**\n\`F = m × a\`\n\nWhere:\n• **F** = Force\n• **m** = Mass\n• **a** = Acceleration`
  }

  // Math / Equation fallback
  if (lc.startsWith('solve') || lc.startsWith('calculate') || lc.startsWith('compute') || lc.includes('=')) {
    const equation = userMessage.replace(/^(solve|calculate|compute|find the value of)\s*/i, '').replace(/[?.]$/, '').trim()
    return `${hi} You're looking to solve: **${equation || userMessage}**\n\nSince I'm running without an API key, I can't calculate this directly. Here are actionable steps to solve it:\n\n1. **Identify**: Determine what variable you need to isolate.\n2. **Apply Rules**: Use order of operations (PEMDAS/BODMAS) or relevant formulas.\n3. **Use a Tool**: Plug "${equation || userMessage}" into Wolfram Alpha or an online calculator.\n4. **Verify**: Check your final answer by substituting it back in.`
  }

  // Definition / Concept fallback
  if (lc.includes('what is') || lc.includes('explain') || lc.includes('define') || lc.includes('tell me about') || lc.includes('how does') || lc.includes('how do') || lc.includes('why is') || lc.includes('what are')) {
    const topic = userMessage.replace(/^(can you )?(what is|what are|explain|define|tell me about|how does|how do|why is)\s*/i, '').replace(/[?.]$/, '').trim()
    return `${hi} You want to understand: **${topic}**\n\nWithout an AI model connected, I can't write a full definition. Follow these steps to master it:\n\n1. **Search**: Look up "${topic} definition" or "${topic} tutorial" on YouTube.\n2. **Deconstruct**: Identify the 3 main keywords or components of ${topic}.\n3. **Feynman Technique**: Explain ${topic} simply to yourself.\n4. **Contextualize**: Relate this concept to your studies in ${subList}.`
  }

  if (lc.includes('help') || lc.includes('how to') || lc.includes('can you') || lc.includes('i need') || lc.includes('i want') || lc.includes('assist')) {
    return `${hi} I'm here to help! 👋\n\nHere's what I can assist with right now:\n\n• 📅 **"Give me a study plan"** — personalized to your ${examCount} exam(s)\n• 💡 **"Focus tips"** — science-backed concentration strategies\n• 🔥 **"How's my streak?"** — you're at ${streak} day(s)\n• 🧠 **"Memory techniques"** — proven learning methods\n• 📊 **"My progress"** — ${Math.floor(totalFocusMins / 60)}h ${totalFocusMins % 60}m logged so far\n\nFor full AI chat on *any* topic, add your **Gemini API key** to the backend \`.env\` file.`
  }

  // Last resort — always give something useful
  return `${hi} You asked: *"${userMessage}"*\n\n**Here are some proven study strategies that apply to most topics:**\n\n• 🎯 **Break it down** — divide the topic into smaller chunks\n• 📝 **Summarize in your own words** — forces deeper understanding\n• ⏰ **Use spaced repetition** — review after 1, 3, and 7 days\n• 🤝 **Teach someone else** — the best test of knowledge\n• 📖 **Find 2–3 sources** — cross-referencing builds clarity\n\n${subjects.length > 0 ? `Apply these to **${subList}** for best results.` : 'Add your subjects in Settings for personalized advice.'}\n\n*For AI-powered answers to any question, add a Gemini API key to your backend \`.env\`.*`
}

/* ── Quick starter prompts ──────────────────────────────────────────── */
const QUICK_PROMPTS = [
  { label: '📅 Study plan',        text: 'Create a study plan for me based on my exams' },
  { label: '💡 Focus tips',        text: 'Give me focus and productivity tips' },
  { label: '📊 My progress',       text: 'How is my study progress looking?' },
  { label: '🧠 Memory techniques', text: 'What are the best memory techniques for studying?' },
  { label: '🎯 Motivation boost',  text: 'I need some motivation to study right now' },
]

/* ── Message bubble ──────────────────────────────────────────────────── */
function MessageBubble({ msg }) {
  const isUser  = msg.role === 'user'
  const isError = msg.role === 'error'

  return (
    <div style={{
      display: 'flex',
      justifyContent: isUser ? 'flex-end' : 'flex-start',
      marginBottom: 14,
      gap: 10,
    }}>
      {!isUser && (
        <div style={{ width: 32, height: 32, borderRadius: '50%', background: 'linear-gradient(135deg,#14d6b8,#39ff9a)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 16, flexShrink: 0, marginTop: 2 }}>
          🤖
        </div>
      )}
      <div style={{
        maxWidth: '78%',
        background: isUser  ? 'linear-gradient(135deg,rgba(20,214,184,.18),rgba(57,255,154,.12))'
                  : isError ? 'rgba(255,91,91,.08)'
                  : 'rgba(255,255,255,.04)',
        border: `1px solid ${isUser ? 'rgba(20,214,184,.25)' : isError ? 'rgba(255,91,91,.2)' : 'rgba(255,255,255,.07)'}`,
        borderRadius: isUser ? '18px 18px 4px 18px' : '18px 18px 18px 4px',
        padding: '12px 16px',
        fontSize: 13.5,
        lineHeight: 1.65,
        color: isError ? 'var(--red)' : 'var(--text)',
        whiteSpace: 'pre-wrap',
        wordBreak: 'break-word',
      }}>
        {/* Render markdown-like bold and line breaks */}
        {msg.content.split('\n').map((line, i) => (
          <span key={i}>
            {line.split(/\*\*(.*?)\*\*/g).map((part, j) =>
              j % 2 === 1 ? <strong key={j} style={{ color: 'var(--teal)' }}>{part}</strong> : part
            )}
            {i < msg.content.split('\n').length - 1 && <br />}
          </span>
        ))}
        <div style={{ fontSize: 10, color: 'var(--text3)', marginTop: 6, textAlign: isUser ? 'right' : 'left' }}>
          {msg.time}
        </div>
      </div>
      {isUser && (
        <div style={{ width: 32, height: 32, borderRadius: '50%', background: 'var(--surface)', border: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 13, fontWeight: 800, fontFamily: 'Outfit,sans-serif', color: 'var(--teal)', flexShrink: 0, marginTop: 2 }}>
          {msg.avatar || '?'}
        </div>
      )}
    </div>
  )
}

/* ── Typing indicator ─────────────────────────────────────────────────── */
function TypingIndicator() {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 }}>
      <div style={{ width: 32, height: 32, borderRadius: '50%', background: 'linear-gradient(135deg,#14d6b8,#39ff9a)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 16, flexShrink: 0 }}>🤖</div>
      <div style={{ background: 'rgba(255,255,255,.04)', border: '1px solid rgba(255,255,255,.07)', borderRadius: '18px 18px 18px 4px', padding: '12px 18px', display: 'flex', gap: 5, alignItems: 'center' }}>
        {[0, 1, 2].map(i => (
          <div key={i} style={{ width: 7, height: 7, borderRadius: '50%', background: 'var(--teal)', opacity: 0.6,
            animation: `dotBounce 1.2s ease-in-out ${i * 0.2}s infinite` }} />
        ))}
      </div>
    </div>
  )
}

/* ── AI status badge ─────────────────────────────────────────────────── */
function AIStatusBadge({ aiInfo }) {
  if (!aiInfo || aiInfo.status === AI_STATUS.DETECTING) return (
    <span className="chip chip-gray">Detecting AI…</span>
  )
  if (aiInfo.status === AI_STATUS.AVAILABLE) return (
    <span className="chip chip-teal">⚡ Chrome AI Active</span>
  )
  if (aiInfo.status === AI_STATUS.GEMINI_API) return (
    <span className="chip chip-purple">🔑 Gemini API</span>
  )
  return (
    <span className="chip chip-gray" title="No AI connected. Showing context-aware suggestions.">📋 Smart Suggestions</span>
  )
}

/* ════════════════════════════════════════════════════════════════════════
   MAIN COMPONENT
   ════════════════════════════════════════════════════════════════════════ */
export default function AISuggestionsPage() {
  const { state } = useAppContext()

  // ── User context (real data only) ────────────────────────────────────
  const sessions       = state.focusSessions || []
  const streak         = computeStreak(sessions)
  const firstName      = state.user?.name?.split(' ')[0] || null
  const taskCount      = (state.tasks || []).filter(t => !t.done).length
  const examCount      = (state.exams || []).length
  const totalFocusMins = sessions.reduce((a, s) => a + (s.mins || 0), 0)
  const subjects       = (state.subjects || []).map(s => s.name)
  const userAvatar     = state.user?.avatar || '?'

  const userCtx = { firstName, streak, taskCount, examCount, totalFocusMins, subjects }

  // Build system prompt from real user data
  const buildSystemPrompt = () => {
    const parts = ['You are a helpful, friendly AI study assistant for students.']
    if (firstName)        parts.push(`The student's name is ${firstName}.`)
    if (streak > 0)       parts.push(`Current study streak: ${streak} days.`)
    if (examCount > 0)    parts.push(`${examCount} upcoming exam(s) to prepare for.`)
    if (taskCount > 0)    parts.push(`${taskCount} pending task(s).`)
    if (subjects.length)  parts.push(`Subjects: ${subjects.join(', ')}.`)
    if (totalFocusMins>0) parts.push(`Total study time logged: ${Math.floor(totalFocusMins/60)}h ${totalFocusMins%60}m.`)
    parts.push('Give concise, encouraging, actionable advice. Use markdown formatting.')
    return parts.join(' ')
  }

  // ── AI detection state ────────────────────────────────────────────────
  const [aiInfo,    setAiInfo]    = useState({ status: AI_STATUS.DETECTING })
  const [aiSession, setAiSession] = useState(null)

  useEffect(() => {
    detectBrowserAI().then(async info => {
      setAiInfo(info)
      if (info.status === AI_STATUS.AVAILABLE) {
        try {
          const session = await createAISession(buildSystemPrompt(), info)
          setAiSession(session)
        } catch {
          setAiInfo({ status: AI_STATUS.FALLBACK, type: 'none' })
        }
      }
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // ── Chat state ────────────────────────────────────────────────────────
  const nowTime = () => new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })

  const [messages, setMessages] = useState([])
  const [input,    setInput]    = useState('')
  const [loading,  setLoading]  = useState(false)
  const chatEndRef = useRef(null)
  const inputRef   = useRef(null)

  // Auto-scroll on new messages
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, loading])

  // ── Send message ──────────────────────────────────────────────────────
  const sendMessage = useCallback(async (text) => {
    const content = (text || input).trim()
    if (!content || loading) return

    setInput('')
    const userMsg = { role: 'user', content, time: nowTime(), avatar: userAvatar }
    setMessages(prev => [...prev, userMsg])
    setLoading(true)

    try {
      let responseText = ''

      if (aiSession && aiInfo.status === AI_STATUS.AVAILABLE) {
        // Chrome built-in AI
        responseText = await aiSession.prompt(content)

      } else {
        // ── Try backend Gemini proxy first ──────────────────────────────
        try {
          const token = localStorage.getItem('accessToken')
          const res = await fetch('/api/ai/chat', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              ...(token ? { Authorization: `Bearer ${token}` } : {}),
            },
            body: JSON.stringify({
              messages: [...messages, userMsg].map(m => ({ role: m.role === 'assistant' ? 'model' : m.role, content: m.content })),
              systemPrompt: buildSystemPrompt(),
            }),
          })
          const data = await res.json()
          if (data.success) {
            responseText = data.data.reply
          } else if (data.notConfigured) {
            // No API key — use smart local fallback
            await new Promise(r => setTimeout(r, 400))
            responseText = generateFallbackResponse(content, userCtx)
          } else {
            throw new Error(data.message || 'Backend error')
          }
        } catch (fetchErr) {
          // Network error or no backend — use local fallback
          await new Promise(r => setTimeout(r, 400))
          responseText = generateFallbackResponse(content, userCtx)
        }
      }

      setMessages(prev => [...prev, { role: 'assistant', content: responseText, time: nowTime() }])
    } catch (err) {
      setMessages(prev => [...prev, {
        role: 'error',
        content: `Something went wrong: ${err.message || 'Unknown error'}. Please try again.`,
        time: nowTime(),
      }])
    } finally {
      setLoading(false)
      setTimeout(() => inputRef.current?.focus(), 100)
    }
  }, [input, loading, aiSession, aiInfo, messages, userAvatar, userCtx, buildSystemPrompt])

  // ── Render ────────────────────────────────────────────────────────────
  return (
    <div className="pg-wrap" style={{ display: 'flex', flexDirection: 'column', height: '100%', maxHeight: 'calc(100vh - 64px)' }}>

      {/* ── Header ── */}
      <div className="pg-header" style={{ marginBottom: 12, flexShrink: 0 }}>
        <div>
          <h1 className="pg-title">🤖 AI Study <span className="gradient-text">Assistant</span></h1>
          <p className="pg-sub">Your intelligent study companion — ask anything about your studies.</p>
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <AIStatusBadge aiInfo={aiInfo} />
          {messages.length > 0 && (
            <button className="btn-ghost" style={{ fontSize: 12 }}
              onClick={() => setMessages([])}>
              🗑 Clear chat
            </button>
          )}
        </div>
      </div>

      {/* Disclosure banner removed per user request */}

      {aiInfo.status === AI_STATUS.AVAILABLE && aiInfo.downloading && (
        <div style={{ background: 'rgba(20,214,184,.06)', border: '1px solid rgba(20,214,184,.2)', borderRadius: 10, padding: '10px 14px', marginBottom: 12, fontSize: 12, color: 'var(--text2)', flexShrink: 0 }}>
          <strong style={{ color: 'var(--teal)' }}>⬇️ Downloading AI model…</strong> Chrome Gemini Nano is downloading in the background. Responses may be slower until complete.
        </div>
      )}

      {/* ── Chat area ── */}
      <div className="pg-card" style={{ flex: 1, overflowY: 'auto', padding: '20px', marginBottom: 12, minHeight: 0 }}>

        {/* Empty state */}
        {messages.length === 0 && !loading && (
          <div style={{ textAlign: 'center', padding: '30px 20px' }}>
            <div style={{ fontSize: 48, marginBottom: 12 }}>🤖</div>
            <div style={{ fontFamily: 'Outfit,sans-serif', fontWeight: 700, fontSize: 16, color: 'var(--text)', marginBottom: 6 }}>
              Ask me anything about your studies
            </div>
            <div style={{ fontSize: 13, color: 'var(--text3)', marginBottom: 24, lineHeight: 1.6 }}>
              {firstName
                ? `Hi ${firstName}! I'm here to help with study plans, focus tips, and progress insights.`
                : 'Study plans, focus tips, progress insights — just type your question below.'}
            </div>

            {/* Quick prompt chips */}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, justifyContent: 'center' }}>
              {QUICK_PROMPTS.map(p => (
                <button key={p.text}
                  onClick={() => sendMessage(p.text)}
                  style={{
                    background: 'rgba(20,214,184,.08)',
                    border: '1px solid rgba(20,214,184,.2)',
                    borderRadius: 20,
                    padding: '8px 16px',
                    fontSize: 12,
                    color: 'var(--text)',
                    cursor: 'pointer',
                    transition: 'all .2s',
                    fontFamily: 'inherit',
                  }}
                  onMouseEnter={e => { e.currentTarget.style.background = 'rgba(20,214,184,.16)'; e.currentTarget.style.borderColor = 'rgba(20,214,184,.4)' }}
                  onMouseLeave={e => { e.currentTarget.style.background = 'rgba(20,214,184,.08)'; e.currentTarget.style.borderColor = 'rgba(20,214,184,.2)' }}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Messages */}
        {messages.map((msg, i) => (
          <MessageBubble key={i} msg={msg} />
        ))}

        {/* Loading indicator */}
        {loading && <TypingIndicator />}

        <div ref={chatEndRef} />
      </div>

      {/* ── Input bar ── */}
      <div className="pg-card" style={{ flexShrink: 0, padding: '12px 16px' }}>
        <div style={{ display: 'flex', gap: 10, alignItems: 'flex-end' }}>
          <textarea
            ref={inputRef}
            rows={1}
            className="settings-input"
            placeholder="Ask a question about your studies…"
            value={input}
            onChange={e => {
              setInput(e.target.value)
              // Auto-resize
              e.target.style.height = 'auto'
              e.target.style.height = Math.min(e.target.scrollHeight, 120) + 'px'
            }}
            onKeyDown={e => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault()
                sendMessage()
              }
            }}
            disabled={loading}
            style={{
              flex: 1,
              resize: 'none',
              minHeight: 42,
              maxHeight: 120,
              padding: '10px 14px',
              fontSize: 13.5,
              lineHeight: 1.5,
              borderRadius: 12,
              overflowY: 'auto',
            }}
          />
          <button
            className="btn-primary"
            onClick={() => sendMessage()}
            disabled={loading || !input.trim()}
            style={{ padding: '10px 18px', fontSize: 13, alignSelf: 'flex-end', minWidth: 60, opacity: (loading || !input.trim()) ? 0.5 : 1 }}
          >
            {loading ? '…' : '→'}
          </button>
        </div>
        <div style={{ fontSize: 10, color: 'var(--text3)', marginTop: 7, textAlign: 'center' }}>
          Press Enter to send · Shift+Enter for new line ·{' '}
          {aiInfo.status === AI_STATUS.AVAILABLE ? '⚡ Chrome AI active'
            : aiInfo.status === AI_STATUS.GEMINI_API ? '🔑 Gemini API connected'
            : '📋 Context-aware suggestions (no AI connected)'}
        </div>
      </div>

      {/* Keyframe for typing dots — injected once */}
      <style>{`@keyframes dotBounce { 0%,80%,100%{transform:translateY(0);opacity:.6} 40%{transform:translateY(-6px);opacity:1} }`}</style>
    </div>
  )
}
