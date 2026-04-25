/**
 * Bridge for Chrome Extension Messaging and Tab interaction
 */

const isExtension = typeof chrome !== 'undefined' && chrome?.tabs;

/**
 * Normalizes a URL/hostname to its main domain (e.g., login.example.com -> example.com)
 * Handles common multi-level TLDs like co.uk, com.au, etc.
 */
export const normalizeDomain = (url) => {
  if (!url) return '';
  try {
    const parsed = new URL(url.includes('://') ? url : `https://${url}`);
    const hostname = parsed.hostname.toLowerCase();
    
    // Split hostname into parts
    const parts = hostname.split('.');
    
    // Handle cases where hostname is an IP or less than 2 parts
    if (parts.length < 2) return hostname;

    // Common multi-level TLDs
    const multiLevelTLDs = ['co.uk', 'com.au', 'net.au', 'org.uk', 'gov.uk', 'co.jp'];
    const potentialTLD = parts.slice(-2).join('.');
    
    if (multiLevelTLDs.includes(potentialTLD)) {
      return parts.slice(-3).join('.'); // return base.co.uk
    }
    
    // Standard case: return base.com
    return parts.slice(-2).join('.');
  } catch (e) {
    return '';
  }
};

/**
 * Gets the current active tab and its domain
 */
export const getActiveTabInfo = async () => {
  if (!isExtension) return { url: '', domain: '' };

  return new Promise((resolve) => {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (tabs[0]) {
        const url = tabs[0].url || '';
        resolve({
          id: tabs[0].id,
          url: url,
          domain: normalizeDomain(url)
        });
      } else {
        resolve({ url: '', domain: '' });
      }
    });
  });
};

/**
 * Sends a credential to the active tab for autofill
 * Enforces domain matching before transmission
 */
export const triggerAutofill = async (credential, itemDomain) => {
  if (!isExtension) {
    return { success: false, error: 'Extension mode required' };
  }

  const tab = await getActiveTabInfo();
  if (!tab.id) return { success: false, error: 'No active tab found' };

  // DOMAIN VERIFICATION
  const normalizedItemDomain = normalizeDomain(itemDomain || credential.url || credential.site);
  const tabDomain = tab.domain.toLowerCase();
  
  // Allow exact match OR friendly name match (e.g. "google" matches "google.com")
  const isMatch = normalizedItemDomain === tabDomain || 
                 (!normalizedItemDomain.includes('.') && tabDomain.startsWith(normalizedItemDomain));

  if (!isMatch) {
    console.warn(`🔴 Security Warning: Domain Mismatch! Item: ${normalizedItemDomain}, Tab: ${tabDomain}`);
    return { success: false, error: 'Domain Mismatch', detail: `Item: ${normalizedItemDomain}, Page: ${tabDomain}` };
  }

  return new Promise((resolve) => {
    chrome.tabs.sendMessage(tab.id, {
      action: 'FILL_CREDENTIALS',
      payload: {
        username: credential.username,
        password: credential.password
      }
    }, (response) => {
      if (chrome.runtime.lastError) {
        resolve({ success: false, error: 'Connection Error', detail: 'Refresh the page and try again.' });
      } else if (response && response.success) {
        resolve({ success: true });
      } else {
        resolve({ success: false, error: 'No Fields Found', detail: 'Could not find login fields on this page.' });
      }
    });
  });
};
