require('dotenv').config();
const express = require('express');
const cors = require('cors');
const { PrismaClient } = require('@prisma/client');
const jwt = require('jsonwebtoken');
const rateLimit = require('express-rate-limit');


const app = express();
const prisma = new PrismaClient();

const PORT = process.env.PORT || 5000;
const JWT_SECRET = process.env.JWT_SECRET || 'supersecretkey';

/* =========================
   MIDDLEWARE
 ========================= */

// ✅ IMPORTANT: JSON parsing
app.use(cors({
  origin: (origin, callback) => {
    if (!origin) return callback(null, true);
    const allowedOrigins = [process.env.CLIENT_URL || 'http://localhost:5000'];
    if (allowedOrigins.includes(origin) || origin.startsWith('chrome-extension://')) {
      callback(null, true);
    } else {
      callback(new Error('Not allowed by CORS'));
    }
  },
  credentials: true
}));
app.use(express.json({ limit: '5mb' }));
app.use(express.urlencoded({ extended: true }));

/* =========================
   RATE LIMITING
 ========================= */

// General rate limiter handler
const limitHandler = (req, res, next, options) => {
  const remaining = Math.ceil((req.rateLimit.resetTime - Date.now()) / 60000);
  res.status(429).json({ 
    error: `Too many requests for this account. Please try again in ${remaining} minute${remaining > 1 ? 's' : ''}.`,
    retryAfter: remaining
  });
};

// General rate limiter: keyed by userId if authenticated, else IP
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => req.userId || req.ip,
  handler: limitHandler,
  validate: { keyGeneratorIpFallback: false }
});

// Auth limiter: keyed by email + route to be account-specific
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => {
    const email = req.body?.email?.toLowerCase();
    const key = email ? `${req.originalUrl}-${email}` : `${req.originalUrl}-${req.ip}`;
    console.log(`[RateLimit] Key: ${key}`);
    return key;
  },
  handler: (req, res, next, options) => {
    const remaining = Math.ceil((req.rateLimit.resetTime - Date.now()) / 60000);
    const isRegister = req.originalUrl.includes('register');
    const type = isRegister ? 'registration attempts' : 'login attempts';
    
    res.status(429).json({ 
      error: `Too many ${type} for this email. Please try again in ${remaining} minute${remaining > 1 ? 's' : ''}.`,
      retryAfter: remaining
    });
  },
  validate: { keyGeneratorIpFallback: false }
});

// Apply auth limits to login/register
app.use('/api/auth/login', authLimiter);
app.use('/api/auth/register', authLimiter);

// For the rest of /api, we apply the general limiter
// IMPORTANT: We'll apply it manually in the authenticate middleware 
// or on specific routes to ensure req.userId is present.


/* =========================
   AUTH MIDDLEWARE
 ========================= */
const authenticate = async (req, res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  const token = authHeader.split(' ')[1];

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.userId = decoded.userId;
    
    // ✅ Apply account-specific rate limit now that we have userId
    return apiLimiter(req, res, next);
  } catch (error) {
    if (error.status === 429) return; // Already handled by apiLimiter
    console.error("AUTH ERROR:", error.message);
    return res.status(401).json({ error: 'Invalid token' });
  }
};

/* =========================
   AUTH: REGISTER
 ========================= */
app.post('/api/auth/register', async (req, res) => {
  const { email, salt, encrypted_vault, encrypted_DEK } = req.body;

  if (!email || !salt || !encrypted_vault || !encrypted_DEK) {
    return res.status(400).json({ error: 'Missing required fields' });
  }

  try {
    const user = await prisma.user.create({
      data: { email, salt, encrypted_vault, encrypted_DEK }
    });

    const token = jwt.sign({ userId: user.id }, JWT_SECRET, { expiresIn: '7d' });
    return res.status(201).json({ token });

  } catch (error) {
    console.error("REGISTER ERROR:", error);
    return res.status(400).json({ error: 'User already exists or invalid data' });
  }
});

/* =========================
   AUTH: LOGIN
 ========================= */
