# InkCircle Deployment Guide (Vercel + Render + Neon)

## 1. Neon PostgreSQL Setup
1. Create a Neon project and database named `inkcircle`.
2. Copy both connection strings from the Neon dashboard:
   - **Pooled connection** (`-pooler` hostname) → `DATABASE_URL`
   - **Direct connection** (non-pooler hostname) → `DIRECT_DATABASE_URL`
3. Ensure both URLs use the `postgresql+psycopg://` scheme and `?sslmode=require`.

## 2. Render Backend Setup
1. Create a **Web Service** pointing to this repository with **Root Directory** set to `backend`.
2. **Build Command:** `pip install -r requirements.txt`
3. **Start Command:** `gunicorn wsgi:app --bind 0.0.0.0:$PORT --workers 2 --threads 4`
4. **Health Check Path:** `/api/health`
5. Set environment variables in Render:
   - `FLASK_ENV=production`
   - `SECRET_KEY`, `JWT_SECRET_KEY`
   - `DATABASE_URL`, `DIRECT_DATABASE_URL`
   - `CORS_ORIGINS=https://your-vercel-domain.vercel.app`
   - `COOKIE_SECURE=true`
   - `LLM_API_KEY`, `LLM_API_BASE_URL`, `LLM_MODEL`, `LANGUAGETOOL_API_URL`
6. Run database migrations using `DIRECT_DATABASE_URL`:
   ```bash
   DATABASE_URL="$DIRECT_DATABASE_URL" flask --app wsgi:app db upgrade
   ```

## 3. Vercel Frontend Setup
1. Create a Vercel project pointing to this repository with **Root Directory** set to `frontend`.
2. **Framework Preset:** Vite
3. **Build Command:** `npm run build`
4. **Output Directory:** `dist`
5. Set environment variable:
   - `VITE_API_BASE_URL=https://your-render-service.onrender.com/api`
6. `frontend/vercel.json` handles SPA client-side route rewrites.
