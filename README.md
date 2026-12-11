# EarlySignal AI

EarlySignal AI is a hackathon prototype for reviewing changes in synthetic student engagement and coordinating confidential, human-led follow-up. It does not diagnose students or predict clinical outcomes.

## Run on Windows

Open two PowerShell terminals.

### 1. Start the FastAPI backend

```powershell
cd C:\Users\HARSHU\Downloads\Earlysignal-AI\backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
Copy-Item .env.example .env
python -m pip install -r requirements.txt
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

The backend creates the SQLite database and synthetic student sample on startup. Configure the local staff credentials in `backend\.env`; the frontend asks for a staff token and verifies the role with the API. The token is held in browser session storage and is not part of the frontend bundle.

### 2. Start the React frontend

```powershell
cd C:\Users\HARSHU\Downloads\Earlysignal-AI\frontend
Copy-Item .env.example .env.local
npm.cmd install
npm.cmd run dev
```

Open the Vite URL printed in the terminal (by default `http://127.0.0.1:5173`). `VITE_API_BASE_URL` can be changed in `frontend\.env.local` if the API runs elsewhere. Keep the backend CORS origin in `backend\.env` aligned with the frontend URL.

Log in with a configured value of `STAFF_ADVISOR_TOKEN`, `STAFF_SUPPORT_TOKEN`, or `STAFF_ADMIN_TOKEN`. Advisor and admin roles can review alerts; support staff and admins can update support cases. Use unique local demo tokens outside an isolated demo.

### 3. Run checks

```powershell
cd C:\Users\HARSHU\Downloads\Earlysignal-AI\backend
python -m pytest tests -q
```

```powershell
cd C:\Users\HARSHU\Downloads\Earlysignal-AI\frontend
npm.cmd run build
```

The dashboard calculation checks query the running API and run the idempotent alert scan first:

```powershell
cd C:\Users\HARSHU\Downloads\Earlysignal-AI\frontend
$env:EARLYSIGNAL_STAFF_TOKEN = (Get-Content ..\backend\.env | Where-Object { $_ -match '^STAFF_ADVISOR_TOKEN=' } | Select-Object -First 1).Split('=', 2)[1]
npm.cmd run test:dashboard
```

`npm.cmd run test:review-flow` is an integration check that approves and dismisses alerts. Run it only against a disposable synthetic database/API because approval creates a support case.

Support cases use the clearly labelled local ServiceNow simulation by default. No ServiceNow instance is contacted by this prototype.

## Public deployment (Vercel + Render)

Deployment configuration is prepared in `frontend/vercel.json` and the repository-root `render.yaml`. This workspace has no Git remote or linked Vercel/Render account, so these manifests still need to be connected to a hosted Git repository and the resulting public URLs must be verified after account setup.

### Render API

1. Push this project to a GitHub repository. The root `.gitignore` excludes local `.env` files, SQLite databases, virtual environments, and build output. Review `git status` before pushing; do not commit credentials or the local database.
2. In Render, create a Blueprint from that repository and use the root `render.yaml`. It creates a Python web service, `/health` health check, and a 1 GB persistent disk mounted at `/var/data` for SQLite.
3. The Blueprint requires a paid Starter web service because Render persistent disks are available on paid web services. The persistent SQLite database is intended for a single service instance; use a managed PostgreSQL database before scaling to multiple instances.
4. Set `CORS_ORIGINS` to the exact HTTPS Vercel production origin, without a trailing slash (for example, `https://your-project.vercel.app`). Set distinct, random `STAFF_ADVISOR_TOKEN`, `STAFF_SUPPORT_TOKEN`, and `STAFF_ADMIN_TOKEN` values, each at least 32 characters. Enter them as Render secret environment variables. Production startup rejects the known demo tokens, short/reused tokens, wildcard CORS, and non-HTTPS origins.
5. Confirm `GET https://<render-service>.onrender.com/health` returns `{"status":"ok","service":"EarlySignal AI API"}`. The health check verifies database connectivity.

### Vercel frontend

1. Import the same repository into Vercel and set the project Root Directory to `frontend`.
2. Use `npm run build` as the build command and `dist` as the output directory. `frontend/vercel.json` configures direct-route rewrites for `/`, `/demo`, and `/app`.
3. Add the Vercel environment variable `VITE_API_BASE_URL=https://<render-service>.onrender.com/api/v1` for Production (and Preview if needed). This value is public API configuration, not a secret. Do not put staff tokens in Vercel variables or frontend code.
4. Redeploy after setting the API URL. Then update Render `CORS_ORIGINS` to the exact Vercel HTTPS origin and redeploy/restart the API.
5. The public site is accessible without staff login. The `/app` staff workflow requires the corresponding Render token; share advisor/support credentials only with authorized demo staff using a secure channel.

`frontend/.env.production.example` shows the API URL format. It is a placeholder only; replace it in Vercel settings. The deployment has not been made from this workspace because a Git remote and hosting account authorization are not available here.
