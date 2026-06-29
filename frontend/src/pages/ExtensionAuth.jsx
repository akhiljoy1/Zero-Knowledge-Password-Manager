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
  const { isRateLimited, token, syncKeys, email, logout, syncError, login } = auth;
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [syncingKeys, setSyncingKeys] = useState(false);

  // ⚡ Proactive Key Sync: Check if Master Password changed on another device
  React.useEffect(() => {
    const checkKeySync = async () => {
      if (!token || token === 'local-session') return;
      
      try {
        setSyncingKeys(true);
        // Specifically sync keys (salt/wrapped DEK) if they changed on another device
        await syncKeys(); 
      } catch (e) {
        console.error('Proactive key sync failed:', e);
      } finally {
        setSyncingKeys(false);
      }
    };
    checkKeySync();
  }, [token, syncKeys]);

  const handleUnlock = async (e) => {
    if (e) e.preventDefault();
    if (isRateLimited) {
      setError(auth.rateLimitMessage || 'Vault is temporarily locked due to too many failed attempts. Please try again later.');
      return;
    }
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

      console.log('🔓 Quick Unlock successful');
      await login(realToken || 'local-session', dek, vault, email);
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
            {syncingKeys ? (
              <Loader2 className="auth-icon spin" size={32} style={{ color: 'var(--brand-primary)' }} />
            ) : (
              <ShieldCheck className="auth-icon" size={32} />
            )}
          </div>
          <h2>Vault Locked</h2>
          <div className="d-flex flex-column align-items-center">
            <p className="user-display mb-0">
              <UserCircle size={14} /> {email}
            </p>
            {syncingKeys && (
              <span style={{ fontSize: '0.65rem', color: 'var(--brand-primary)', fontWeight: 600, marginTop: '4px' }}>
                SYNCING KEYS...
              </span>
            )}
          </div>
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

          {syncError && (
            <div className="auth-error mb-3 d-flex align-items-center gap-2" style={{ color: 'var(--brand-warning)', background: 'rgba(245, 158, 11, 0.1)', padding: '0.75rem', borderRadius: 'var(--radius-md)', fontSize: '0.8rem' }}>
              <AlertTriangle size={16} /> {syncError}
            </div>
          )}

          {error && <div className="auth-error">{error}</div>}

          <button type="submit" className="unlock-btn" disabled={loading}>
            {loading ? <Loader2 className="spin" size={18} /> : 'Unlock Vault'}
          </button>

          <div className="auth-footer">
            <button type="button" className="link-btn" onClick={() => logout(true)}>
              Switch Account
            </button>
          </div>
        </motion.form>
      </div>
    </div>
  );
};

export default ExtensionAuth;
