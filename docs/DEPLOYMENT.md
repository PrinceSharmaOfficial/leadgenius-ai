# LeadGenius AI — Production Deployment Guide

## 1. Prerequisites
- **MongoDB Atlas** cluster (M0 or higher) with IP allowlist or VPC peering configured.
- **Google Gemini API Key** (`GEMINI_API_KEY`) from Google AI Studio.
- **Node.js** 18+ (for build/runtime).

## 2. Backend Deployment (Render / Railway)
1. Deploy `server/` using the root `render.yaml` blueprint or set:
   - **Build Command**: `npm ci && npm run build`
   - **Start Command**: `npm start`
   - **Health Check Path**: `/api/v1/health`
2. Configure environment variables:
   - `NODE_ENV=production`
   - `MONGODB_URI=mongodb+srv://<user>:<password>@<cluster>.mongodb.net/leadgenius?retryWrites=true&w=majority`
   - `JWT_ACCESS_SECRET=<64-char-random-hex>`
   - `JWT_REFRESH_SECRET=<64-char-random-hex>`
   - `GEMINI_API_KEY=<your-gemini-api-key>`
   - `CLIENT_URL=https://your-frontend-domain.vercel.app`

## 3. Frontend Deployment (Vercel)
1. Import `client/` as the root directory in Vercel (`client/vercel.json` handles SPA rewrites and immutable asset caching).
2. Set environment variable:
   - `VITE_API_BASE_URL=https://your-api-domain.onrender.com/api/v1`
3. Deploy and verify `CLIENT_URL` on the backend matches your Vercel origin for HTTP-only cookie CORS.
