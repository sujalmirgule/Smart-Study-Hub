import React, { useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AppProvider } from './context/AppContext';
import { AuthProvider, useAuth } from './context/AuthContext';

import LandingPage from './pages/LandingPage';
import LoginModal from './components/LoginModal';
import Dashboard from './Dashboard';
import PlannerPage from './pages/PlannerPage';
import TasksPage from './pages/TasksPage';
import ExamsPage from './pages/ExamsPage';
import FocusModePage from './pages/FocusModePage';
import FocusTimerPage from './pages/FocusTimerPage';
import RevisionPage from './pages/RevisionPlannerPage';
import AISuggestionsPage from './pages/AISuggestionsPage';
import GamificationPage from './pages/GamificationPage';
import ProgressPage from './pages/ProgressPage';
import SettingsPage from './pages/SettingsPage';
import GroupStudyPage from './pages/GroupStudyPage';
import AnalyticsPage from './pages/AnalyticsPage';
import ResourceFinderPage from './pages/ResourceFinderPage';
import NotesToQuizPage from './pages/NotesToQuizPage';
import SmartPlannerPage from './pages/SmartPlannerPage';
import SavedResourcesPage from './pages/SavedResourcesPage';
import TimetableWizardPage from './pages/TimetableWizardPage';
import AssignmentManagerPage from './pages/AssignmentManagerPage';

import './App.css';
import './index.css';

// Protected Route Wrapper
const ProtectedRoute = ({ children }) => {
  const { isLoggedIn, authLoading } = useAuth();
  if (authLoading) return <div style={{minHeight:'100vh',background:'#0b1120',display:'flex',alignItems:'center',justifyContent:'center',color:'#2dd4bf',fontSize:'18px'}}>Loading...</div>;
  if (!isLoggedIn) return <Navigate to="/" />;
  return children;
};

// Auth Route: redirect to dashboard if already logged in
const AuthRoute = ({ children }) => {
  const { isLoggedIn, authLoading } = useAuth();
  if (authLoading) return <div style={{minHeight:'100vh',background:'#0b1120',display:'flex',alignItems:'center',justifyContent:'center',color:'#2dd4bf',fontSize:'18px'}}>Loading...</div>;
  if (isLoggedIn) return <Navigate to="/dashboard" />;
  return children;
};

const LandingContainer = () => {
  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState('signup');

  const openLogin = () => { setModalMode('login'); setModalOpen(true); };
  const openSignup = () => { setModalMode('signup'); setModalOpen(true); };

  return (
    <>
      <LandingPage openLoginModal={openLogin} openSignupModal={openSignup} />
      <LoginModal isOpen={modalOpen} onClose={() => setModalOpen(false)} initialMode={modalMode} />
    </>
  );
};

function App() {
  return (
    <AuthProvider>
      <AppProvider>
        <BrowserRouter>
          <Routes>
            {/* Public - Landing Page */}
            <Route path="/" element={<AuthRoute><LandingContainer /></AuthRoute>} />

            {/* Protected Pages */}
            <Route path="/dashboard"           element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
            <Route path="/planner"             element={<ProtectedRoute><PlannerPage /></ProtectedRoute>} />
            <Route path="/tasks"               element={<ProtectedRoute><TasksPage /></ProtectedRoute>} />
            <Route path="/exams"               element={<ProtectedRoute><ExamsPage /></ProtectedRoute>} />
            <Route path="/focus"               element={<ProtectedRoute><FocusModePage /></ProtectedRoute>} />
            <Route path="/focus-timer"         element={<ProtectedRoute><FocusTimerPage /></ProtectedRoute>} />
            <Route path="/revision"            element={<ProtectedRoute><RevisionPage /></ProtectedRoute>} />
            <Route path="/ai-suggestions"      element={<ProtectedRoute><AISuggestionsPage /></ProtectedRoute>} />
            <Route path="/gamification"        element={<ProtectedRoute><GamificationPage /></ProtectedRoute>} />
            <Route path="/progress"            element={<ProtectedRoute><ProgressPage /></ProtectedRoute>} />
            <Route path="/settings"            element={<ProtectedRoute><SettingsPage /></ProtectedRoute>} />
            <Route path="/group-study"         element={<ProtectedRoute><GroupStudyPage /></ProtectedRoute>} />
            <Route path="/analytics"           element={<ProtectedRoute><AnalyticsPage /></ProtectedRoute>} />
            <Route path="/resources"           element={<ProtectedRoute><ResourceFinderPage /></ProtectedRoute>} />
            <Route path="/notes-to-quiz"       element={<ProtectedRoute><NotesToQuizPage /></ProtectedRoute>} />
            <Route path="/smart-planner"       element={<ProtectedRoute><SmartPlannerPage /></ProtectedRoute>} />
            <Route path="/saved-resources"     element={<ProtectedRoute><SavedResourcesPage /></ProtectedRoute>} />
            <Route path="/timetable"           element={<ProtectedRoute><TimetableWizardPage /></ProtectedRoute>} />
            <Route path="/assignments"         element={<ProtectedRoute><AssignmentManagerPage /></ProtectedRoute>} />

            <Route path="*" element={<Navigate to="/" />} />
          </Routes>
        </BrowserRouter>
      </AppProvider>
    </AuthProvider>
  );
}

export default App;
