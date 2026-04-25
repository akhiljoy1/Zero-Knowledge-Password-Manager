require('dotenv').config();
const express = require('express');
const cors = require('cors');
const { PrismaClient } = require('@prisma/client');
const jwt = require('jsonwebtoken');

const app = express();
const prisma = new PrismaClient();

const PORT = process.env.PORT || 5000;
const JWT_SECRET = process.env.JWT_SECRET || 'supersecretkey';

/* =========================
   MIDDLEWARE
 ========================= */

// ✅ IMPORTANT: JSON parsing
app.use(cors({
  origin: process.env.CLIENT_URL || '*',
  credentials: true
}));
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));

/* =========================
   AUTH MIDDLEWARE
 ========================= */
const authenticate = (req, res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  const token = authHeader.split(' ')[1];

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.userId = decoded.userId;
    next();
  } catch (error) {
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
      vault_version: user.vault_version
    });

  } catch (error) {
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

/* =========================
   VAULT: META (Polling)
 ========================= */

app.get('/api/vault/meta', authenticate, async (req, res) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.userId },
      select: { updated_at: true }
    });
    return res.status(200).json({ 
      updated_at: user.updated_at,
      vault_version: user.vault_version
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
      data: { encrypted_vault }
    });
    return res.status(200).json({ success: true, updated_at: user.updated_at, vault_version: user.vault_version });

  } catch (error) {
    return res.status(500).json({ error: 'Server error' });
  }
});

/* =========================
   START SERVER
 ========================= */
app.listen(PORT, () => {
  console.log(`🚀 Server running at http://localhost:${PORT}`);
});