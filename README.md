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

## Frontend-only hackathon demo (Vercel)

The frontend can run as a self-contained demo with no backend service. Its demo mode is enabled by default and can be made explicit in Vercel with `VITE_DEMO_MODE=true`. The frontend uses bundled fictional student and engagement records; review decisions, alerts, and case updates are stored in the visitor's browser. No ServiceNow instance is contacted.

1. Import the GitHub repository into Vercel and set the project Root Directory to `frontend`.
2. Use `npm run build` as the build command and `dist` as the output directory. `frontend/vercel.json` rewrites direct routes such as `/demo` and `/app` to the React application.
3. Set `VITE_DEMO_MODE=true` for Production and Preview. Leave `VITE_API_BASE_URL` unset; the demo uses no backend API.
4. Deploy. The public overview is at `/`, the product walkthrough is at `/demo`, and the interactive workspace is at `/app`.

The frontend-only demo uses synthetic records and browser-local state. Clearing site storage resets demo actions. Backend source and Render configuration remain available for a separate future deployment, but they are not needed for this Vercel demo.
