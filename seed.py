"""
seed.py — Populate 8 realistic applications for a CS student in India.

Run: python seed.py

Patterns that should emerge:
  - Hackathon angle → 67% response rate vs CGPA angle → 0%
  - Startup companies → better response rate
  - Applications within 3 days of posting → better
  - Enterprise companies → no responses

The seed script calls the /api/applications/seed endpoint directly,
which retains to Hindsight Streams 1 & 2, then calls patterns.py
to extract and retain Stream 3 patterns.
"""

import sys
import time
import requests
import json

BASE_URL  = "http://localhost:8000"
USER_ID   = "demo_user"

APPLICATIONS = [
    # ── 1. Hackathon angle → INTERVIEW ──────────────────────────────────────
    {
        "application_id":     "app-001",
        "user_id":            USER_ID,
        "company_name":       "Razorpay",
        "role":               "Software Engineer Intern",
        "apply_date":         "2024-10-02T09:00:00Z",
        "apply_lag_days":     1,
        "company_type":       "startup",
        "jd_text":            "Fast-paced fintech startup. Seeking problem solvers.",
        "jd_signals":         ["fintech", "agile", "fast-paced", "startup", "problem-solver"],
        "cover_letter_angle": "hackathon_wins",
        "response_status":    "interview",
        "days_to_response":   4,
        "agent_confidence":   4,
        "notes":              "Led with Smart India Hackathon top-10 finish",
    },
    # ── 2. Hackathon angle → INTERVIEW ──────────────────────────────────────
    {
        "application_id":     "app-002",
        "user_id":            USER_ID,
        "company_name":       "Zepto",
        "role":               "Backend Engineer Intern",
        "apply_date":         "2024-10-15T10:30:00Z",
        "apply_lag_days":     2,
        "company_type":       "startup",
        "jd_text":            "High-growth startup. 10-min grocery delivery. Builders wanted.",
        "jd_signals":         ["startup", "high-growth", "collaborative", "builder"],
        "cover_letter_angle": "hackathon_wins",
        "response_status":    "interview",
        "days_to_response":   3,
        "agent_confidence":   4,
        "notes":              "Mentioned HackMIT project on real-time logistics",
    },
    # ── 3. CGPA angle → NO RESPONSE (enterprise) ────────────────────────────
    {
        "application_id":     "app-003",
        "user_id":            USER_ID,
        "company_name":       "Infosys",
        "role":               "Associate Software Engineer",
        "apply_date":         "2024-09-10T08:00:00Z",
        "apply_lag_days":     14,
        "company_type":       "enterprise",
        "jd_text":            "Large enterprise. Strong academic record required. 7.5 CGPA minimum.",
        "jd_signals":         ["enterprise", "academic", "cgpa", "process-driven"],
        "cover_letter_angle": "cgpa_academic",
        "response_status":    "no_response",
        "days_to_response":   None,
        "agent_confidence":   3,
        "notes":              "Applied after 2 weeks. Opened with CGPA 8.7/10",
    },
    # ── 4. CGPA angle → NO RESPONSE (enterprise) ────────────────────────────
    {
        "application_id":     "app-004",
        "user_id":            USER_ID,
        "company_name":       "TCS",
        "role":               "Graduate Trainee",
        "apply_date":         "2024-09-18T11:00:00Z",
        "apply_lag_days":     10,
        "company_type":       "enterprise",
        "jd_text":            "IT services giant. Structured training programme. Competitive.",
        "jd_signals":         ["enterprise", "structured", "it-services", "academic"],
        "cover_letter_angle": "cgpa_academic",
        "response_status":    "no_response",
        "days_to_response":   None,
        "agent_confidence":   3,
        "notes":              "Generic CGPA-first approach",
    },
    # ── 5. CGPA angle → NO RESPONSE (scaleup, late apply) ───────────────────
    {
        "application_id":     "app-005",
        "user_id":            USER_ID,
        "company_name":       "Meesho",
        "role":               "Software Development Engineer",
        "apply_date":         "2024-11-05T09:00:00Z",
        "apply_lag_days":     9,
        "company_type":       "scaleup",
        "jd_text":            "Social commerce scaleup. Move fast and solve hard problems.",
        "jd_signals":         ["scaleup", "social-commerce", "fast-paced", "data-driven"],
        "cover_letter_angle": "cgpa_academic",
        "response_status":    "no_response",
        "days_to_response":   None,
        "agent_confidence":   3,
        "notes":              "Should have used project angle. Applied late.",
    },
    # ── 6. CGPA angle → NO RESPONSE (enterprise, very late) ─────────────────
    {
        "application_id":     "app-006",
        "user_id":            USER_ID,
        "company_name":       "Wipro",
        "role":               "Project Engineer",
        "apply_date":         "2024-10-28T14:00:00Z",
        "apply_lag_days":     20,
        "company_type":       "enterprise",
        "jd_text":            "IT services. Large enterprise culture. Stability valued.",
        "jd_signals":         ["enterprise", "stability", "it-services", "academic"],
        "cover_letter_angle": "cgpa_academic",
        "response_status":    "no_response",
        "days_to_response":   None,
        "agent_confidence":   2,
        "notes":              "Very late. CGPA angle again. Agent flagged red flag.",
    },
    # ── 7. Hackathon angle → REJECTED after interview ────────────────────────
    {
        "application_id":     "app-007",
        "user_id":            USER_ID,
        "company_name":       "CRED",
        "role":               "Software Engineer Intern",
        "apply_date":         "2024-11-12T10:00:00Z",
        "apply_lag_days":     3,
        "company_type":       "startup",
        "jd_text":            "Fintech for creditworthy. Design-first. High bar.",
        "jd_signals":         ["fintech", "design-first", "startup", "high-bar", "creditworthy"],
        "cover_letter_angle": "hackathon_wins",
        "response_status":    "rejected",
        "days_to_response":   5,
        "agent_confidence":   4,
        "notes":              "Got to interview. Rejected at technical round. Angle worked, execution didn't.",
    },
    # ── 8. Project-impact angle → PENDING ────────────────────────────────────
    {
        "application_id":     "app-008",
        "user_id":            USER_ID,
        "company_name":       "Swiggy",
        "role":               "SDE Intern",
        "apply_date":         "2024-12-01T08:30:00Z",
        "apply_lag_days":     1,
        "company_type":       "scaleup",
        "jd_text":            "Food delivery scaleup. Real-time systems. High scale.",
        "jd_signals":         ["scaleup", "real-time", "high-scale", "data-structures"],
        "cover_letter_angle": "project_impact",
        "response_status":    "pending",
        "days_to_response":   None,
        "agent_confidence":   4,
        "notes":              "Applied within 24 hrs. Used open-source real-time project angle.",
    },
]


