# RemindMe — starter project

A first-stage React + Vite reminder dashboard, with a small FastAPI backend scaffold.

## What's included

- Responsive dashboard for desktop and mobile screens
- Add tasks with a deadline and reminder lead time
- Voice dictation using the browser Speech Recognition API where supported
- Mark tasks complete and delete tasks
- Save this preview's tasks in browser localStorage
- Request browser notification permission
- Basic FastAPI health endpoint

## Important limitations of this starter

This is a development preview, not a public-ready reminder service.

- Tasks are stored only in the current browser's localStorage. They are not synced between devices or users.
- The reminder checker runs only while this page is open.
- Browser notification permission does not make reminders work after the browser is closed.
- There is no login, hosted database, server-side scheduler, Web Push subscription, or production security yet.
- Do not put private or sensitive tasks into a publicly deployed version until authentication and per-user data access are implemented.

## Frontend setup (Windows PowerShell)

Install Node.js LTS if it is not already installed. Then:

```powershell
cd C:\DSH-Workspace\RemindMe
npm install
npm run dev
```

Open the local URL printed by Vite, usually http://localhost:5173.

Create a production build:

```powershell
npm run build
```

## Backend setup

Open a second PowerShell window:

```powershell
cd C:\DSH-Workspace\RemindMe\backend
py -m venv .venv
.\.venv\Scripts\Activate.ps1
py -m pip install -r requirements.txt
py -m uvicorn main:app --reload --host 127.0.0.1 --port 8000
```

Check http://127.0.0.1:8000/health.

## Planned public architecture

- Frontend: Vercel
- API: Render
- Database: managed PostgreSQL (for example Neon)
- Background reminders: server-side scheduler/worker
- Closed-browser alerts: Web Push + service worker + VAPID keys
- Accounts: authentication and strict per-user authorization

Before launch we will add account registration/login, database migrations, secure secret management, rate limiting, privacy controls, and tests. The public URL can be shared once these protections and the reminder delivery flow are ready.
