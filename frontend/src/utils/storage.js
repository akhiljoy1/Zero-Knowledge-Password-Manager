/**
 * Storage wrapper to abstract differences between Web (localStorage) and Chrome Extension (chrome.storage.local)
 */

const SENSITIVE_KEYS = ["password", "vault", "decryptedVault", "dek", "masterKey", "secret"];

// MORE ROBUST DETECTION: Check both runtime.id and location protocol
export const isExtension = typeof window !== 'undefined' && 
  (!!window.chrome?.runtime?.id || window.location.protocol === 'chrome-extension:');

const isSensitive = (key, value) => {
  const lKey = key.toLowerCase();
  
  // 🛡️ Allow encrypted blobs even if they contain "vault" or "dek" in the name
  if (lKey.startsWith('encrypted_')) return false;
  if (lKey.includes('salt')) return false;

  if (SENSITIVE_KEYS.some(k => lKey === k.toLowerCase())) return true;
  const str = JSON.stringify(value).toLowerCase();
  for (const k of SENSITIVE_KEYS) {
    if (k === 'vault') {
      if (str.includes('"vault":') || str.includes('"decryptedvault":')) return true;
    } else if (str.includes(`"${k.toLowerCase()}":`)) {
      return true;
    }
  }
  return false;
};

export const setStorageItem = async (key, value) => {
  if (isSensitive(key, value)) {
    console.error(`🔴 Security Block: Attempted to store sensitive data under key "${key}"`);
    return;
  }
  if (isExtension) {
    return new Promise((resolve) => {
      chrome.storage.local.set({ [key]: value }, () => resolve());
    });
  } else {
    localStorage.setItem(key, JSON.stringify(value));
  }
};

export const getStorageItem = async (key) => {
  if (isExtension) {
    return new Promise((resolve) => {
      chrome.storage.local.get([key], (result) => resolve(result[key]));
    });
  } else {
    const val = localStorage.getItem(key);
    try { return val ? JSON.parse(val) : null; } catch (e) { return val; }
  }
};

/**
 * Session storage (ephemeral, lasts until browser closed or extension reloaded)
 * In extension, uses chrome.storage.session (MV3 restricted to extension context)
 */
export const setSessionItem = async (key, value) => {
  if (isExtension && chrome.storage.session) {
    return new Promise((resolve) => {
      chrome.storage.session.set({ [key]: value }, () => resolve());
    });
  } else {
    sessionStorage.setItem(key, JSON.stringify(value));
  }
};

export const getSessionItem = async (key) => {
  if (isExtension && chrome.storage.session) {
    return new Promise((resolve) => {
      try {
        chrome.storage.session.get([key], (result) => resolve(result[key]));
      } catch (e) { 
        console.warn('Session storage access failed:', e);
        resolve(null);
      }
    });
  } else {
    const val = sessionStorage.getItem(key);
    try { return val ? JSON.parse(val) : null; } catch (e) { return val; }
  }
};

export const removeStorageItem = async (key) => {
  if (isExtension) {
    return new Promise((resolve) => {
      chrome.storage.local.remove([key], () => resolve());
    });
  } else {
    localStorage.removeItem(key);
  }
};

export const clearStorage = async () => {
  if (isExtension) {
    return new Promise((resolve) => {
      chrome.storage.local.clear(() => resolve());
    });
  } else {
    localStorage.clear();
  }
};
