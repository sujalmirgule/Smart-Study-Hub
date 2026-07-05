import { useState, useContext } from 'react'
import './LoginPage.css'
import { useAuth } from './context/AuthContext'

const isValidEmail = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)
const isValidPhone = (v) => /^\d{10}$/.test(v.trim())

/* ── Google SVG ── */
const GoogleIcon = () => (
  <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
    <path d="M17.64 9.2c0-.637-.057-1.251-.164-1.84H9v3.481h4.844c-.209 1.126-.843 2.079-1.796 2.716v2.258h2.908C16.658 14.013 17.64 11.706 17.64 9.2z" fill="#4285F4"/>
    <path d="M9 18c2.43 0 4.467-.806 5.956-2.185l-2.908-2.258c-.806.54-1.837.859-3.048.859-2.344 0-4.328-1.584-5.036-3.711H.957v2.332C2.438 15.983 5.482 18 9 18z" fill="#34A853"/>
    <path d="M3.964 10.705A5.41 5.41 0 013.682 9c0-.593.102-1.17.282-1.705V4.963H.957A8.996 8.996 0 000 9c0 1.452.348 2.827.957 4.037l3.007-2.332z" fill="#FBBC05"/>
    <path d="M9 3.58c1.321 0 2.508.454 3.44 1.345l2.582-2.58C13.463.891 11.426 0 9 0 5.482 0 2.438 2.017.957 4.963L3.964 6.295C4.672 4.169 6.656 3.58 9 3.58z" fill="#EA4335"/>
  </svg>
)

/* ── Field component ── */
function Field({ label, id, error, children }) {
  return (
    <div className="lp-group">
      {label && <label htmlFor={id}>{label}</label>}
      {children}
      {error && <span className="err-msg">⚠ {error}</span>}
    </div>
  )
}

/* ── Input with optional icon ── */
function Input({ id, type = 'text', placeholder, value, onChange, icon, hasError, rightEl }) {
  return (
    <div className={`lp-input-wrap${hasError ? ' field-err' : ''}`}>
      {icon && <span className="lp-ico">{icon}</span>}
      <input
        id={id} type={type} placeholder={placeholder}
        value={value} onChange={onChange}
        className={`lp-input${icon ? ' has-ico' : ''}${rightEl ? ' has-eye' : ''}`}
      />
      {rightEl}
    </div>
  )
}

