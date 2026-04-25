import React from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { Shield, Moon, Sun } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';

const Navbar = ({ transparent = false }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const { isDark, toggleTheme } = useTheme();

  return (
    <nav className="navbar navbar-expand-lg branded-navbar sticky-top">
      <div className="container">
        <Link className="navbar-brand d-flex align-items-center gap-2" to="/">
          <div style={{
            width: 36, height: 36,
            background: 'linear-gradient(135deg, var(--brand-primary), var(--brand-secondary))',
            borderRadius: 10,
            display: 'flex', alignItems: 'center', justifyContent: 'center'
          }}>
            <Shield size={20} color="#fff" />
          </div>
          VaultZero
        </Link>

        <button
          className="navbar-toggler border-0"
          type="button"
          data-bs-toggle="collapse"
          data-bs-target="#navMain"
        >
          <span className="navbar-toggler-icon" />
        </button>

        <div className="collapse navbar-collapse" id="navMain">
          <ul className="navbar-nav me-auto ms-4 gap-1">
            <li className="nav-item">
              <a className="nav-link" href="#features">Features</a>
            </li>
            <li className="nav-item">
              <a className="nav-link" href="#security">Security</a>
            </li>
            <li className="nav-item">
              <a className="nav-link" href="#about">About</a>
            </li>
          </ul>
          <div className="d-flex gap-3 align-items-center">
            <button 
              onClick={toggleTheme} 
              className="glass-btn me-2" 
              style={{ border: 'none', background: 'rgba(99, 102, 241, 0.06)', borderRadius: 'var(--radius-md)', padding: '0.6rem', color: 'var(--text-secondary)' }}
            >
              {isDark ? <Sun size={20} /> : <Moon size={20} />}
            </button>
            <Link to="/auth" state={{ tab: 'login' }} className="btn-outline-brand" style={{ padding: '0.5rem 1.25rem', fontSize: '0.9rem' }}>
              Sign In
            </Link>
            <Link to="/auth" state={{ tab: 'register' }} className="btn-brand" style={{ padding: '0.5rem 1.25rem', fontSize: '0.9rem' }}>
              Get Started
            </Link>
          </div>
        </div>
      </div>
    </nav>
  );
};

export default Navbar;
