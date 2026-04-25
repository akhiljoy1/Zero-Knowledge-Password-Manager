/**
 * crypto.js — Zero-Knowledge Client-Side Cryptography
 *
 * Architecture: KEK + DEK
 *   - KEK (Key Encryption Key)  : derived from master password via PBKDF2
 *   - DEK (Data Encryption Key) : random AES-GCM key that encrypts the vault
 *   - encrypted_DEK             : DEK encrypted with KEK  (stored in DB)
 *   - encrypted_vault           : vault JSON encrypted with DEK (stored in DB)
 *
 * The backend NEVER sees: plaintext password, KEK, DEK, or decrypted vault.
 */

// ─── Helpers ────────────────────────────────────────────────────────────────

/** Encode ArrayBuffer → Base64 string */
export const bufToBase64 = (buf) =>
  btoa(String.fromCharCode(...new Uint8Array(buf)));

/** Decode Base64 string → ArrayBuffer */
export const base64ToBuf = (b64) =>
  Uint8Array.from(atob(b64), c => c.charCodeAt(0)).buffer;

/** Generate cryptographically random bytes and return as Base64 */
export const randomBase64 = (byteLen) =>
  bufToBase64(crypto.getRandomValues(new Uint8Array(byteLen)).buffer);

// ─── Key Derivation (PBKDF2) ────────────────────────────────────────────────

/**
 * Derive a Key Encryption Key (KEK) from the master password and a salt.
 * Uses PBKDF2 with SHA-256 and 250,000 iterations.
 *
 * @param {string} masterPassword — the user's plaintext master password
 * @param {string} saltB64        — Base64-encoded salt
 * @returns {CryptoKey}           — AES-GCM 256-bit KEK (non-extractable)
 */
export const deriveKEK = async (masterPassword, saltB64) => {
  const enc      = new TextEncoder();
  const keyMat   = await crypto.subtle.importKey(
    'raw', enc.encode(masterPassword), { name: 'PBKDF2' }, false, ['deriveKey']
  );
  return crypto.subtle.deriveKey(
    {
      name:       'PBKDF2',
      salt:       base64ToBuf(saltB64),
      iterations: 250_000,
      hash:       'SHA-256',
    },
    keyMat,
    { name: 'AES-GCM', length: 256 },
    false,          // not extractable — KEK never leaves subtle
    ['wrapKey', 'unwrapKey']
  );
};

// ─── DEK Generation ─────────────────────────────────────────────────────────

/**
 * Generate a fresh 256-bit AES-GCM Data Encryption Key (DEK).
 * @returns {CryptoKey}
 */
export const generateDEK = () =>
  crypto.subtle.generateKey(
    { name: 'AES-GCM', length: 256 },
    true,           // extractable so it can be wrapped with KEK
    ['encrypt', 'decrypt']
  );

// ─── DEK Wrapping (encrypt DEK with KEK) ────────────────────────────────────

/**
 * Wrap (encrypt) the DEK using the KEK.
 * @param {CryptoKey} dek
 * @param {CryptoKey} kek
 * @returns {string} JSON → { iv: string, data: string } (both Base64)
 */
export const wrapDEK = async (dek, kek) => {
  const iv          = crypto.getRandomValues(new Uint8Array(12));
  const wrappedBuf  = await crypto.subtle.wrapKey('raw', dek, kek, { name: 'AES-GCM', iv });
  return JSON.stringify({ iv: bufToBase64(iv.buffer), data: bufToBase64(wrappedBuf) });
};

/**
 * Unwrap (decrypt) the DEK using the KEK.
 * Throws if the KEK is wrong (wrong master password).
 * @param {string}    wrappedDEKJson — JSON from wrapDEK
 * @param {CryptoKey} kek
 * @returns {CryptoKey} DEK
 */
export const unwrapDEK = async (wrappedDEKJson, kek) => {
  const { iv, data } = JSON.parse(wrappedDEKJson);
  return crypto.subtle.unwrapKey(
    'raw',
    base64ToBuf(data),
    kek,
    { name: 'AES-GCM', iv: base64ToBuf(iv) },
    { name: 'AES-GCM', length: 256 },
    true,
    ['encrypt', 'decrypt']
  );
};

// ─── Vault Encryption / Decryption ──────────────────────────────────────────

/**
 * Encrypt a vault payload (any JSON-serialisable object) with the DEK.
 * @param {any}       vaultData — plain JS value (will be JSON-stringified)
 * @param {CryptoKey} dek
 * @returns {string} JSON → { iv: string, data: string }
 */
export const encryptVault = async (vaultData, dek) => {
  if (!dek) throw new Error('Called encrypt() without a session key');
  const enc        = new TextEncoder();
  const iv         = crypto.getRandomValues(new Uint8Array(12));
  const cipherBuf  = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    dek,
    enc.encode(JSON.stringify(vaultData))
  );
  return JSON.stringify({ iv: bufToBase64(iv.buffer), data: bufToBase64(cipherBuf) });
};

/**
 * Decrypt vault data using the DEK.
 * Throws on incorrect DEK.
 * @param {string}    encryptedVaultJson — JSON from encryptVault
 * @param {CryptoKey} dek
 * @returns {any}     original JS value
 */
export const decryptVault = async (encryptedVaultJson, dek) => {
  const { iv, data } = JSON.parse(encryptedVaultJson);
  const plainBuf     = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: base64ToBuf(iv) },
    dek,
    base64ToBuf(data)
  );
  return JSON.parse(new TextDecoder().decode(plainBuf));
};

