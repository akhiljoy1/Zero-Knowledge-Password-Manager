import React, { useState } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Lock, Mail, Eye, EyeOff, Loader2, ShieldCheck, ArrowLeft } from 'lucide-react';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import { API_URL } from '../utils/constants';
import {
  randomBase64,
  deriveKEK,
  generateDEK,
  wrapDEK,
  unwrapDEK,
  encryptVault,
  decryptVault,
} from '../crypto';

const API = API_URL;

import { isExtension, setStorageItem, getStorageItem } from '../utils/storage';

const AuthPage = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const auth = useAuth();
  const defaultTab = location.state?.tab || 'login';

  const [tab,      setTab]      = useState(defaultTab);
  const [email,    setEmail]    = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [loading,  setLoading]  = useState(false);
  const [error,    setError]    = useState('');
  const [success,  setSuccess]  = useState('');

  const reset = () => { 
    setError(''); 
    setSuccess(''); 
    setEmail('');
    setPassword('');
    // Clear rate limit UI state when switching tabs so user can try again
    auth.setIsRateLimited(false);
    auth.setRateLimitMessage('');
  };

  const handleRegister = async () => {
    const salt = randomBase64(32);
    const kek = await deriveKEK(password, salt);
    const dek = await generateDEK();
    const encrypted_vault = await encryptVault([], dek);
    const encrypted_DEK = await wrapDEK(dek, kek);

    if (isExtension) {
      // 🛡️ Extension Mode: Save locally first for recovery
      await setStorageItem('encrypted_vault', encrypted_vault);
      await setStorageItem('encrypted_DEK',   encrypted_DEK);
      await setStorageItem('auth_salt',       salt);
    }

    // 🛡️ Cloud Sync: Always register on backend for persistence
    const res = await axios.post(`${API}/auth/register`, {
      email,
      salt,
      encrypted_vault,
      encrypted_DEK,
    });

    return { 
      token: res.data.token, 
      dek, 
      vault: [], 
      credentials: { salt, encrypted_vault, encrypted_DEK } 
    };
  };

  const handleLogin = async () => {
    let salt, encrypted_DEK, encrypted_vault, token;
    let localFound = false;

    if (isExtension) {
      // 🛡️ Strategy A: Try local recovery first for ZK blobs
      const storedVault = await getStorageItem('encrypted_vault');
      const storedSalt = await getStorageItem('auth_salt');
      const storedDEK = await getStorageItem('encrypted_DEK');
      
      if (storedVault && storedSalt && storedDEK) {
        salt = storedSalt;
        encrypted_DEK = storedDEK;
        encrypted_vault = storedVault;
        localFound = true;
      }
    }

    // 🛡️ Strategy B: Always attempt to fetch a real token from the backend
    let res;
    try {
      res = await axios.post(`${API}/auth/login`, { email });
      token = res.data.token;
      
      // Always prioritize server data if it exists (handles re-registration/cross-device updates)
      if (res.data.salt && res.data.encrypted_DEK) {
        salt = res.data.salt;
        encrypted_DEK = res.data.encrypted_DEK;
        encrypted_vault = res.data.encrypted_vault;
      }
    } catch (err) {
      if (err.response?.status === 429) {
        throw err; // Don't fallback to local session if rate limited
      }
      if (localFound) {
        token = 'local-session';
      } else {
        throw new Error(err.response?.data?.error || 'Vault not found locally or on server.');
      }
    }

    const kek = await deriveKEK(password, salt);
    const dek = await unwrapDEK(encrypted_DEK, kek);
    
    let vault = [];
    if (encrypted_vault) {
      try {
        vault = await decryptVault(encrypted_vault, dek);
      } catch {
        vault = [];
      }
    }

    return { 
      token, dek, vault, 
      credentials: { 
        salt, encrypted_DEK, encrypted_vault,
        auto_lock: res?.data?.auto_lock,
        clear_clipboard: res?.data?.clear_clipboard,
        vault_version: res?.data?.vault_version
      } 
    };
  };

  const handleSubmit = async (e) => {
    if (e) e.preventDefault();
    setError(''); setSuccess('');

    if (!email || !password) {
      setError('Please fill all fields.');
      return;
    }
    
    if (auth.isRateLimited) {
      setError(auth.rateLimitMessage || 'Access temporarily blocked due to rate limiting. Please try again later.');
      return;
    }

    setLoading(true);
    try {
      const { token, dek, vault, credentials } = (tab === 'register')
        ? await handleRegister()
        : await handleLogin();

      await auth.login(token, dek, vault, email, credentials);
      setSuccess('Vault unlocked! Redirecting…');
      setTimeout(() => navigate('/dashboard'), 900);

    } catch (err) {
      console.error('Auth error:', err);
      if (err.message === 'Incorrect master password') {
        setError('Incorrect master password.');
      } else {
        setError(err.response?.data?.error || err.message || 'Authentication failed.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <div style={{ position: 'absolute', top: 24, left: 24, zIndex: 10 }}>
        <Link to="/" style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--text-secondary)', textDecoration: 'none', fontSize: '0.9rem', fontWeight: 600 }}>
          <ArrowLeft size={18} /> Back
        </Link>
      </div>

      <motion.div
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.7, ease: [0.4, 0, 0.2, 1] }}
        className="auth-card"
      >
        <div className="auth-logo">🛡️</div>

        <div className="tab-switch">
          <button className={tab === 'login' ? 'active' : ''} onClick={() => { setTab('login'); reset(); }}>Sign In</button>
          <button className={tab === 'register' ? 'active' : ''} onClick={() => { setTab('register'); reset(); }}>Create Account</button>
        </div>

        <AnimatePresence mode="wait">
          <motion.div key={tab} initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} transition={{ duration: 0.3 }}>
            <h1 className="auth-title">
              {tab === 'login' ? 'Welcome back' : 'Create your vault'}
            </h1>
            <p className="auth-subtitle">
              {tab === 'login' ? 'Sign in to access your secure passwords.' : 'Your vault will be encrypted locally in your browser.'}
            </p>

            {error && <div className="alert alert-danger mb-3">⚠️ {error}</div>}
            {success && <div className="alert alert-success mb-3">✅ {success}</div>}

            <form onSubmit={handleSubmit}>
              <div className="form-field">
                <label>Email address</label>
                <div className="position-relative">
                  <span className="field-icon"><Mail size={16} /></span>
                  <input 
                    type="email" 
                    value={email} 
                    onChange={e => {
                      setEmail(e.target.value);
                      if (auth.isRateLimited) {
                        auth.setIsRateLimited(false);
                        auth.setRateLimitMessage('');
                      }
                    }} 
                    placeholder="you@example.com" 
                    required 
                  />
                </div>
              </div>

              <div className="form-field">
                <label>Master Password</label>
                <div className="position-relative">
                  <span className="field-icon"><Lock size={16} /></span>
                  <input
                    type={showPass ? 'text' : 'password'}
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    placeholder={tab === 'login' ? 'Enter master password' : 'Enter a strong master password'}
                    required
                    style={{ paddingRight: '3rem' }}
                  />
                  <button type="button" onClick={() => setShowPass(!showPass)} className="pass-toggle">
                    {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              <div className="security-notice">
                <ShieldCheck size={18} style={{ color: 'var(--brand-success)', flexShrink: 0, marginTop: 1 }} />
                <span>
                  <strong>Zero-Knowledge:</strong> Decryption happens 100% locally. We never see your master password.
                </span>
              </div>

              <button type="submit" className="btn-brand w-100 justify-content-center" disabled={loading}>
                {loading ? <><Loader2 size={18} className="spin-icon" /> Working...</> : 
                 tab === 'login' ? 'Sign In' : 'Create Vault'}
              </button>
            </form>
          </motion.div>
        </AnimatePresence>
      </motion.div>
    </div>
  );
};

export default AuthPage;