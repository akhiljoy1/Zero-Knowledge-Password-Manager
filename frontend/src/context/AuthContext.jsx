import React, { createContext, useContext, useState, useRef, useCallback, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { getStorageItem, setStorageItem, removeStorageItem, isExtension, getSessionItem, setSessionItem } from '../utils/storage';
import { encryptVault, decryptVault } from '../crypto';
import axios from 'axios';
import { API_URL } from '../utils/constants';

const AuthContext = createContext(null);

const INACTIVITY_MS = 15 * 60 * 1000; 
const POLLING_INTERVAL_MS = 5000; // 5 seconds for "instant" feel

export const AuthProvider = ({ children }) => {
  const [token,  setToken]  = useState(null);
  const [dek,    setDek]    = useState(null);   
  const [vault,  setVault]  = useState([]);     
  const [email,  setEmail]  = useState('');
  const [loading, setLoading] = useState(true);
  const [isLocked, setIsLocked] = useState(false);
  const [hasLocalVault, setHasLocalVault] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState(null);
  const [vaultVersion, setVaultVersion] = useState(1);
  const [syncError, setSyncError] = useState(null); // To detect password changes elsewhere

  const inactivityTimer = useRef(null);
  const pollingTimer = useRef(null);
  
  // ── Session Recovery ────────────────────────────────────────────────────────
  useEffect(() => {
    const init = async () => {
      const savedEmail = await getStorageItem('auth_email');
      const savedToken = await getStorageItem('auth_token');
      const savedSyncAt = await getStorageItem('last_synced_at');
      
      if (savedEmail) {
        setEmail(savedEmail);
        setLastSyncedAt(savedSyncAt);
        const savedVersion = await getStorageItem('vault_version');
        if (savedVersion) setVaultVersion(parseInt(savedVersion));
        
        const localVaultData = await getStorageItem('encrypted_vault');
        const localDEK = await getStorageItem('encrypted_DEK');
        const localSalt = await getStorageItem('auth_salt');
        
        if (localVaultData && localDEK && localSalt) {
          setHasLocalVault(true);
          setIsLocked(true);
        } else if (localVaultData) {
          // Clean up orphaned vault data to prevent lock screen crash
          await removeStorageItem('encrypted_vault');
        }
        
        const sessionData = await getSessionItem('session_state');
        if (sessionData && sessionData.jwk) {
          try {
            const importedDek = await crypto.subtle.importKey(
              'jwk', sessionData.jwk, { name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt']
            );
            setDek(importedDek);
            setVault(sessionData.vault || []);
            setToken(savedToken || (isExtension ? 'local-session' : null));
            setIsLocked(false);
          } catch (e) {
            console.error('Failed to restore session key:', e);
          }
        } else if (!isExtension && savedToken) {
          setToken(savedToken);
        }
      }
      setLoading(false);
    };
    init();
  }, []);

  // ── Sync Logic ─────────────────────────────────────────────────────────────
  
  const fetchVault = useCallback(async (currentToken = token, currentDek = dek) => {
    if (!currentToken || !currentDek || currentToken === 'local-session') return;
    
    try {
      const res = await axios.get(`${API_URL}/vault`, {
        headers: { Authorization: `Bearer ${currentToken}` }
      });
      
      if (res.data.encrypted_vault) {
        const decrypted = await decryptVault(res.data.encrypted_vault, currentDek);
        setVault(decrypted);
        setLastSyncedAt(res.data.updated_at);
        setVaultVersion(res.data.vault_version);
        
        await setStorageItem('encrypted_vault', res.data.encrypted_vault);
        await setStorageItem('last_synced_at', res.data.updated_at);
        await setStorageItem('vault_version', res.data.vault_version.toString());
        
        const jwk = await crypto.subtle.exportKey('jwk', currentDek);
        await setSessionItem('session_state', { jwk, vault: decrypted });
        
        return decrypted;
      }
    } catch (err) {
      console.error('Failed to fetch vault:', err);
    }
  }, [token, dek]);

  const updateVault = useCallback(async (newVault, options = { syncCloud: true }) => {
    // 1. Local Update
    setVault(newVault);
    
    if (dek) {
      try {
        const jwk = await crypto.subtle.exportKey('jwk', dek);
        await setSessionItem('session_state', { jwk, vault: newVault });
        
        const encrypted = await encryptVault(newVault, dek);
        await setStorageItem('encrypted_vault', encrypted);

        // 2. Cloud Sync (if token is real)
        if (options.syncCloud && token && token !== 'local-session') {
          const res = await axios.put(`${API_URL}/vault`, 
            { encrypted_vault: encrypted },
            { headers: { Authorization: `Bearer ${token}` } }
          );
          if (res.data.updated_at) {
            setLastSyncedAt(res.data.updated_at);
            setVaultVersion(res.data.vault_version);
            await setStorageItem('last_synced_at', res.data.updated_at);
            await setStorageItem('vault_version', res.data.vault_version.toString());
          }
        }
      } catch (e) {
        console.error('Vault sync failed:', e);
        throw e; // Propagate to UI for toast handling
      }
    }
  }, [dek, token]);

  // ── Polling ───────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!token || token === 'local-session' || isLocked) {
      if (pollingTimer.current) clearInterval(pollingTimer.current);
      return;
    }

    const poll = async () => {
      try {
        const res = await axios.get(`${API_URL}/vault/meta`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        
        if (res.data.vault_version && res.data.vault_version > vaultVersion) {
          console.log('🔒 Master password change detected from another device!');
          setSyncError('Your Master Password has changed. Please unlock again.');
          // Reset session but keep the account data for the unlock screen
          setDek(null);
          setIsLocked(true);
          await setSessionItem('session_state', null);
          return;
        }

        if (res.data.updated_at && res.data.updated_at !== lastSyncedAt) {
          console.log('☁️ New vault version detected on server. Fetching...');
          await fetchVault();
        }
      } catch (e) {
        // Silently handle polling errors (e.g. offline)
      }
    };

    pollingTimer.current = setInterval(poll, POLLING_INTERVAL_MS);
    
    // ⚡ Trigger immediate sync check on window focus
    const onFocus = () => poll();
    window.addEventListener('focus', onFocus);

    return () => {
      clearInterval(pollingTimer.current);
      window.removeEventListener('focus', onFocus);
    };
  }, [token, lastSyncedAt, isLocked, fetchVault]);

  // ── Auth actions ──────────────────────────────────────────────────────────
  const login = useCallback(async (tok, dekKey, vaultArr, userEmail, credentials) => {
    await setStorageItem('auth_token', tok);
    await setStorageItem('auth_email', userEmail);
    
    if (credentials) {
      await setStorageItem('encrypted_vault', credentials.encrypted_vault);
      await setStorageItem('encrypted_DEK',   credentials.encrypted_DEK);
      await setStorageItem('auth_salt',       credentials.salt);
      
      if (isExtension) setHasLocalVault(true);
    }

    setToken(tok);
    setDek(dekKey);
    setVault(vaultArr);
    setEmail(userEmail);
    setIsLocked(false);
    setSyncError(null);

    if (credentials && credentials.vault_version) {
       setVaultVersion(credentials.vault_version);
       await setStorageItem('vault_version', credentials.vault_version.toString());
    }

    if (dekKey) {
      try {
        const jwk = await crypto.subtle.exportKey('jwk', dekKey);
        await setSessionItem('session_state', { jwk, vault: vaultArr });
      } catch (e) {
        console.error('Failed to export session key:', e);
      }
    }
    
    // Initial fetch to get the timestamp
    if (tok && tok !== 'local-session') {
      try {
        const res = await axios.get(`${API_URL}/vault/meta`, {
          headers: { Authorization: `Bearer ${tok}` }
        });
        if (res.data.updated_at) {
          setLastSyncedAt(res.data.updated_at);
          await setStorageItem('last_synced_at', res.data.updated_at);
        }
      } catch(e) {}
    }
  }, []);

  const logout = useCallback(async (hard = true) => {
    if (hard) {
      await removeStorageItem('auth_token');
      await removeStorageItem('auth_email');
      await removeStorageItem('encrypted_vault');
      await removeStorageItem('encrypted_DEK');
      await removeStorageItem('auth_salt');
      await removeStorageItem('last_synced_at');
      // 🛡️ PIN state is preserved for this device
      setHasLocalVault(false);
      setEmail('');
      setLastSyncedAt(null);
    }

    if (isExtension) {
      await setSessionItem('session_state', null);
    }

    setVault([]); 
    setDek(null);
    setToken(null);
    setSyncError(null);
    setIsLocked(hard ? false : true);
    
    if (inactivityTimer.current) {
      clearTimeout(inactivityTimer.current);
      inactivityTimer.current = null;
    }
  }, []);

  // ── Auto-lock ────────────────────────────────────────────────────────────
  const resetTimer = useCallback(() => {
    if (inactivityTimer.current) clearTimeout(inactivityTimer.current);
    inactivityTimer.current = setTimeout(() => {
      logout(false);
    }, INACTIVITY_MS);
  }, [logout]);

  useEffect(() => {
    if (!dek) return;
    const events = ['mousedown', 'keydown', 'touchstart', 'scroll'];
    const handler = () => resetTimer();
    events.forEach(e => window.addEventListener(e, handler, { passive: true }));
    resetTimer(); 
    return () => {
      events.forEach(e => window.removeEventListener(e, handler));
      if (inactivityTimer.current) clearTimeout(inactivityTimer.current);
    };
  }, [dek, resetTimer]);

  // ── Master Password Change ───────────────────────────────────────────────
  const changeMasterPassword = useCallback(async (currentPassword, newPassword) => {
    try {
      const currentSalt = await getStorageItem('auth_salt');
      const currentEncryptedDEK = await getStorageItem('encrypted_DEK');
      
      if (!currentSalt || !currentEncryptedDEK || !token) {
        throw new Error('Required security data not found.');
      }

      // 1. Verify current password by deriving KEK and unwrapping DEK
      const { deriveKEK, unwrapDEK, wrapDEK, randomBase64 } = await import('../crypto');
      const oldKek = await deriveKEK(currentPassword, currentSalt);
      let unlockedDek;
      try {
        unlockedDek = await unwrapDEK(currentEncryptedDEK, oldKek);
      } catch (e) {
        throw new Error('Incorrect current master password.');
      }

      // 2. Generate new salt and new KEK
      const newSalt = randomBase64(32);
      const newKek = await deriveKEK(newPassword, newSalt);

      // 3. Re-wrap the SAME DEK with new KEK
      const newEncryptedDEK = await wrapDEK(unlockedDek, newKek);

      // 4. Update backend
      const res = await axios.put(`${API_URL}/auth/update-key`, {
        encrypted_DEK: newEncryptedDEK,
        salt: newSalt
      }, {
        headers: { Authorization: `Bearer ${token}` }
      });

      if (res.data.success) {
        // 5. Update local storage and state
        await setStorageItem('auth_salt', newSalt);
        await setStorageItem('encrypted_DEK', newEncryptedDEK);
        await setStorageItem('vault_version', res.data.vault_version.toString());
        setVaultVersion(res.data.vault_version);
        
        // Update session state jwk since salt/kek changed (actually DEK didn't change, but salt did)
        // Wait, DEK itself is the same, so jwk is the same. No need to update session_state.vault or jwk.
        return true;
      }
    } catch (err) {
      console.error('Password change failed:', err);
      throw err;
    }
  }, [token]);

  // ── Extension Message Listener ──
  useEffect(() => {
    if (!isExtension) return;
    const messageHandler = (message) => {
      if (message.action === 'VAULT_UPDATED') {
        setVault(message.payload);
      }
    };
    chrome.runtime.onMessage.addListener(messageHandler);
    return () => chrome.runtime.onMessage.removeListener(messageHandler);
  }, []);

  return (
    <AuthContext.Provider value={{ 
      token, dek, vault, email, loading, isLocked, hasLocalVault, lastSyncedAt, vaultVersion, syncError,
      login, logout, updateVault, fetchVault, setIsLocked, changeMasterPassword
    }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
};
