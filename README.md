# VaultZero - Full-Stack Zero-Knowledge Password Manager

This project is a production-ready, full-stack password manager with a Zero-Knowledge architecture.

## Project Structure

- `/frontend`: React + Vite web application.
- `/backend`: Node.js + Express API with Prisma ORM.
- `/extension`: Manifest V3 Chrome/Edge extension.

## Local Setup

### 1. Backend
1. `cd backend`
2. `npm install`
3. Create `.env` from `.env.example`.
4. Run `npx prisma db push` (or `npx prisma migrate dev`).
5. `npm start`

### 2. Frontend
1. `cd frontend`
2. `npm install`
3. Create `.env` from `.env.example`.
4. `npm run dev`

### 3. Extension
1. `cd extension`
2. Load the folder as an unpacked extension in Chrome.

## Production Deployment (Neon + Render + Vercel)

### 1. Database (Neon)
1.  Create a project on [Neon.tech](https://neon.tech).
2.  Copy the **Connection String** from the dashboard.
3.  Ensure it ends with `?sslmode=require`.

### 2. Backend (Render)
1.  Connect your GitHub repo to a new **Web Service**.
2.  **Environment Variables**:
    *   `DATABASE_URL`: Your Neon connection string.
    *   `JWT_SECRET`: A secure random string.
    *   `CLIENT_URL`: Your Vercel frontend URL (e.g. `https://vaultzero.vercel.app`).
3.  **Build Command**: `cd backend && npm install && npx prisma generate && npx prisma migrate deploy`
4.  **Start Command**: `node server.js`

### 3. Frontend (Vercel)
1.  Connect your GitHub repo.
2.  Set **Root Directory** to `frontend`.
3.  **Environment Variables**:
    *   `VITE_API_URL`: Your Render backend URL (e.g. `https://vault-backend.onrender.com`).
4.  **Build Command**: `npm run build`
5.  **Output Directory**: `dist`

## Security
- All encryption/decryption happens on the client side using the Web Crypto API.
- The server never sees the master password or plaintext vault data.
- KEK (Key Encryption Key) is derived using PBKDF2 with 250,000 iterations.
