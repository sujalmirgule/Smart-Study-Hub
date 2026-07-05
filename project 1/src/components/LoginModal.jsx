import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import './LoginModal.css';

const LoginModal = ({ isOpen, onClose, initialMode = 'signup' }) => {
  const [mode, setMode] = useState(initialMode);
  const [errorMsg, setErrorMsg] = useState('');
  const [errorDetails, setErrorDetails] = useState([]);
  const { register, login } = useAuth();
  const navigate = useNavigate();

  const [formData, setFormData] = useState({
    name: '', phone: '', email: '', level: 'Undergraduate', goal: '', password: '', confirm: ''
  });

  const switchMode = (newMode) => {
    setMode(newMode);
    setErrorMsg('');
    setErrorDetails([]);
  };

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setErrorDetails([]);

    // Frontend validation
    if (mode === 'signup') {
      if (formData.password !== formData.confirm) {
        setErrorMsg('Passwords do not match');
        return;
      }
      if (formData.password.length < 8) {
        setErrorMsg('Password must be at least 8 characters long');
        return;
      }
    }

    try {
      if (mode === 'signup') {
        await register(formData);
        navigate('/dashboard');
        onClose();
      } else {
        await login(formData.email, formData.password);
        navigate('/dashboard');
        onClose();
      }
    } catch (err) {
      // Show field-level details if backend provides them
      const details = err.data?.details;
      if (details && Array.isArray(details) && details.length > 0) {
        setErrorDetails(details);
        setErrorMsg('Please fix the following:');
      } else {
        setErrorMsg(err.message || 'Authentication failed. Please try again.');
      }
    }
  };

  return (
    <div className="modal-backdrop">
      <div className="modal-content">
        <button className="modal-close" onClick={onClose}>&times;</button>
        
        <div className="modal-header">
          <div className="modal-icon">
            <svg viewBox="0 0 24 24" fill="none" stroke="#2dd4bf" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polygon points="12 2 22 8.5 22 15.5 12 22 2 15.5 2 8.5 12 2"/></svg>
          </div>
          <p className="modal-tagline">Your study life, finally in sync.</p>
        </div>

        <div className="modal-tabs">
          <button className={`tab-btn ${mode === 'login' ? 'active' : ''}`} onClick={() => switchMode('login')}>Login</button>
          <button className={`tab-btn ${mode === 'signup' ? 'active' : ''}`} onClick={() => switchMode('signup')}>Sign Up</button>
        </div>

        <button className="btn-google">
          <img src="https://img.icons8.com/color/24/000000/google-logo.png" alt="Google" className="google-icon" />
          Continue with Google
        </button>

        <div className="modal-divider">
          <span>or {mode === 'signup' ? 'create account' : 'login with email'}</span>
        </div>

        <form className="modal-form" onSubmit={handleSubmit}>
          {mode === 'signup' && (
            <div className="input-row">
              <div className="input-group">
                <label>FULL NAME</label>
                <input type="text" placeholder="dev" value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} required />
              </div>
              <div className="input-group">
                <label>PHONE</label>
                <input type="text" placeholder="8961154844" value={formData.phone} onChange={e => setFormData({...formData, phone: e.target.value})} />
              </div>
            </div>
          )}

          <div className="input-group full-width">
            <label>GMAIL ADDRESS</label>
            <input type="email" placeholder="dev@gmail.com" value={formData.email} onChange={e => setFormData({...formData, email: e.target.value})} required />
          </div>

          {mode === 'signup' && (
            <>
              <div className="input-group full-width">
                <label>STUDY LEVEL / CLASS</label>
                <select value={formData.level} onChange={e => setFormData({...formData, level: e.target.value})}>
                  <option>Class 9 - 10</option>
                  <option>Class 11 - 12</option>
                  <option>Undergraduate</option>
                </select>
              </div>
              <div className="input-group full-width">
                <label>MAIN GOAL</label>
                <input type="text" placeholder="MhtCet" value={formData.goal} onChange={e => setFormData({...formData, goal: e.target.value})} />
              </div>
            </>
          )}

          <div className="input-row">
            <div className="input-group">
              <label>PASSWORD{mode === 'signup' ? ' (min 8 chars)' : ''}</label>
              <input type="password" placeholder="••••••••" minLength={mode === 'signup' ? 8 : 1} value={formData.password} onChange={e => setFormData({...formData, password: e.target.value})} required />
            </div>
            {mode === 'signup' && (
              <div className="input-group">
                <label>CONFIRM</label>
                <input type="password" placeholder="••••••••" value={formData.confirm} onChange={e => setFormData({...formData, confirm: e.target.value})} required />
              </div>
            )}
          </div>

          {mode === 'signup' && (
            <div className="terms-row">
              <input type="checkbox" required id="modal-terms" />
              <label htmlFor="modal-terms">I agree to the <span>Terms of Service</span> and <span>Privacy Policy</span></label>
            </div>
          )}

          {errorMsg && (
            <div className="error-alert">
              ⚠️ {errorMsg}
              {errorDetails.length > 0 && (
                <ul style={{margin: '6px 0 0', paddingLeft: '16px', textAlign: 'left'}}>
                  {errorDetails.map((d, i) => (
                    <li key={i}><strong>{d.field}</strong>: {d.message}</li>
                  ))}
                </ul>
              )}
            </div>
          )}

          <button type="submit" className="btn-modal-submit">
            {mode === 'signup' ? 'Create My Study Space \u2192' : 'Login \u2192'}
          </button>
        </form>
      </div>
    </div>
  );
};

export default LoginModal;
