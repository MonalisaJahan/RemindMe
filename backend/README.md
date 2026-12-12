# RemindMe API starter

This is only the first backend scaffold. It does not yet store user data or send push notifications.

## Run locally

From the `backend` directory:

```powershell
py -m venv .venv
.\.venv\Scripts\Activate.ps1
py -m pip install -r requirements.txt
py -m uvicorn main:app --reload --host 127.0.0.1 --port 8000
```

Open http://127.0.0.1:8000/health to check the API.

For deployment, configure `FRONTEND_ORIGIN` to the exact deployed frontend origin.
