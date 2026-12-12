from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
import os

app = FastAPI(title="RemindMe API", version="0.1.0")

# During development, Vite runs on localhost:5173.
# For deployment, set FRONTEND_ORIGIN to your real frontend URL.
frontend_origin = os.getenv("FRONTEND_ORIGIN", "http://localhost:5173")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[frontend_origin],
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE"],
    allow_headers=["*"],
)

@app.get("/")
def root():
    return {"app": "RemindMe API", "status": "running"}

@app.get("/health")
def health():
    return {"status": "healthy"}
