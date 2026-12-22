# InkCircle — Universal Run Commands

Run all commands below from the **root directory of this repository** (`inkcircle/`). No machine-specific paths are required.

---

## 1. Initial Setup (First Time Only)

### Backend Setup (Python 3.11+ / 3.13)

**Linux / macOS:**
```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp ../.env.example .env
```

**Windows (PowerShell):**
```powershell
cd backend
python -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r requirements.txt
copy ..\.env.example .env
```

> **Note:** Open `backend/.env` and paste your free Google Gemini API key into `LLM_API_KEY=` (leave `DATABASE_URL` unset for local SQLite + local file backups).

### Database Migration & Sample Content Seed
Run from inside `backend/` with the virtual environment activated:
```bash
flask --app wsgi:app db upgrade
flask --app wsgi:app seed
```

### Frontend Setup (Node.js 18+ / 20+)
```bash
cd frontend
npm install
```

---

## 2. Run Locally (Development)

Open two terminals from the repository root:

**Terminal 1 — Backend API (`http://127.0.0.1:5000`):**
```bash
# Linux / macOS
cd backend && source .venv/bin/activate && flask --app wsgi:app run --debug

# Windows (PowerShell)
cd backend; .venv\Scripts\Activate.ps1; flask --app wsgi:app run --debug
```

**Terminal 2 — Frontend UI (`http://localhost:5173`):**
```bash
cd frontend && npm run dev
```

---

## 3. Run Tests & Production Build

**Backend Test Suite (`pytest`):**
```bash
# Linux / macOS
cd backend && source .venv/bin/activate && pytest -v

# Windows (PowerShell)
cd backend; .venv\Scripts\Activate.ps1; pytest -v
```

**Frontend Production Build (`dist/`):**
```bash
cd frontend && npm run build
```

---

## 4. Production Server Commands (Render + Neon + Vercel)

**Run Neon PostgreSQL Migrations (using Direct Connection URL):**
```bash
# Linux / macOS
cd backend && DATABASE_URL="$DIRECT_DATABASE_URL" flask --app wsgi:app db upgrade

# Windows (PowerShell)
cd backend; $env:DATABASE_URL=$env:DIRECT_DATABASE_URL; flask --app wsgi:app db upgrade
```

**Start Production Backend (Gunicorn):**
```bash
cd backend && gunicorn wsgi:app --bind 0.0.0.0:$PORT --workers 2 --threads 4
```

**Preview Production Frontend Build Locally:**
```bash
cd frontend && npm run preview
```

---

## 5. VS Code Terminal — Single-Command One-Liners

Run everything from a **single VS Code integrated terminal** at the repository root:

### First-Time Setup + Seed + Start Both Servers (One Command)

**Linux / macOS (Bash / Zsh):**
```bash
(cd backend && python3 -m venv .venv && source .venv/bin/activate && pip install -r requirements.txt && [ -f .env ] || cp ../.env.example .env && flask --app wsgi:app db upgrade && flask --app wsgi:app seed) && (cd frontend && npm install) && (trap 'kill 0' EXIT; (cd backend && .venv/bin/flask --app wsgi:app run --debug) & (cd frontend && npm run dev))
```

**Windows (PowerShell):**
```powershell
cd backend; python -m venv .venv; .\.venv\Scripts\python -m pip install -r requirements.txt; if (!(Test-Path .env)) { copy ..\.env.example .env }; .\.venv\Scripts\flask --app wsgi:app db upgrade; .\.venv\Scripts\flask --app wsgi:app seed; cd ..\frontend; npm install; cd ..; Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd backend; .\.venv\Scripts\flask --app wsgi:app run --debug"; cd frontend; npm run dev
```

### Start Both Backend & Frontend Together (After Setup)

**Linux / macOS (Bash / Zsh — `Ctrl+C` stops both):**
```bash
trap 'kill 0' EXIT; (cd backend && .venv/bin/flask --app wsgi:app run --debug) & (cd frontend && npm run dev)
```

**Windows (PowerShell):**
```powershell
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd backend; .\.venv\Scripts\flask --app wsgi:app run --debug"; cd frontend; npm run dev
```

### Run All Tests + Production Build (One Command)

**Linux / macOS:**
```bash
(cd backend && .venv/bin/pytest -v) && (cd frontend && npm run build)
```

**Windows (PowerShell):**
```powershell
cd backend; .\.venv\Scripts\pytest -v; cd ..\frontend; npm run build; cd ..
```