def seed():
    print("ApplyAI — seeding demo data...")
    print(f"Target: {BASE_URL}")
    print(f"User: {USER_ID}\n")

    for i, app in enumerate(APPLICATIONS, 1):
        try:
            resp = requests.post(f"{BASE_URL}/api/applications/seed", json=app, timeout=30)
            if resp.status_code == 200:
                print(f"  [{i}/8] ✓ {app['company_name']} ({app['role']}) → {app['response_status']}")
            else:
                print(f"  [{i}/8] ✗ {app['company_name']} → HTTP {resp.status_code}: {resp.text[:100]}")
        except requests.ConnectionError:
            print(f"\nERROR: Cannot connect to {BASE_URL}")
            print("Make sure the backend is running: cd backend && uvicorn main:app --reload")
            sys.exit(1)

        time.sleep(0.5)   # avoid rate-limiting on Hindsight

    print("\n--- Extracting patterns ---")
    # Trigger intelligence generation to surface cross-application patterns
    try:
        resp = requests.get(f"{BASE_URL}/api/intelligence/{USER_ID}", timeout=60)
        if resp.status_code == 200:
            data = resp.json()
            report = data.get("report", {})
            print(f"\n  Response rate: {report.get('overall_response_rate', 0):.0%}")
            for w in report.get("whats_working", [])[:2]:
                print(f"  ✓ WORKING:  {w.get('insight', '')}")
            for w in report.get("whats_not_working", [])[:2]:
                print(f"  ✗ NOT WORKING: {w.get('insight', '')}")
        else:
            print(f"  Intelligence report: HTTP {resp.status_code}")
    except Exception as e:
        print(f"  Intelligence report skipped: {e}")

    print("\nSeed complete!")
    print(f"\nOpen the app at: http://localhost:3000")
    print(f"Intelligence page: http://localhost:3000/intelligence")
    print(f"\nExpected patterns:")
    print(f"  - Hackathon angle: ~67% response rate (2/3 resolved)")
    print(f"  - CGPA angle: 0% response rate (0/4)")
    print(f"  - Startup companies: higher response rate")
    print(f"  - Early applications (≤2 days): better outcomes")


if __name__ == "__main__":
    seed()
