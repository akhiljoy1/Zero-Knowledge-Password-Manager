import React, { useEffect } from 'react';
import { isExtension } from './utils/storage';
import { HashRouter as Router, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Loader2, AlertTriangle } from 'lucide-react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import LandingPage    from './pages/LandingPage';
import AuthPage       from './pages/AuthPage';
import DashboardPage  from './pages/DashboardPage';
import PasswordsPage  from './pages/PasswordsPage';
import GeneratorPage  from './pages/GeneratorPage';
import AlertsPage     from './pages/AlertsPage';
import SettingsPage   from './pages/SettingsPage';

import ExtensionDashboard from './pages/ExtensionDashboard';
import ExtensionAuth from './pages/ExtensionAuth';

/* ── Protected Route ── */
const ProtectedRoute = ({ children }) => {
  const { dek, isLocked } = useAuth();
  if (isLocked) return <Navigate to="/auth" replace />;
  return dek ? children : <Navigate to="/auth" replace />;
};

function AppRoutes() {
  const location = useLocation();
  const { dek, loading, isLocked, hasLocalVault, isRateLimited, rateLimitMessage } = useAuth();

  useEffect(() => {
    if (isExtension) {
      document.body.classList.add('extension-popup');
    } else {
      document.body.classList.remove('extension-popup');
    }
  }, []);

  if (loading) {
    return (
      <div style={{ display: 'flex', height: '100vh', alignItems: 'center', justifyContent: 'center', background: 'var(--bg-body)' }}>
        <Loader2 className="spin-icon" size={32} color="var(--brand-primary)" />
      </div>
    );
  }
  
  // Unified entry point selection (PIN vs Login)
  const renderAuthFlow = () => {
    // If we have a vault/PIN locally, show the Quick Unlock screen
    if (isLocked || hasLocalVault) return <ExtensionAuth />;
    return <AuthPage />;
  };

  return (
    <>
      {isRateLimited && (
        <div style={{ 
          background: '#ef4444', 
          color: 'white', 
          padding: '8px 16px', 
          fontSize: '13px', 
          fontWeight: 700, 
          display: 'flex', 
          alignItems: 'center', 
          justifyContent: 'center',
          gap: '10px',
          zIndex: 10000,
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          boxShadow: '0 4px 12px rgba(0,0,0,0.1)'
        }}>
          <AlertTriangle size={16} />
          <span>{rateLimitMessage || 'Rate Limit Hit: Some features may be blocked. Please try again later.'}</span>
        </div>
      )}
      <AnimatePresence mode="wait">
      <motion.div
        key={location.pathname}
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -10 }}
        transition={{ duration: 0.2 }}
        style={{ width: '100%', height: '100%' }}
      >
        <Routes location={location}>
          <Route path="/"          element={
            dek ? <Navigate to="/dashboard" replace /> : (isExtension ? renderAuthFlow() : <LandingPage />)
          } />
          <Route path="/auth"      element={
            dek ? <Navigate to="/dashboard" replace /> : renderAuthFlow()
          } />
          
          {/* Protected Pages */}
          <Route path="/dashboard" element={<ProtectedRoute>{isExtension ? <ExtensionDashboard /> : <DashboardPage />}</ProtectedRoute>} />
          <Route path="/passwords" element={<ProtectedRoute><PasswordsPage /></ProtectedRoute>} />
          <Route path="/generator" element={<ProtectedRoute><GeneratorPage /></ProtectedRoute>} />
          <Route path="/alerts"    element={<ProtectedRoute><AlertsPage /></ProtectedRoute>} />
          <Route path="/settings"  element={<ProtectedRoute><SettingsPage /></ProtectedRoute>} />
          
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </motion.div>
    </AnimatePresence>
    </>
  );
}

function App() {
  useEffect(() => {
    if (isExtension) {
      document.body.classList.add('extension-popup');
    }
  }, []);

  return (
    <Router>
      <ThemeProvider>
        <AuthProvider>
          <AppRoutes />
          {/* Debug Badge */}
          <div style={{ 
            position: 'fixed', 
            bottom: 10, 
            right: 10, 
            padding: '4px 8px', 
            background: isExtension ? '#10b981' : '#6366f1', 
            color: '#fff', 
            borderRadius: 4, 
            fontSize: 10, 
            fontWeight: 700, 
            pointerEvents: 'none',
            zIndex: 9999,
            opacity: 0.8
          }}>
            {isExtension ? 'EXTENSION' : 'WEB'}
          </div>
        </AuthProvider>
      </ThemeProvider>
    </Router>
  );
}

export default App;