app.post('/api/auth/login', async (req, res) => {
  const { email } = req.body;

  if (!email) {
    return res.status(400).json({ error: 'Email is required' });
  }

  try {
    const user = await prisma.user.findUnique({ where: { email } });

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    // ✅ ZK: sign a JWT, return encrypted blobs for client-side decryption
    const token = jwt.sign({ userId: user.id }, JWT_SECRET, { expiresIn: '7d' });

    return res.json({
      token,
      email: user.email,
      encrypted_vault: user.encrypted_vault,
      encrypted_DEK: user.encrypted_DEK,
      salt: user.salt,
      vault_version: user.vault_version,
      auto_lock: user.auto_lock,
      clear_clipboard: user.clear_clipboard
    });

  } catch (error) {
    console.error("LOGIN ERROR:", error);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

/* =========================
   AUTH: LOGOUT
 ========================= */
app.post('/api/auth/logout', (req, res) => {
  // ZK: Since we use JWT, logout is mostly client-side.
  // We can implement token blacklisting here if needed.
  return res.json({ success: true, message: 'Logged out successfully' });
});

app.put('/api/user/settings', authenticate, async (req, res) => {
  const { auto_lock, clear_clipboard } = req.body;
  
  try {
    const user = await prisma.user.update({
      where: { id: req.userId },
      data: { 
        ...(auto_lock !== undefined && { auto_lock }),
        ...(clear_clipboard !== undefined && { clear_clipboard })
      }
    });
    res.json({ success: true, auto_lock: user.auto_lock, clear_clipboard: user.clear_clipboard });
  } catch (e) {
    res.status(500).json({ error: 'Failed to update settings' });
  }
});

app.delete('/api/user', authenticate, async (req, res) => {
  try {
    await prisma.user.delete({
      where: { id: req.userId }
    });
    res.json({ success: true, message: 'Account deleted successfully' });
  } catch (error) {
    console.error("DELETE ACCOUNT ERROR:", error);
    res.status(500).json({ error: 'Failed to delete account' });
  }
});

/* =========================
   VAULT: META (Polling)
 ========================= */

app.get('/api/vault/meta', authenticate, async (req, res) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.userId },
      select: { updated_at: true, vault_version: true, auto_lock: true, clear_clipboard: true }
    });
    return res.status(200).json({ 
      updated_at: user.updated_at,
      vault_version: user.vault_version,
      auto_lock: user.auto_lock,
      clear_clipboard: user.clear_clipboard
    });
  } catch (error) {
    return res.status(500).json({ error: 'Server error' });
  }
});

/* =========================
   VAULT: GET
 ========================= */
app.get('/api/vault', authenticate, async (req, res) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.userId }
    });

    return res.status(200).json({
      encrypted_vault: user.encrypted_vault,
      encrypted_DEK: user.encrypted_DEK,
      salt: user.salt,
      vault_version: user.vault_version,
      updated_at: user.updated_at
    });
  } catch (error) {
    console.error("GET VAULT ERROR:", error);
    return res.status(500).json({ error: 'Server error' });
  }
});

/* =========================
   AUTH: UPDATE KEY (Change Password)
   ZK: Re-wraps DEK with new KEK
 ========================= */
app.put('/api/auth/update-key', authenticate, async (req, res) => {
  const { encrypted_DEK, salt } = req.body;

  if (!encrypted_DEK || !salt) {
    return res.status(400).json({ error: 'Missing encrypted_DEK or salt' });
  }

  try {
    const user = await prisma.user.update({
      where: { id: req.userId },
      data: { 
        encrypted_DEK, 
        salt,
        vault_version: { increment: 1 }
      }
    });

    return res.status(200).json({ 
      success: true, 
      vault_version: user.vault_version,
      updated_at: user.updated_at 
    });

  } catch (error) {
    console.error("UPDATE KEY ERROR:", error);
    return res.status(500).json({ error: 'Server error' });
  }
});

/* =========================
   VAULT: UPDATE
 ========================= */
app.put('/api/vault', authenticate, async (req, res) => {
  const { encrypted_vault } = req.body;

  if (!encrypted_vault) {
    return res.status(400).json({ error: 'Missing encrypted_vault' });
  }

  try {
    const user = await prisma.user.update({
      where: { id: req.userId },
      data: { 
        encrypted_vault,
        vault_version: { increment: 1 }
      }
    });
    return res.status(200).json({ success: true, updated_at: user.updated_at, vault_version: user.vault_version });
  } catch (error) {
    console.error("PUT VAULT ERROR:", error);
    return res.status(500).json({ error: 'Server error' });
  }
});

/* =========================
   START SERVER (HTTP)
 ========================= */
app.listen(PORT, () => {
  console.log(`🚀 HTTP Server running at http://localhost:${PORT}`);
});