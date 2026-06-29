// Zero-Knowledge Password Manager - Background Script (Manifest V3)

let savePasswordIntent = null;
let neverForSites = [];
let cachedVault = [];
let lastSyncedAt = null;
let vaultVersion = 1;

const API = 'http://localhost:5000/api';

// Initial Load
async function init() {
  console.log('[VaultZero] Background Script Initializing...');
  const data = await chrome.storage.local.get(['never_for_sites', 'last_synced_at', 'vault_version']);
  neverForSites = data.never_for_sites || [];
  lastSyncedAt = data.last_synced_at || null;
  vaultVersion = data.vault_version || 1;
  
  const session = await chrome.storage.session.get(['session_state']);
  cachedVault = session?.session_state?.vault || [];

  // Setup Alarm for polling (more reliable than setInterval in MV3)
  chrome.alarms.create('vault-poll', { periodInMinutes: 1 });
}

chrome.runtime.onInstalled.addListener(init);
chrome.runtime.onStartup.addListener(init);

// Sync cachedVault whenever session storage changes
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'session' && changes.session_state) {
    cachedVault = changes.session_state.newValue?.vault || [];
  }
  if (area === 'local' && (changes.never_for_sites || changes.last_synced_at)) {
    if (changes.never_for_sites) neverForSites = changes.never_for_sites.newValue || [];
    if (changes.last_synced_at) lastSyncedAt = changes.last_synced_at.newValue || null;
    if (changes.vault_version) vaultVersion = changes.vault_version.newValue || 1;
  }
});

/**
 * Polling Logic
 */
async function pollForUpdates() {
  try {
    const storage = await chrome.storage.local.get(['auth_token']);
    const session = await chrome.storage.session.get(['session_state']);
    if (!storage.auth_token || !session.session_state?.jwk) return;

    const res = await fetch(`${API}/vault/meta`, {
      headers: { 'Authorization': `Bearer ${storage.auth_token}` }
    });
    
    if (res.ok) {
      const data = await res.json();
      
      // Check for Master Password Change (Version increment)
      if (data.vault_version && data.vault_version > vaultVersion) {
        console.warn('[VaultZero] Master Password changed detected. Forcing lock.');
        
        // Fetch new salt and encrypted DEK so the unlock screen has them
        const vaultRes = await fetch(`${API}/vault`, {
          headers: { 'Authorization': `Bearer ${storage.auth_token}` }
        });
        
        if (vaultRes.ok) {
          const vData = await vaultRes.json();
          await chrome.storage.local.set({ 
            auth_salt: vData.salt,
            encrypted_DEK: vData.encrypted_DEK,
            vault_version: vData.vault_version,
            encrypted_vault: vData.encrypted_vault // technically unchanged but good to have latest
          });
          vaultVersion = vData.vault_version;
        } else if (vaultRes.status === 429) {
          const data = await vaultRes.json().catch(() => ({}));
          handleRateLimit(data.error);
          return;
        }

        // Wipe session key and vault
        await chrome.storage.session.set({ session_state: null });
        chrome.runtime.sendMessage({ action: 'VAULT_LOCKED', reason: 'PASSWORD_CHANGED' });
        return;
      }

      if (data.updated_at && data.updated_at !== lastSyncedAt) {
        console.log('[VaultZero] Background update detected. Syncing...');
        
        const vaultRes = await fetch(`${API}/vault`, {
          headers: { 'Authorization': `Bearer ${storage.auth_token}` }
        });
        
        if (vaultRes.ok) {
          const vaultData = await vaultRes.json();
          const { iv, data } = JSON.parse(vaultData.encrypted_vault);
          const jwk = session.session_state.jwk;
          const key = await crypto.subtle.importKey('jwk', jwk, { name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt']);
          
          const decrypted = await crypto.subtle.decrypt(
            { name: 'AES-GCM', iv: Uint8Array.from(atob(iv), c => c.charCodeAt(0)) },
            key,
            Uint8Array.from(atob(data), c => c.charCodeAt(0))
          );
          const decryptedVault = JSON.parse(new TextDecoder().decode(decrypted));

          await chrome.storage.session.set({ session_state: { ...session.session_state, vault: decryptedVault } });
          await chrome.storage.local.set({ 
            encrypted_vault: vaultData.encrypted_vault,
            last_synced_at: vaultData.updated_at,
            vault_version: vaultData.vault_version
          });
          vaultVersion = vaultData.vault_version;

          chrome.runtime.sendMessage({ action: 'VAULT_UPDATED', payload: decryptedVault });
        } else if (vaultRes.status === 429) {
          const data = await vaultRes.json().catch(() => ({}));
          handleRateLimit(data.error);
          return;
        }
      }
      
      // Successfully communicated, clear any rate limit flag
      resetRateLimit();

    } else if (res.status === 429) {
      const data = await res.json().catch(() => ({}));
      handleRateLimit(data.error);
    }
  } catch (e) {
    // If it's a DOMException, it's likely a network or crypto failure
    const errorMsg = e.message || 'Unknown error';
    console.error(`[VaultZero] Polling error: ${errorMsg}`, e);
  }
}

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === 'vault-poll') pollForUpdates();
});

