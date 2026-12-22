# InkCircle — An AI-Powered Creative Writing and Feedback Platform

InkCircle is a full-stack creative writing studio, genre-aware AI feedback assistant, and peer-review community platform built for writers of stories, poems, essays, and articles.

---

## Key Features

### 1. Authentication & Profiles
- Secure registration, login, and logout using Werkzeug password hashing and `Flask-JWT-Extended` (Bearer + HTTP-only cookies).
- Role-based access control (`writer`, `moderator`, `admin`).
- Customizable author profiles, bios, preferred genres, and password updates.

### 2. Writing Workspace & Versioning
- **Tiptap Rich-Text Editor** with formatting toolbar, live word & character counters, and preview mode.
- **DOCX & TXT Import** (`python-docx`) into editable drafts.
- **Autosave & Version History** (`writing_versions`) with change notes and one-click version restore.
- **Publish / Unpublish** lifecycle for sharing works with the community.
- **Dual Storage Support:**
  - **Local Mode (`development`):** Uses local SQLite (`backend/instance/inkcircle_dev.db`) and writes `.txt` revision backups to `backend/instance/storage/`.
  - **Server Mode (`production`):** Uses Neon PostgreSQL with zero ephemeral disk dependency.

### 3. Genre-Aware AI Writing Assistant
- Separate editorial analysis strategies for **Poetry**, **Fiction (`story`)**, and **Essays/Articles**.
- Combines **LanguageTool** grammar/mechanics checks with **LLM API** structured JSON feedback (plus a deterministic local heuristic fallback when no API key is configured).
- Evaluates **Grammar, Style, Clarity, Tone, Structure, and Plot**.
- Displays **Original vs. Suggested** sentence cards with **Accept / Reject** decisions—preserving the author's voice and never automatically overwriting the manuscript.
- Stores every AI report against the exact `WritingVersion` analyzed.

### 4. Community & Peer Critique
- Public anthology feed with search, form filters (`story`, `poem`, `essay`, `article`), and genre filters.
- Story detail view with 1–5 star ratings, likes, bookmarks, nested comments/replies, constructive peer-critique badges, and content reporting.

### 5. Progress Analytics & Writing Goals
- **Chart.js** visualizations for Grammar, Style, and Clarity score trends and writing word activity.
- Summary metrics (total writings, published works, total words, average AI score) and custom daily/weekly/monthly writing goals.

### 6. Administration & Moderation Console
- Overview metrics, user role/status management, content moderation (`published`, `flagged`, `archived`), and report resolution queue.

### 7. Literary Editorial Design & 3D Hero
- Warm paper (`#faf7f2`), deep charcoal (`#1e1d24`), and muted purple (`#5b4b8a`) palette with *Cormorant Garamond* serif headlines and *Inter* UI typography.
- Lazy-loaded **Three.js + GSAP** interactive open book hero with curved page geometry, mouse parallax, scroll-based page turn, ink particles, `prefers-reduced-motion` support, and WebGL fallback.

---

## Technology Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | HTML5, CSS3, Vanilla JS (ES Modules), Vite, Three.js, GSAP, Tiptap, Chart.js |
| **Backend** | Python 3.13, Flask, SQLAlchemy 2.0, Flask-Migrate (Alembic), Flask-JWT-Extended, Flask-Limiter, Gunicorn |
| **Database** | Neon PostgreSQL (`psycopg` v3) in production; SQLite in local development |
| **AI** | LanguageTool API + OpenAI-compatible / Gemini LLM API |
| **Deployment** | Vercel (Frontend), Render (Backend), Neon (PostgreSQL) |

---

## Repository Structure

```text
├── backend/
│   ├── app/
│   │   ├── models/          # 10 normalized SQLAlchemy models
│   │   ├── routes/          # Modular Flask Blueprints (auth, writings, ai, community, analytics, admin, health)
│   │   ├── services/        # Business logic (auth, writing/DOCX, AI strategies)
│   │   └── utils/           # RBAC decorators & helpers
│   ├── migrations/          # Alembic database migrations
│   ├── tests/               # Pytest suite (7 test modules)
│   ├── requirements.txt
│   ├── runtime.txt
│   └── wsgi.py
├── frontend/
│   ├── src/
│   │   ├── api/client.js    # Centralized API client
│   │   ├── components/      # Navbar & UI components
│   │   ├── pages/           # Public, Workspace/Editor/Analytics, Admin pages
│   │   ├── styles/          # Editorial design tokens & CSS
│   │   └── three/           # Interactive 3D open book hero
│   ├── index.html
│   ├── package.json
│   ├── vercel.json
│   └── vite.config.js
├── docs/
│   ├── ARCHITECTURE.md      # System architecture & MySQL-to-PostgreSQL migration notes
│   └── DEPLOYMENT.md        # Vercel + Render + Neon deployment guide
├── render.yaml              # Render Blueprint
├── .env.example
└── README.md
```

---

## Local Development Setup

### 1. Backend (Flask + SQLite + Local File Backups)
```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
flask --app wsgi:app db upgrade
flask --app wsgi:app run --debug
```
Run backend tests:
```bash
cd backend
.venv/bin/pytest -v
```

### 2. Frontend (Vite)
```bash
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173`. Vite automatically proxies `/api/*` requests to `http://127.0.0.1:5000`.

---

## Quick Run Commands

See [RUN_COMMANDS.md](RUN_COMMANDS.md) for universal copy-paste commands for **Linux, macOS, and Windows** (setup, local dev, seeding, testing, and production).

---

## Production Deployment

See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) and [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for complete instructions on connecting **Neon PostgreSQL** (pooled + direct URLs), **Render** (`render.yaml`), and **Vercel** (`frontend/vercel.json`).
