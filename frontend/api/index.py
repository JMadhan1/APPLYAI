"""
Vercel Python Serverless Function entry point.

This file re-exports the FastAPI `app` wrapped in Mangum (AWS Lambda / Vercel
ASGI adapter) so that all /api/* routes are handled by a single Python function.

Vercel routing (vercel.json) rewrites every /api/* request here.
"""

import sys
import os
from pathlib import Path

# ── Make sure sibling backend modules are importable ──────────────────────────
# In Vercel the working dir is the project root (frontend/).
# The actual Python source lives in ../backend relative to this file.
_backend = str(Path(__file__).parent.parent.parent / "backend")
if _backend not in sys.path:
    sys.path.insert(0, _backend)

# Load .env from the backend directory (Vercel also injects env vars from the
# dashboard, so dotenv is a no-op in production — but handy for local testing).
from dotenv import load_dotenv
load_dotenv(Path(_backend) / ".env")

# ── Import the FastAPI application ────────────────────────────────────────────
from main import app  # noqa: E402

# ── Wrap with Mangum for Vercel (ASGI → Lambda handler) ───────────────────────
from mangum import Mangum

handler = Mangum(app, lifespan="off")
