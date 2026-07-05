import React from 'react';
import './LandingPage.css';

const LandingPage = ({ openLoginModal, openSignupModal }) => {
  return (
    <div className="landing-container">
      {/* Dynamic Star Background */}
      <div className="stars-bg"></div>

      {/* Navbar */}
      <nav className="landing-nav">
        <div className="landing-brand">
          <div className="landing-logo-icon">
            <svg viewBox="0 0 24 24" fill="none" stroke="#2dd4bf" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5"/></svg>
          </div>
          <span className="landing-brand-text">SmartStudyHub</span>
        </div>
        <div className="landing-nav-actions">
          <button className="btn-nav-login" onClick={openLoginModal}>Login</button>
          <button className="btn-nav-signup" onClick={openSignupModal}>Get Started</button>
        </div>
      </nav>

      {/* Hero Section */}
      <header className="hero-section">
        <div className="hero-content">
          <div className="beta-pill">
            <span className="dot pulse-dot"></span>
            Now in Beta — Join 12,000+ Students
          </div>
          
          <h1 className="hero-title">
            Your Study Life,<br/>
            <span className="hero-gradient-text">Finally in Sync.</span>
          </h1>
          
          <p className="hero-subtitle">
            Manage tasks, exams, study sessions, and progress in one intelligent space — built for focused, ambitious students.
          </p>

          <div className="hero-cta-group">
            <button className="btn-primary-glow" onClick={openSignupModal}>
              Create My Study Space
            </button>
            <button className="btn-secondary-outline">
              View Demo &rarr;
            </button>
          </div>
        </div>

        <div className="hero-visual">
          <div className="mockup-window">
            <div className="mockup-header">
              <div className="window-dots">
                <span className="dot red"></span>
                <span className="dot yellow"></span>
                <span className="dot green"></span>
              </div>
              <div className="window-title">StudyOS Dashboard</div>
              <div className="window-status"><span className="dot pulse-dot"></span> Live</div>
            </div>
            <div className="mockup-body">
              <div className="mockup-stats-grid">
                <div className="mock-stat-card">
                  <div className="mock-stat-label">TODAY'S FOCUS</div>
                  <div className="mock-stat-val text-mint">4h 20m</div>
                  <div className="mock-progress-bar"><div className="mock-progress-fill" style={{width: '75%'}}></div></div>
                </div>
                <div className="mock-stat-card">
                  <div className="mock-stat-label">TASKS DONE</div>
                  <div className="mock-stat-val text-mint">8 / 11</div>
                  <div className="mock-progress-bar"><div className="mock-progress-fill" style={{width: '72%'}}></div></div>
                </div>
                <div className="mock-stat-card">
                  <div className="mock-stat-label">STREAK</div>
                  <div className="mock-stat-val">🔥 14 days</div>
                </div>
                <div className="mock-stat-card">
                  <div className="mock-stat-label">NEXT EXAM</div>
                  <div className="mock-stat-val">3 days</div>
                </div>
              </div>
              
              <div className="mockup-subjects">
                <span className="mock-subj-pill active">Math <span className="blue-square"></span></span>
                <span className="mock-subj-pill">Physics <span className="purple-square"></span></span>
                <span className="mock-subj-pill">Chem <span className="yellow-square"></span></span>
                <span className="mock-subj-pill">Bio <span className="pink-square"></span></span>
              </div>

              <div className="mockup-tasks-list">
                <div className="mock-task completed">
                  <span className="mock-check">✓</span> Revise Kinematics
                </div>
                <div className="mock-task completed">
                  <span className="mock-check">✓</span> Practice Integration
                </div>
                <div className="mock-task pending">
                  <span className="mock-circle">○</span> Mock Test - Organic Chemistry
                </div>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Features Section */}
      <section className="features-section">
        <div className="features-header">
          <div className="features-pill">HOW IT WORKS</div>
          <h2 className="features-title">
            Build Your <span className="hero-gradient-text-alt">Study Flow</span>
          </h2>
          <p className="features-subtitle">Four simple steps to transform how you study.</p>
        </div>

        <div className="features-grid">
          <div className="feature-block">
            <div className="feature-number">01</div>
            <div className="feature-icon-box">📚</div>
            <h3>Organize Subjects</h3>
            <p>Create subject spaces with topics, notes, and resources — all structured the way your mind works.</p>
          </div>
          <div className="feature-block">
            <div className="feature-number">02</div>
            <div className="feature-icon-box">📝</div>
            <h3>Add Tasks & Deadlines</h3>
            <p>Set assignments, revisions, and exam dates. Smart reminders keep you on track automatically.</p>
          </div>
          <div className="feature-block">
            <div className="feature-number">03</div>
            <div className="feature-icon-box">⏱️</div>
            <h3>Plan Study Blocks</h3>
            <p>AI-assisted timetable builds your day around your energy, free time, and priority subjects.</p>
          </div>
          <div className="feature-block">
            <div className="feature-number">04</div>
            <div className="feature-icon-box">📊</div>
            <h3>Track Daily Progress</h3>
            <p>Visual analytics show streaks, subject balance, weak zones, and improvement velocity.</p>
          </div>
        </div>
      </section>

      {/* Footer CTA */}
      <section className="cta-section">
        <div className="cta-box">
          <h2>Start Your Study Journey</h2>
          <p>Set up in 30 seconds. No credit card needed.</p>
          <p className="cta-sub">Join thousands of students already using Smart Study Hub to ace their goals.</p>
          <button className="btn-primary-glow btn-large" onClick={openSignupModal}>
            Create My Study Space &rarr;
          </button>
          <div className="cta-login-link">
            Already have an account? <span onClick={openLoginModal}>Login</span>
          </div>
        </div>
      </section>
    </div>
  );
};

export default LandingPage;
