"""
Quick connectivity test — run this DIRECTLY (not through FastAPI):
  py -3.13 test_hindsight.py

Tests: create_bank → retain → recall → checks data came back.
"""
import os, sys
from dotenv import load_dotenv

load_dotenv("backend/.env")

BASE_URL = os.getenv("HINDSIGHT_BASE_URL")
API_KEY  = os.getenv("HINDSIGHT_API_KEY")
ORG_ID   = os.getenv("HINDSIGHT_ORG_ID")

print(f"BASE_URL : {BASE_URL}")
print(f"API_KEY  : {API_KEY[:20]}...")
print(f"ORG_ID   : {ORG_ID}")
print()

from hindsight_client import Hindsight

client = Hindsight(base_url=BASE_URL, api_key=API_KEY)
BANK = f"{ORG_ID}-test-bank"

# ── 1. Create bank ──────────────────────────────────────────────────────────
print("1. Creating bank...")
try:
    r = client.create_bank(bank_id=BANK, name="ApplyAI Test", mission="connectivity test")
    print(f"   ✓ Created: {r}")
except Exception as e:
    if "409" in str(e) or "already" in str(e).lower():
        print(f"   ✓ Already exists (OK)")
    else:
        print(f"   ✗ FAILED: {e}")
        sys.exit(1)

# ── 2. Retain ───────────────────────────────────────────────────────────────
print("2. Retaining test memory...")
try:
    r = client.retain(
        bank_id=BANK,
        content="Arjun applied to Razorpay for SWE Intern. Used hackathon angle. Got interview.",
        context="test retention",
    )
    print(f"   ✓ Retained: {r}")
except Exception as e:
    print(f"   ✗ FAILED: {e}")
    sys.exit(1)

# ── 3. Recall ───────────────────────────────────────────────────────────────
print("3. Recalling...")
try:
    r = client.recall(bank_id=BANK, query="hackathon angle result")
    results = getattr(r, "results", []) or []
    if results:
        print(f"   ✓ Got {len(results)} result(s)")
        print(f"   First: {getattr(results[0], 'text', str(results[0]))[:120]}")
    else:
        print(f"   ⚠  Recall returned empty (memory may need a moment to index)")
except Exception as e:
    print(f"   ✗ FAILED: {e}")
    sys.exit(1)

print()
print("✓ Hindsight connectivity OK — safe to run seed.py")
