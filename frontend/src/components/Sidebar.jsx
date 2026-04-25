import React from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  Key, Lock, Settings, LogOut,
  Bell, Shield, Wand2
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

import { useTheme } from '../context/ThemeContext';
import { Moon, Sun } from 'lucide-react';

const Sidebar = ({ alertCount = 0 }) => {
  const { email, vault, logout } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const vaultCount = vault?.length || 0;

  const nav = [
    { to: '/dashboard', icon: <Key size={18} />,    label: 'My Vault',    badge: vaultCount > 0 ? vaultCount : null },
    { to: '/passwords', icon: <Lock size={18} />,   label: 'Passwords',   badge: null },
    { to: '/generator', icon: <Wand2 size={18} />,  label: 'Generator',   badge: null },
    { to: '/alerts',    icon: <Bell size={18} />,     label: 'Alerts',      badge: alertCount > 0 ? alertCount : null },
    { to: '/settings',  icon: <Settings size={18} />, label: 'Settings',    badge: null },
  ];

  const displayEmail = email || 'Vault User';
  const avatarLetter = displayEmail.charAt(0).toUpperCase();

  const handleLogout = () => {
    logout();
    navigate('/auth');
  };

  return (
    <aside className="dashboard-sidebar">
      {/* Brand */}
      <div className="sidebar-header">
        <div className="d-flex align-items-center gap-2">
          <div style={{
            width: 36, height: 36,
            background: 'linear-gradient(135deg,var(--brand-primary),var(--brand-secondary))',
            borderRadius: 10, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0
          }}>
            <Shield size={20} color="#fff" />
          </div>
          <div>
            <div className="sidebar-brand">VaultZero</div>
            <div className="sidebar-version">v2.5.0 · ZK</div>
          </div>
        </div>
      </div>

      {/* User */}
      <div className="sidebar-user">
        <div className="user-avatar">{avatarLetter}</div>
        <div>
          <span className="user-name" style={{ maxWidth: 160, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', display: 'block' }}>
            {displayEmail}
          </span>
          <span className="user-status">Vault Unlocked</span>
        </div>
      </div>

      {/* Navigation */}
      <nav className="sidebar-nav">
        <div className="sidebar-nav-label">Workspace</div>
        {nav.map(item => (
          <NavLink
            key={item.to}
            to={item.to}
            className={({ isActive }) => `nav-item-link ${isActive ? 'active' : ''}`}
          >
            <span className="nav-icon">{item.icon}</span>
            <span>{item.label}</span>
            {item.badge != null && (
               <span className={`nav-badge ${item.to === '/alerts' ? 'alert-badge-animate' : ''}`}>
                 {item.badge}
               </span>
            )}
          </NavLink>
        ))}
      </nav>

      {/* Footer Actions */}
      <div className="sidebar-footer">
        <div className="d-flex gap-2 w-100">
          <button className="theme-toggle-btn" onClick={toggleTheme} title="Toggle Dark/Light Mode">
            {isDark ? <Sun size={18} /> : <Moon size={18} />}
          </button>
          <button className="sidebar-logout-btn flex-1" onClick={handleLogout}>
            <LogOut size={18} />
            <span>Lock Vault</span>
          </button>
        </div>
      </div>

      <style>{`
        .alert-badge-animate {
          animation: badgePop 0.3s cubic-bezier(0.175, 0.885, 0.32, 1.275);
          background: #ef4444 !important; /* Always red for visibility of issues */
          box-shadow: 0 0 10px rgba(239, 68, 68, 0.4);
        }
        @keyframes badgePop {
          0% { transform: scale(0.5); opacity: 0; }
          100% { transform: scale(1); opacity: 1; }
        }
      `}</style>
    </aside>
  );
};

export default Sidebar;
