import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Lock, Loader2, ShieldCheck, UserCircle, AlertTriangle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { deriveKEK, unwrapDEK, decryptVault } from '../crypto';
import { getStorageItem } from '../utils/storage';

const ExtensionAuth = () => {
  const navigate = useNavigate();
  const auth = useAuth();
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleUnlock = async (e) => {
    if (e) e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const salt = await getStorageItem('auth_salt');
      const encrypted_DEK = await getStorageItem('encrypted_DEK');
      const encrypted_vault = await getStorageItem('encrypted_vault');

      // If missing local vault data, we can't decrypt offline — need full login
      if (!salt || !encrypted_DEK || !encrypted_vault) {
        setError('No local vault found. Please use "Switch Account" to log in.');
        setLoading(false);
        return;
      }

      const kek = await deriveKEK(password, salt);
      const dek = await unwrapDEK(encrypted_DEK, kek);
      const vault = await decryptVault(encrypted_vault, dek);
      const realToken = await getStorageItem('auth_token');

      auth.login(realToken || 'local-session', dek, vault, auth.email);
      navigate('/dashboard');
    } catch (err) {
      console.error('ExtensionAuth unlock error:', err);
      setError('Incorrect master password. If you recently reset your vault, please click "Switch Account" to log in again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="extension-auth">
      <div className="extension-auth-card">
        <div className="auth-header">
          <div className="auth-icon-wrapper">
            <ShieldCheck className="auth-icon" size={32} />
          </div>
          <h2>Vault Locked</h2>
          <p className="user-display">
            <UserCircle size={14} /> {auth.email}
          </p>
        </div>

        <motion.form
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          onSubmit={handleUnlock}
          className="unlock-form"
        >
          <div className="form-field">
            <label>Master Password</label>
            <div className="input-with-icon">
              <Lock size={16} className="field-icon" />
              <input
                type="password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                placeholder="Enter password to unlock"
                autoFocus
              />
            </div>
          </div>

          {auth.syncError && (
            <div className="auth-error mb-3 d-flex align-items-center gap-2" style={{ color: 'var(--brand-warning)', background: 'rgba(245, 158, 11, 0.1)', padding: '0.75rem', borderRadius: 'var(--radius-md)', fontSize: '0.8rem' }}>
              <AlertTriangle size={16} /> {auth.syncError}
            </div>
          )}

          {error && <div className="auth-error">{error}</div>}

          <button type="submit" className="unlock-btn" disabled={loading}>
            {loading ? <Loader2 className="spin" size={18} /> : 'Unlock Vault'}
          </button>

          <div className="auth-footer">
            <button type="button" className="link-btn" onClick={() => auth.logout(true)}>
              Switch Account
            </button>
          </div>
        </motion.form>
      </div>
    </div>
  );
};

export default ExtensionAuth;
