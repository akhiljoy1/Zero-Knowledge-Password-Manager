import { getPasswordStrength } from './passwordGenerator';

/**
 * Checks if an item's password has been breached.
 * @param {Object} item 
 * @returns {boolean}
 */
export const isBreached = (item) => {
  if (!item) return false;
  return item.breached === true || (item.breachCount && item.breachCount > 0);
};

/**
 * Checks if an item's password is weak (score < 2).
 * @param {Object} item 
 * @returns {boolean}
 */
export const isWeak = (item) => {
  if (!item || !item.password) return false;
  const strength = getPasswordStrength(item.password);
  return strength.score < 2;
};

/**
 * Groups items by plaintext password (normalized) and returns groups of reused password item IDs.
 * Strictly ephemeral results to ensure garbage collection.
 * @param {Array} vault 
 * @returns {Array<Array<string>>} Array of arrays of item IDs
 */
export const getReusedPasswords = (vault) => {
  if (!Array.isArray(vault) || vault.length === 0) return [];

  const passwordMap = new Map();

  for (let i = 0; i < vault.length; i++) {
    const item = vault[i];
    const pwd = item?.password;
    if (typeof pwd !== 'string') continue;

    const normalizedPass = pwd.trim();
    if (!normalizedPass) continue;

    if (!passwordMap.has(normalizedPass)) {
      passwordMap.set(normalizedPass, []);
    }
    passwordMap.get(normalizedPass).push(item.id);
  }

  const reusedGroups = [];
  for (const ids of passwordMap.values()) {
    if (ids.length > 1) {
      reusedGroups.push([...ids]);
    }
  }

  return reusedGroups;
};

/**
 * Calculates deduplicated alert count with minimal memory footprint.
 * @param {Array} vault 
 * @returns {number} Unique alert count
 */
export const getAlertCount = (vault) => {
  if (!Array.isArray(vault) || vault.length === 0) return 0;

  const alertSet = new Set();
  const passwordMap = new Map();

  for (let i = 0; i < vault.length; i++) {
    const item = vault[i];
    if (!item) continue;

    // 1. Breach & Weak checks
    if (isBreached(item) || isWeak(item)) {
      alertSet.add(item.id);
    }

    // 2. Prepare reuse check
    if (typeof item.password === 'string') {
      const normalizedPass = item.password.trim();
      if (normalizedPass) {
        if (!passwordMap.has(normalizedPass)) {
          passwordMap.set(normalizedPass, []);
        }
        passwordMap.get(normalizedPass).push(item.id);
      }
    }
  }

  // 3. Process reuse groups
  for (const ids of passwordMap.values()) {
    if (ids.length > 1) {
      for (let j = 0; j < ids.length; j++) {
        alertSet.add(ids[j]);
      }
    }
  }

  // Final cleanup
  passwordMap.clear();
  const count = alertSet.size;
  alertSet.clear();

  return count;
};