/* ══════════════════════════════════════════════════════
   LOGIN FORM
══════════════════════════════════════════════════════ */
function LoginForm({ onSuccess, onSwitchToSignup, showToast }) {
  const { login }               = useAuth()
  const [email, setEmail]       = useState('')
  const [password, setPassword] = useState('')
  const [showPass, setShowPass] = useState(false)
  const [status, setStatus]     = useState('idle')
  const [errs, setErrs]         = useState({})

  const clearErr = (k) => setErrs(e => ({ ...e, [k]: '' }))

  const validate = () => {
    const e = {}
    if (!email)                  e.email    = 'Email is required'
    else if (!isValidEmail(email)) e.email  = 'Enter a valid email'
    if (!password)               e.password = 'Password is required'
    return e
  }

  const handleSubmit = async (ev) => {
    ev.preventDefault()
    const e = validate()
    if (Object.keys(e).length) { setErrs(e); showToast('Please fix the errors below.', 'error'); return }

    setStatus('loading')
    try {
      await login(email, password)
      setStatus('done')
      showToast('Welcome back! 🎉')
      setTimeout(() => onSuccess(), 800)
    } catch (err) {
      setStatus('idle')
      const msg = err?.data?.message || err?.message || 'Login failed'
      if (msg.toLowerCase().includes('password')) {
        setErrs({ password: 'Incorrect password' })
        showToast('Wrong password. Please try again.', 'error')
      } else if (msg.toLowerCase().includes('not found') || msg.toLowerCase().includes('email')) {
        setErrs({ email: 'No account found with this email' })
        showToast('Account not found. Please sign up first.', 'error')
      } else {
        showToast(msg, 'error')
      }
    }
  }

  return (
    <form className="lp-form" onSubmit={handleSubmit} noValidate>
      <button type="button" className="btn-google" onClick={() => showToast('Google sign-in coming soon!', 'error')}>
        <GoogleIcon /> Continue with Google
      </button>
      <div className="lp-divider"><span>or login with email</span></div>

      <Field label="Email Address" id="lemail" error={errs.email}>
        <Input id="lemail" type="email" placeholder="you@gmail.com" value={email}
          onChange={e => { setEmail(e.target.value); clearErr('email') }}
          icon="✉️" hasError={!!errs.email} />
      </Field>

      <Field id="lpass" error={errs.password}>
        <div className="lp-label-row">
          <label htmlFor="lpass">Password</label>
          <button type="button" className="forgot-link"
            onClick={() => showToast('Password reset feature coming soon!', 'error')}>
            Forgot password?
          </button>
        </div>
        <Input id="lpass" type={showPass ? 'text' : 'password'} placeholder="Enter your password"
          value={password} onChange={e => { setPassword(e.target.value); clearErr('password') }}
          icon="🔒" hasError={!!errs.password}
          rightEl={<button type="button" className="eye-btn" onClick={() => setShowPass(s => !s)}>{showPass ? '🙈' : '👁️'}</button>} />
      </Field>

      <div className="lp-remember">
        <label className="checkbox-label">
          <input type="checkbox" /><span className="checkbox-custom" />
          Remember me for 30 days
        </label>
      </div>

      <button type="submit" className={`lp-submit${status === 'done' ? ' done' : ''}`} disabled={status === 'loading'}>
        {status === 'loading' ? <span className="lp-spinner" /> : status === 'done' ? '✓ Logging in...' : 'Login to Dashboard →'}
      </button>

      <p className="lp-switch-text">
        Don't have an account?{' '}
        <button type="button" className="lp-switch-btn" onClick={onSwitchToSignup}>Sign up free</button>
      </p>
    </form>
  )
}