async function handleRateLimit(errorMsg) {
  const msg = errorMsg || 'Too many requests. Please try again later.';
  console.warn(`[VaultZero] Rate limit exceeded: ${msg}`);
  await chrome.storage.local.set({ 
    rate_limited: true, 
    rate_limit_at: Date.now(),
    rate_limit_msg: msg 
  });
  chrome.runtime.sendMessage({ action: 'RATE_LIMIT_EXCEEDED', payload: { error: msg } });
}

async function resetRateLimit() {
  const data = await chrome.storage.local.get(['rate_limited']);
  if (data.rate_limited) {
    await chrome.storage.local.set({ rate_limited: false });
    chrome.runtime.sendMessage({ action: 'RATE_LIMIT_CLEARED' });
  }
}

// Sync to Cloud function (re-usable)
async function syncToCloud(vault) {
  try {
    const storage = await chrome.storage.local.get(['auth_token']);
    const session = await chrome.storage.session.get(['session_state']);
    if (!storage.auth_token || !session.session_state?.jwk) return false;

    const jwk = session.session_state.jwk;
    const key = await crypto.subtle.importKey('jwk', jwk, { name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt']);
    
    const data = new TextEncoder().encode(JSON.stringify(vault));
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const encrypted = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, data);
    
    const encrypted_vault = JSON.stringify({
      iv: btoa(String.fromCharCode(...iv)),
      data: btoa(String.fromCharCode(...new Uint8Array(encrypted)))
    });

    const response = await fetch(`${API}/vault`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${storage.auth_token}`
      },
      body: JSON.stringify({ encrypted_vault })
    });

    if (response.ok) {
      const resData = await response.json();
      await chrome.storage.local.set({ 
        encrypted_vault, 
        last_synced_at: resData.updated_at 
      });
      // Clear rate limit if successful
      await chrome.storage.local.set({ rate_limited: false });
      return true;
    } else if (response.status === 429) {
      const data = await response.json().catch(() => ({}));
      handleRateLimit(data.error);
    }
    return false;
  } catch (err) {
    return false;
  }
}

// Message Listener
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'GET_MATCHING_CREDENTIALS') {
    pollForUpdates();
    const { domain } = request.payload;
    const d = domain.toLowerCase();
    
    // Fuzzy match: match if domain is part of site, or site is part of domain
    // Also strip common subdomains like 'www.' or 'accounts.' for better matching
    const baseDomain = d.replace(/^(www|accounts|login|m|mobile|sso)\./, '');

    const matches = cachedVault.filter(i => {
       const site = (i.site || '').toLowerCase();
       const url = (i.url || '').toLowerCase();
       const domainInVault = (i.domain || '').toLowerCase();

       const match = site.includes(baseDomain) || 
                     url.includes(baseDomain) || 
                     domainInVault.includes(baseDomain) ||
                     d.includes(domainInVault.replace(/^(www|accounts|login|m|mobile|sso)\./, ''));
       
       return match;
    });
    
    sendResponse(matches);
    return true; 
  }

  if (request.action === 'CAPTURE_LOGIN') {
    const creds = request.payload;
    if (neverForSites.includes(creds.domain)) return;
    const exactMatch = cachedVault.find(i => i.username === creds.username && i.password === creds.password && (i.domain === creds.domain || i.site?.includes(creds.domain)));
    if (exactMatch) return;
    const existingUser = cachedVault.find(i => i.username === creds.username && (i.domain === creds.domain || i.site?.includes(creds.domain)));
    savePasswordIntent = { ...creds, type: existingUser ? 'UPDATE' : 'SAVE', originalId: existingUser ? existingUser.id : null };
    return true;
  }

  if (request.action === 'CHECK_PENDING_SAVE') {
    const { domain } = request.payload;
    sendResponse((savePasswordIntent && savePasswordIntent.domain === domain) ? savePasswordIntent : null);
    return true;
  }

  if (request.action === 'SAVE_CREDENTIAL') {
    const newCred = request.payload;
    savePasswordIntent = null; 
    chrome.storage.session.get(['session_state'], async (session) => {
      const state = session?.session_state;
      if (!state?.vault || !state?.jwk) return;
      let updatedVault;
      if (newCred.type === 'UPDATE' && newCred.originalId) {
        updatedVault = state.vault.map(i => i.id === newCred.originalId ? { ...i, password: newCred.password, updatedAt: new Date().toISOString() } : i);
      } else {
        const newItem = { id: crypto.randomUUID(), title: newCred.title || newCred.domain, site: `https://${newCred.domain}`, username: newCred.username, password: newCred.password, domain: newCred.domain, createdAt: new Date().toISOString() };
        updatedVault = [newItem, ...state.vault];
      }
      await chrome.storage.session.set({ session_state: { ...state, vault: updatedVault } });
      chrome.runtime.sendMessage({ action: 'VAULT_UPDATED', payload: updatedVault });
      await syncToCloud(updatedVault);
    });
    return true;
  }

  if (request.action === 'CLEAR_PENDING_SAVE') {
    savePasswordIntent = null;
    return true;
  }

  if (request.action === 'FORCE_POLL') {
    pollForUpdates();
    sendResponse({ success: true });
    return true;
  }

  if (request.action === 'NEVER_FOR_SITE') {
    const { domain } = request.payload;
    if (!neverForSites.includes(domain)) {
      neverForSites.push(domain);
      chrome.storage.local.set({ never_for_sites: neverForSites });
    }
    return true;
  }

  return true;
});
