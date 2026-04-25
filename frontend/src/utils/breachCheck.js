/**
 * breachCheck.js
 * Password breach detection using HaveIBeenPwned k-anonymity API.
 * Uses SHA-1 and only sends the first 5 characters of the hash.
 */

const cache = new Map();

/**
 * Checks if a password has appeared in a data breach.
 * @param {string} password 
 * @returns {Promise<{ breached: boolean, count: number }>}
 */
export const checkPasswordBreach = async (password) => {
  if (!password) return { breached: false, count: 0 };

  try {
    // 1. Hash password using SHA-1
    const encoder = new TextEncoder();
    const data = encoder.encode(password);
    const hashBuffer = await crypto.subtle.digest('SHA-1', data);
    
    // 2. Convert to uppercase hex string
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    const hashHex = hashArray.map(b => b.toString(16).padStart(2, '0')).join('').toUpperCase();
    
    // 3. Split into prefix (5) and suffix
    const prefix = hashHex.substring(0, 5);
    const suffix = hashHex.substring(5);

    // Check cache
    if (cache.has(prefix)) {
      const results = cache.get(prefix);
      return matchSuffix(suffix, results);
    }

    // 4. Call HIBP Range API
    const response = await fetch(`https://api.pwnedpasswords.com/range/${prefix}`);
    if (!response.ok) throw new Error('HIBP API failure');

    const text = await response.text();
    const results = text.split('\n').map(line => {
      const [hashSuffix, count] = line.split(':');
      return { suffix: hashSuffix.trim(), count: parseInt(count, 10) };
    });

    // Cache results for this prefix
    cache.set(prefix, results);

    return matchSuffix(suffix, results);
  } catch (err) {
    console.error('Breach check failed:', err);
    return { breached: false, count: 0 };
  }
};

const matchSuffix = (suffix, results) => {
  const match = results.find(r => r.suffix === suffix);
  return {
    breached: !!match,
    count: match ? match.count : 0
  };
};

export const isBreached = (item) => {
  if (!item) return false;
  return item.breached === true || (item.breachCount && item.breachCount > 0);
};

export default checkPasswordBreach;