/* ══════════════════════════════════════════════════════
   SIGNUP FORM
══════════════════════════════════════════════════════ */
function SignupForm({ onSuccess, onSwitchToLogin, showToast }) {
  const { register }                      = useAuth()
  const [name, setName]                   = useState('')
  const [phone, setPhone]                 = useState('')
  const [gmail, setGmail]                 = useState('')
  const [level, setLevel]                 = useState('')
  const [goal, setGoal]                   = useState('')
  const [password, setPassword]           = useState('')
  const [confirm, setConfirm]             = useState('')
  const [showPass, setShowPass]           = useState(false)
  const [showConfirm, setShowConfirm]     = useState(false)
  const [status, setStatus]               = useState('idle')
  const [errs, setErrs]                   = useState({})
  const [agreed, setAgreed]               = useState(false)

  const clearErr = (k) => setErrs(e => ({ ...e, [k]: '' }))

  const validate = () => {
    const e = {}
    if (!name.trim())              e.name    = 'Full name is required'
    if (!gmail)                    e.gmail   = 'Email is required'
    else if (!isValidEmail(gmail)) e.gmail   = 'Enter a valid email address'
    if (!phone)                    e.phone   = 'Phone number is required'
    else if (!isValidPhone(phone)) e.phone   = 'Enter a valid 10-digit phone number'
    if (!level)                    e.level   = 'Please select your study level'
    if (!goal.trim())              e.goal    = 'Please enter your main goal'
    if (!password)                 e.password = 'Password is required'
    else if (password.length < 8)  e.password = 'Minimum 8 characters required'
    if (!confirm)                  e.confirm = 'Please confirm your password'
    else if (password !== confirm) e.confirm = 'Passwords do not match'
    if (!agreed)                   e.terms   = 'You must agree to the terms'
    return e
  }

  const handleSubmit = async (ev) => {
    ev.preventDefault()
    const e = validate()
    if (Object.keys(e).length) { setErrs(e); showToast('Please fix the errors below.', 'error'); return }

    setStatus('loading')
    try {
      await register({ name: name.trim(), email: gmail, phone, level, goal: goal.trim(), password })
      setStatus('done')
      showToast(`Account created, ${name.trim()}! Please login to continue. ✅`)
      setTimeout(() => onSuccess(gmail), 1200)
    } catch (err) {
      setStatus('idle')
      // Extract most helpful error message from Zod details
      const details = err?.data?.details
      let msg = err?.data?.message || err?.message || 'Registration failed'
      if (details?.length) {
        msg = details.map(d => (d.field ? `${d.field}: ${d.message}` : d.message)).join(', ')
      }
      if (msg.toLowerCase().includes('already') || msg.toLowerCase().includes('exists') || msg.toLowerCase().includes('unique')) {
        setErrs({ gmail: 'An account with this email already exists' })
        showToast('Email already registered. Please login instead.', 'error')
      } else {
        showToast(msg, 'error')
      }
    }
  }

  return (
    <form className="lp-form" onSubmit={handleSubmit} noValidate>
      <button type="button" className="btn-google" onClick={() => showToast('Google sign-up coming soon!', 'error')}>
        <GoogleIcon /> Continue with Google
      </button>
      <div className="lp-divider"><span>or create account</span></div>

      <div className="lp-row">
        <Field label="Full Name" id="sname" error={errs.name}>
          <Input id="sname" placeholder="Aarav Sharma" value={name}
            onChange={e => { setName(e.target.value); clearErr('name') }}
            hasError={!!errs.name} />
        </Field>
        <Field label="Phone" id="sphone" error={errs.phone}>
          <Input id="sphone" type="tel" placeholder="10-digit number" value={phone}
            onChange={e => { const v = e.target.value.replace(/\D/g, '').slice(0, 10); setPhone(v); clearErr('phone') }}
            icon="📱" hasError={!!errs.phone} />
        </Field>
      </div>

      <Field label="Gmail Address" id="sgmail" error={errs.gmail}>
        <Input id="sgmail" type="email" placeholder="you@gmail.com" value={gmail}
          onChange={e => { setGmail(e.target.value); clearErr('gmail') }}
          icon="✉️" hasError={!!errs.gmail} />
      </Field>

      <Field label="Study Level / Class" id="slevel" error={errs.level}>
        <select id="slevel" value={level} onChange={e => { setLevel(e.target.value); clearErr('level') }}
          className={`lp-input lp-select${errs.level ? ' input-err' : ''}`}>
          <option value="">Select your level</option>
          <option>Class 9 – 10</option>
          <option>Class 11 – 12</option>
          <option>Undergraduate</option>
          <option>Postgraduate</option>
          <option>Competitive Exam</option>
        </select>
      </Field>

      <Field label="Main Goal" id="sgoal" error={errs.goal}>
        <Input id="sgoal" placeholder="e.g. Crack JEE 2025" value={goal}
          onChange={e => { setGoal(e.target.value); clearErr('goal') }}
          hasError={!!errs.goal} />
      </Field>

      <div className="lp-row">
        <Field label="Password" id="spass" error={errs.password}>
          <Input id="spass" type={showPass ? 'text' : 'password'} placeholder="Min. 8 characters"
            value={password} onChange={e => { setPassword(e.target.value); clearErr('password') }}
            icon="🔒" hasError={!!errs.password}
            rightEl={<button type="button" className="eye-btn" onClick={() => setShowPass(s => !s)}>{showPass ? '🙈' : '👁️'}</button>} />
        </Field>
        <Field label="Confirm" id="scpass" error={errs.confirm}>
          <Input id="scpass" type={showConfirm ? 'text' : 'password'} placeholder="Repeat password"
            value={confirm} onChange={e => { setConfirm(e.target.value); clearErr('confirm') }}
            icon="🔒" hasError={!!errs.confirm}
            rightEl={<button type="button" className="eye-btn" onClick={() => setShowConfirm(s => !s)}>{showConfirm ? '🙈' : '👁️'}</button>} />
        </Field>
      </div>

      <div className="lp-terms">
        <label className="checkbox-label">
          <input type="checkbox" checked={agreed} onChange={e => { setAgreed(e.target.checked); clearErr('terms') }} />
          <span className="checkbox-custom" />
          I agree to the <a href="#" onClick={e => e.preventDefault()}>Terms of Service</a> and{' '}
          <a href="#" onClick={e => e.preventDefault()}>Privacy Policy</a>
        </label>
        {errs.terms && <span className="err-msg">⚠ {errs.terms}</span>}
      </div>

      <button type="submit" className={`lp-submit${status === 'done' ? ' done' : ''}`} disabled={status === 'loading'}>
        {status === 'loading' ? <span className="lp-spinner" /> : status === 'done' ? '✓ Account Created!' : 'Create My Study Space →'}
      </button>

      <p className="lp-switch-text">
        Already have an account?{' '}
        <button type="button" className="lp-switch-btn" onClick={onSwitchToLogin}>Login</button>
      </p>
    </form>
  )
}

