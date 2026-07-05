import React, { useEffect, useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAppContext } from './context/AppContext';
import { useAuth } from './context/AuthContext';
import './Dashboard.css';

const Sidebar = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, logout } = useAuth();

  const navItems = [
    { label: 'Dashboard', path: '/dashboard', icon: '🏠' },
    { label: 'Planner', path: '/planner', icon: '📅' },
    { label: 'Tasks', path: '/tasks', icon: '✅' },
    { label: 'Exams', path: '/exams', icon: '📝' },
    { label: 'Focus Mode', path: '/focus', icon: '⏱️' },
    { label: 'Gamification', path: '/gamification', icon: '🏆' },
    { label: 'Progress', path: '/progress', icon: '📊' },
    { label: 'Group Study', path: '/group-study', icon: '👥' },
    {
      label: 'Features', path: '#', icon: '⚡', expanded: true,
      children: [
        { label: 'AI Suggestions', path: '/ai-suggestions', icon: '🤖' },
        { label: 'Resource Finder', path: '/resources', icon: '🔍' },
        { label: 'Notes to Quiz', path: '/notes-to-quiz', icon: '🧠' },
        { label: 'Smart Planner', path: '/smart-planner', icon: '📋' },
        { label: 'Timetable', path: '/timetable', icon: '🗓️' },
        { label: 'Assignments', path: '/assignments', icon: '📌' },
      ]
    },
    { label: 'Settings', path: '/settings', icon: '⚙️' },
  ];

  const [featuresOpen, setFeaturesOpen] = useState(false);

  const isActive = (path) => location.pathname === path;

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  return (
    <nav className="sidebar">
      <div className="sidebar-header">
        <div className="sidebar-brand">
          <span className="brand-logo-text">Smart<span className="brand-accent">Study</span>Hub</span>
        </div>
        <button className="sidebar-close-btn" onClick={() => {}}>✕</button>
      </div>

      <div className="sidebar-nav">
        {navItems.map((item) => {
          if (item.children) {
            return (
              <div key={item.label}>
                <div className={`nav-item ${featuresOpen ? 'open' : ''}`} onClick={() => setFeaturesOpen(!featuresOpen)}>
                  <span className="nav-icon">{item.icon}</span>
                  <span className="nav-label">{item.label}</span>
                  <span className="nav-chevron">{featuresOpen ? '▲' : '▼'}</span>
                </div>
                {featuresOpen && (
                  <div className="nav-subitems">
                    {item.children.map((child) => (
                      <div
                        key={child.path}
                        className={`nav-item nav-subitem ${isActive(child.path) ? 'active' : ''}`}
                        onClick={() => navigate(child.path)}
                      >
                        <span className="nav-icon">{child.icon}</span>
                        <span className="nav-label">{child.label}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          }
          return (
            <div
              key={item.path}
              className={`nav-item ${isActive(item.path) ? 'active' : ''}`}
              onClick={() => navigate(item.path)}
            >
              <span className="nav-icon">{item.icon}</span>
              <span className="nav-label">{item.label}</span>
            </div>
          );
        })}
      </div>

      <div className="sidebar-footer">
        <div className="user-badge">
          <div className="user-avatar">{user?.name?.[0]?.toUpperCase() || 'U'}</div>
          <div className="user-info">
            <div className="user-name">{user?.name || 'User'}</div>
            <div className="user-tier">🎒 Starter</div>
          </div>
        </div>
      </div>
    </nav>
  );
};

const Topbar = ({ onQuickAdd }) => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  return (
    <header className="topbar">
      <div className="topbar-left"></div>
      <div className="topbar-right">
        <button className="btn-quick-add" onClick={onQuickAdd}>+ Quick Add</button>
        <button className="topbar-icon-btn" title="Theme">🌙</button>
        <button className="topbar-icon-btn" title="Notes">📄</button>
        <button className="topbar-icon-btn topbar-notif" title="Notifications">
          🔔 <span className="notif-dot">0</span>
        </button>
        <div className="topbar-avatar">{user?.name?.[0]?.toUpperCase() || 'U'}</div>
        <button className="btn-logout" onClick={handleLogout}>⏏ Logout</button>
      </div>
    </header>
  );
};

const Dashboard = () => {
  const { tasks = [], exams = [], focusSessions = [], gamification } = useAppContext();
  const { user } = useAuth();
  const navigate = useNavigate();

  const today = new Date();
  const todayStr = today.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });

  const todayTasks = tasks.filter(t => {
    if (!t.dueDate) return false;
    const d = new Date(t.dueDate);
    return d.toDateString() === today.toDateString();
  });

  const completedToday = todayTasks.filter(t => t.status === 'completed').length;

  const upcomingExams = exams
    .filter(e => new Date(e.date) > today)
    .sort((a, b) => new Date(a.date) - new Date(b.date));

  const nextExam = upcomingExams[0];
  const daysToExam = nextExam
    ? Math.ceil((new Date(nextExam.date) - today) / (1000 * 60 * 60 * 24))
    : null;

  const todaysFocusMinutes = focusSessions
    .filter(s => s.date && new Date(s.date).toDateString() === today.toDateString())
    .reduce((sum, s) => sum + (s.duration || 0), 0);

  const streak = gamification?.streak || 0;

  const topPriorityTasks = tasks
    .filter(t => t.status !== 'completed' && (t.priority === 'high' || t.priority === 'urgent'))
    .slice(0, 3);

  return (
    <div className="dashboard-layout">
      <Sidebar />
      <div className="dashboard-main">
        <Topbar onQuickAdd={() => {}} />
        <div className="dashboard-content">

          {/* Welcome Row */}
          <div className="welcome-row">
            <div>
              <h1 className="welcome-title">
                Welcome back, <span className="welcome-name">{user?.name || 'Student'}</span> 👋
              </h1>
              <p className="welcome-sub">
                {streak > 0 ? `You're on a ${streak}-day streak! Keep it up.` : 'Complete a focus session to start your streak!'}
              </p>
            </div>
            <div className="welcome-meta">
              {streak > 0
                ? <span className="streak-pill">🔥 {streak} day streak</span>
                : <span className="streak-pill muted">🔥 No streak yet</span>
              }
              <span className="date-pill">📅 {todayStr}</span>
            </div>
          </div>

          {/* Stat Cards */}
          <div className="stat-cards-grid">
            <div className="stat-card">
              <div className="stat-card-top">
                <span className="stat-icon">⏱️</span>
                <span className="stat-badge">
                  {focusSessions.filter(s => s.date && new Date(s.date).toDateString() === today.toDateString()).length} sessions
                </span>
              </div>
              <div className="stat-value">{todaysFocusMinutes > 0 ? `${Math.floor(todaysFocusMinutes / 60)}h ${todaysFocusMinutes % 60}m` : '0m'}</div>
              <div className="stat-label">Today's Focus</div>
            </div>

            <div className="stat-card">
              <div className="stat-card-top">
                <span className="stat-icon">✅</span>
                <span className="stat-badge">{todayTasks.length > 0 ? `${Math.round((completedToday / todayTasks.length) * 100)}%` : '0%'}</span>
              </div>
              <div className="stat-value">{completedToday} / {todayTasks.length}</div>
              <div className="stat-label">Tasks Done</div>
            </div>

            <div className="stat-card">
              <div className="stat-card-top">
                <span className="stat-icon">🎯</span>
                <span className="stat-badge">—</span>
              </div>
              <div className="stat-value">{streak > 0 ? `${streak} days` : 'No streak'}</div>
              <div className="stat-label">Study Streak</div>
            </div>

            <div className="stat-card">
              <div className="stat-card-top">
                <span className="stat-icon">📅</span>
                <span className="stat-badge">—</span>
              </div>
              <div className="stat-value">{nextExam ? `${daysToExam} days` : 'No Exams'}</div>
              <div className="stat-label">Next Exam In</div>
            </div>
          </div>

          {/* Priority + Schedule Row */}
          <div className="priority-schedule-row">
            {/* Today's Top Priority */}
            <div className="card priority-card">
              <div className="card-header">
                <span>🎯 Today's Top Priority</span>
                {topPriorityTasks.length === 0 && <span className="badge-green">All Clear!</span>}
              </div>
              <div className="card-body">
                {topPriorityTasks.length === 0 ? (
                  <p className="empty-state">🎉 No urgent priorities right now. Add tasks or exams to track what matters.</p>
                ) : (
                  topPriorityTasks.map((t) => (
                    <div key={t.id} className="priority-item">
                      <span className={`priority-dot ${t.priority}`}></span>
                      <span>{t.title}</span>
                      <span className="priority-due">{t.dueDate ? new Date(t.dueDate).toLocaleDateString() : ''}</span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          {/* Schedule + Exam Countdown Row */}
          <div className="bottom-row">
            <div className="card schedule-card">
              <div className="card-header">
                <span>📅 Today's Schedule</span>
                <button className="btn-add-sm" onClick={() => navigate('/planner')}>+ Add</button>
              </div>
              <div className="card-body">
                {todayTasks.length === 0 ? (
                  <div className="empty-state-center">
                    <div className="empty-icon">📅</div>
                    <p>No sessions today.<br/><span>Click "+ Add" to schedule your first session.</span></p>
                  </div>
                ) : (
                  todayTasks.map(t => (
                    <div key={t.id} className="schedule-item">
                      <span className={`task-status-dot ${t.status}`}></span>
                      <span>{t.title}</span>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="card exam-card">
              <div className="card-header">
                <span>📝 Exam Countdown</span>
                <span className="badge-blue">{upcomingExams.length} upcoming</span>
              </div>
              <div className="card-body">
                {upcomingExams.length === 0 ? (
                  <p className="empty-state">No upcoming exams.</p>
                ) : (
                  upcomingExams.slice(0, 3).map(e => (
                    <div key={e.id} className="exam-item">
                      <span>{e.subject || e.title}</span>
                      <span className="exam-days">{Math.ceil((new Date(e.date) - today) / (1000 * 60 * 60 * 24))}d</span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

        </div>
      </div>
    </div>
  );
};

export default Dashboard;