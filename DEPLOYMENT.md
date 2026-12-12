# PROPERTYVERSE Cloud Deployment Guide

This setup runs **PROPERTYVERSE** 24/7 via public URLs without keeping your MacBook, VS Code, or local Terminal open.

## 1. Database Setup (Supabase)
1. Create a free project on [Supabase](https://supabase.com).
2. Open **SQL Editor** in your Supabase dashboard and run the contents of `supabase/schema.sql`.
3. Go to **Project Settings → API** and copy:
   - `Project URL` → `SUPABASE_URL`
   - `service_role` secret key → `SUPABASE_SERVICE_ROLE_KEY` (keep this strictly on the backend, **never** in `client/.env`).

## 2. Backend Deployment (Render)
1. Push this repository to GitHub.
2. In [Render](https://render.com), create a **New Web Service** (or use `render.yaml`):
   - **Root Directory:** `server`
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
   - **Health Check Path:** `/health`
3. Add Environment Variables in Render:
   - `CORS_ORIGIN`: your Vercel URL (e.g. `https://propertyverse.vercel.app`)
   - `SUPABASE_URL`: your Supabase Project URL
   - `SUPABASE_SERVICE_ROLE_KEY`: your Supabase `service_role` key
4. Deploy and copy your Render URL (e.g. `https://propertyverse-server.onrender.com`).

## 3. Frontend Deployment (Vercel)
1. In [Vercel](https://vercel.com), import the GitHub repository:
   - **Root Directory:** `client`
   - **Framework Preset:** `Vite`
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
2. Add Environment Variable in Vercel:
   - `VITE_SERVER_URL`: your Render backend URL (`https://propertyverse-server.onrender.com`)
3. Deploy! `client/vercel.json` handles SPA routing (`/lobby`, `/game`).

## 4. Free-Tier Limitations to Know
- **Render Free Web Service:** Spins down after ~15 minutes of inactivity. The first request after sleep takes ~30–50 seconds to wake up. Active rooms remain persisted in Supabase `game_rooms` so players can rejoin once the server wakes.
- **Supabase Free Tier:** Projects pause after 7 days of zero database activity and can be resumed from the Supabase dashboard.