/* ══════════════════════════════════════════════════════
   ROOT LOGIN PAGE
══════════════════════════════════════════════════════ */
export default function LoginPage({ onNavigate }) {
  const [tab, setTab]       = useState('login')
  const [prefillEmail, setPrefillEmail] = useState('')
  const [toast, setToast]   = useState(null)

  const showToast = (msg, type = 'success') => {
    setToast({ msg, type })
    setTimeout(() => setToast(null), 4500)
  }

  const goToLogin = (email = '') => {
    setPrefillEmail(email)
    setTab('login')
  }

  return (
    <div className="login-page">
      <div className="lp-orb lp-orb1" />
      <div className="lp-orb lp-orb2" />
      <div className="lp-orb lp-orb3" />

      <nav className="lp-nav">
        <button className="lp-logo-btn" onClick={() => onNavigate('home')}>
          <span className="logo-icon">⬡</span>
          <span className="logo-text">Smart<span className="logo-accent">Study</span>Hub</span>
        </button>
        <button className="btn-nav-ghost" onClick={() => onNavigate('home')}>← Back to Home</button>
      </nav>

      <div className="lp-center">
        <div className="lp-card">
          <div className="lp-brand">
            <span className="lp-brand-icon">⬡</span>
            <p className="lp-brand-sub">Your study life, finally in sync.</p>
          </div>

          <div className="lp-tabs">
            <button className={`lp-tab${tab === 'login' ? ' active' : ''}`}
              onClick={() => setTab('login')}>Login</button>
            <button className={`lp-tab${tab === 'signup' ? ' active' : ''}`}
              onClick={() => setTab('signup')}>Sign Up</button>
            <div className={`lp-tab-slider${tab === 'signup' ? ' right' : ''}`} />
          </div>

          {tab === 'login' && (
            <LoginForm
              key={prefillEmail}
              onSuccess={() => onNavigate('dashboard')}
              onSwitchToSignup={() => setTab('signup')}
              showToast={showToast}
            />
          )}
          {tab === 'signup' && (
            <SignupForm
              onSuccess={(email) => goToLogin(email)}
              onSwitchToLogin={() => setTab('login')}
              showToast={showToast}
            />
          )}
        </div>

        <div className="lp-trust">
          <div className="trust-item"><span className="trust-icon">🎯</span><div><strong>12,000+</strong><span>Students onboarded</span></div></div>
          <div className="trust-item"><span className="trust-icon">🔥</span><div><strong>4.9 / 5</strong><span>Average rating</span></div></div>
          <div className="trust-item"><span className="trust-icon">🔒</span><div><strong>Secure</strong><span>256-bit encryption</span></div></div>
        </div>
      </div>

      {toast && (
        <div className={`toast ${toast.type}`}>
          {toast.type === 'success' ? '✓' : '⚠'} {toast.msg}
        </div>
      )}
    </div>
  )
}
