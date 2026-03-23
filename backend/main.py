"""
main.py — FastAPI routes for ApplyAI.

Routes:
  POST /api/application/new               — Log a new application
  POST /api/application/{id}/outcome      — Update outcome + trigger reflection
  GET  /api/intelligence/{user_id}        — Full intelligence report
  POST /api/coverletter/generate          — Personalised opening paragraph
  GET  /api/memory/streams/{user_id}      — Live view of all 3 Hindsight streams
  GET  /api/applications/{user_id}        — List all applications for dashboard
  GET  /api/application/{id}             — Single application detail
  POST /api/chat                          — Free-form Q&A grounded in memory
  GET  /api/health                        — Health check
"""

import uuid
import os
import json
from datetime import datetime, timezone
from pathlib import Path
from typing import Optional

from dotenv import load_dotenv
load_dotenv()

import nest_asyncio
nest_asyncio.apply()

from fastapi import FastAPI, HTTPException, Header
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from memory import ApplicationMemory
from agent import (
    analyze_jd,
    recommend_angle,
    reflect_on_outcome,
    generate_intelligence_report,
    generate_cover_letter_opening,
    answer_question,
)
from patterns import extract_patterns, parse_applications_from_recall

# ---------------------------------------------------------------------------
# App setup
# ---------------------------------------------------------------------------

app = FastAPI(title="ApplyAI", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

memory = ApplicationMemory()

# ---------------------------------------------------------------------------
# Persistent application store
# Hindsight is semantic source-of-truth; this JSON file is for fast listing.
# On Vercel (read-only FS) we use /tmp which is writable per-invocation.
# On local dev we keep it next to main.py for persistence across restarts.
# ---------------------------------------------------------------------------

def _get_data_file() -> Path:
    local_path = Path(__file__).parent / "applications_store.json"
    # If the local directory is writable, use it (local dev / Railway / Render).
    # Otherwise fall back to /tmp (Vercel Lambda, read-only rootfs).
    try:
        local_path.parent.mkdir(parents=True, exist_ok=True)
        test_file = local_path.parent / ".write_test"
        test_file.touch()
        test_file.unlink()
        return local_path
    except OSError:
        return Path("/tmp/applyai_applications_store.json")


_DATA_FILE = _get_data_file()


def _load_applications() -> dict:
    if _DATA_FILE.exists():
        try:
            with open(_DATA_FILE, "r") as f:
                return json.load(f)
        except Exception as e:
            print(f"[Store] Warning: could not load applications from file: {e}")
    return {}


def _save_applications() -> None:
    try:
        with open(_DATA_FILE, "w") as f:
            json.dump(_applications, f, indent=2, default=str)
    except Exception as e:
        print(f"[Store] Warning: could not save applications to file: {e}")


# Load on startup — survives restarts (local) or starts empty (Vercel /tmp)
_applications: dict[str, dict] = _load_applications()
print(f"[Store] Loaded {len(_applications)} applications from disk ({_DATA_FILE})")



# ---------------------------------------------------------------------------
# Request / Response models
# ---------------------------------------------------------------------------

class NewApplicationRequest(BaseModel):
    user_id: str
    company: str
    role: str
    jd_text: str
    notes: Optional[str] = ""
    apply_lag_days: Optional[int] = None


class OutcomeRequest(BaseModel):
    user_id: str
    status: str        # "no_response" | "rejected" | "interview" | "offer"
    days_to_response: Optional[int] = None


class CoverLetterRequest(BaseModel):
    user_id: str
    company: str
    role: str
    jd_text: str


class ChatRequest(BaseModel):
    user_id: str
    question: str


# ---------------------------------------------------------------------------
# Helper: resolve user_id from header or body
# ---------------------------------------------------------------------------

def _resolve_user(header_val: Optional[str], body_val: str) -> str:
    """
    Frontend sends x-user-id header for dynamic identity.
    Falls back to the body field (backward compat with seed.py).
    """
    uid = (header_val or body_val or "demo_user").strip()
    return uid.lower().replace(" ", "_") if uid else "demo_user"


# ---------------------------------------------------------------------------
# Routes
# ---------------------------------------------------------------------------

@app.get("/api/health")
def health():
    return {"status": "ok", "timestamp": datetime.now(timezone.utc).isoformat()}


# ---------------------------------------------------------------------------
# POST /api/application/new
# ---------------------------------------------------------------------------

@app.post("/api/application/new")
async def new_application(
    req: NewApplicationRequest,
    x_user_id: Optional[str] = Header(None),
):
    user_id = _resolve_user(x_user_id, req.user_id)
    app_id  = str(uuid.uuid4())[:8]
    now     = datetime.now(timezone.utc).isoformat()

    print(f"\n[API] POST /api/application/new | user={user_id} | company={req.company} | role={req.role}")

    try:
        stream3 = memory.recall_patterns(
            user_id,
            query=f"response rates company types angles {req.company} {req.role}",
        )
        jd_analysis = analyze_jd(req.jd_text, stream3)
        print(f"[API] JD analysis done: company_type={jd_analysis.get('company_type')}")

        mem_ctx = memory.recall_for_cover_letter(user_id, req.company, req.jd_text)
        angle_result = recommend_angle(
            company=req.company,
            role=req.role,
            jd_analysis=jd_analysis,
            memory_context=mem_ctx,
        )
        print(f"[API] Angle recommended: '{angle_result['angle'][:60]}' (confidence {angle_result['confidence']}/5)")

        similar_recall = memory.recall_applications(
            user_id,
            query=f"applications similar to {req.company} {jd_analysis.get('company_type')} {req.role}",
            max_tokens=1500,
        )

    except Exception as e:
        print(f"[API] ERROR in new_application AI steps: {e}")
        jd_analysis    = {"company_type": "unknown", "jd_keywords": [], "culture_signals": [], "what_they_value_most": "", "red_flags": []}
        angle_result   = {"angle": "Lead with relevant project impact", "reasoning": "AI temporarily unavailable.", "confidence": 2, "evidence_references": [], "draft_opening_paragraph": "", "what_to_avoid": ""}
        similar_recall = ""

    application = {
        "application_id":      app_id,
        "user_id":             user_id,
        "company_name":        req.company,
        "role":                req.role,
        "apply_date":          now,
        "apply_lag_days":      req.apply_lag_days,
        "notes":               req.notes,
        "jd_text":             req.jd_text,
        "jd_signals":          jd_analysis.get("jd_keywords", []),
        "company_type":        jd_analysis.get("company_type", "unknown"),
        "culture_signals":     jd_analysis.get("culture_signals", []),
        "cover_letter_angle":  angle_result["angle"],
        "response_status":     "pending",
        "days_to_response":    None,
        "agent_confidence":    angle_result["confidence"],
        "agent_reasoning":     angle_result["reasoning"],
    }

    try:
        memory.retain_application(user_id, application)
    except Exception as e:
        print(f"[API] WARNING: Stream 1 retain failed: {e}")

    try:
        memory.retain_agent_reflection(
            user_id,
            {
                "application_id":    app_id,
                "strategy_used":     angle_result["angle"],
                "did_it_work":       None,
                "confidence_was":    angle_result["confidence"],
                "confidence_should_have_been": None,
                "lesson":            "Awaiting outcome.",
                "timestamp":         now,
            },
        )
    except Exception as e:
        print(f"[API] WARNING: Stream 2 retain failed: {e}")

    _applications[app_id] = application
    _save_applications()
    print(f"[API] Application {app_id} saved. Store total: {len(_applications)}")

    return {
        "application_id":          app_id,
        "jd_analysis":             jd_analysis,
        "recommended_angle":       angle_result["angle"],
        "agent_reasoning":         angle_result["reasoning"],
        "agent_confidence":        angle_result["confidence"],
        "evidence_references":     angle_result["evidence_references"],
        "draft_opening_paragraph": angle_result["draft_opening_paragraph"],
        "what_to_avoid":           angle_result["what_to_avoid"],
        "similar_past_apps":       similar_recall,
    }


# ---------------------------------------------------------------------------
# POST /api/application/preview  — analyse without storing
# ---------------------------------------------------------------------------

@app.post("/api/application/preview")
async def preview_application(
    req: NewApplicationRequest,
    x_user_id: Optional[str] = Header(None),
):
    """
    Runs the full JD analysis + angle recommendation using all 3 memory streams
    but does NOT store anything. Used by the Quick Scan / 'Should I Apply?' page.
    Returns jd_analysis, recommended_angle, confidence, evidence, fit_score.
    """
    user_id = _resolve_user(x_user_id, req.user_id)
    print(f"\n[API] POST /api/application/preview | user={user_id} | company={req.company}")

    try:
        stream3 = memory.recall_patterns(
            user_id,
            query=f"response rates company types angles {req.company} {req.role}",
        )
        jd_analysis = analyze_jd(req.jd_text, stream3)

        mem_ctx = memory.recall_for_cover_letter(user_id, req.company, req.jd_text)
        angle_result = recommend_angle(
            company=req.company,
            role=req.role,
            jd_analysis=jd_analysis,
            memory_context=mem_ctx,
        )

        # Derive fit score: confidence (1-5) → percentage + bonus for positive patterns
        base_score = int((angle_result["confidence"] / 5) * 100)
        # Penalty if red flags exist
        red_flag_penalty = min(len(jd_analysis.get("red_flags", [])) * 8, 25)
        fit_score = max(5, min(98, base_score - red_flag_penalty))

        verdict = (
            "STRONG FIT"   if fit_score >= 70 else
            "MODERATE FIT" if fit_score >= 45 else
            "LOW FIT"
        )
        recommendation = (
            "apply"    if fit_score >= 70 else
            "caution"  if fit_score >= 45 else
            "skip"
        )

    except Exception as e:
        print(f"[API] ERROR in preview: {e}")
        jd_analysis    = {"company_type": "unknown", "jd_keywords": [], "culture_signals": [], "what_they_value_most": "", "red_flags": []}
        angle_result   = {"angle": "Lead with relevant project impact", "reasoning": "AI temporarily unavailable.", "confidence": 2, "evidence_references": [], "draft_opening_paragraph": "", "what_to_avoid": ""}
        fit_score      = 40
        verdict        = "MODERATE FIT"
        recommendation = "caution"

    return {
        "jd_analysis":         jd_analysis,
        "recommended_angle":   angle_result["angle"],
        "agent_reasoning":     angle_result["reasoning"],
        "agent_confidence":    angle_result["confidence"],
        "evidence_references": angle_result["evidence_references"],
        "what_to_avoid":       angle_result["what_to_avoid"],
        "fit_score":           fit_score,
        "verdict":             verdict,
        "recommendation":      recommendation,
    }


# ---------------------------------------------------------------------------
# POST /api/application/{id}/outcome
# ---------------------------------------------------------------------------

@app.post("/api/application/{application_id}/outcome")
async def update_outcome(
    application_id: str,
    req: OutcomeRequest,
    x_user_id: Optional[str] = Header(None),
):
    user_id    = _resolve_user(x_user_id, req.user_id)
    app_record = _applications.get(application_id)

    print(f"\n[API] POST /outcome | user={user_id} | app={application_id} | status={req.status}")

    if not app_record:
        recalled = memory.recall_applications(
            user_id, query=f"application id {application_id}", max_tokens=1000,
        )
        if not recalled:
            raise HTTPException(status_code=404, detail=f"Application {application_id} not found.")
        app_record = {
            "application_id":     application_id,
            "user_id":            user_id,
            "company_name":       "Unknown",
            "role":               "Unknown",
            "cover_letter_angle": "Unknown",
            "agent_confidence":   3,
            "company_type":       "unknown",
            "response_status":    "pending",
        }

    app_record["response_status"]  = req.status
    app_record["days_to_response"] = req.days_to_response

    try:
        reflection = reflect_on_outcome(
            original_recommendation=app_record.get("cover_letter_angle", ""),
            original_confidence=int(app_record.get("agent_confidence", 3)),
            outcome=req.status,
            days_to_response=req.days_to_response,
            company=app_record.get("company_name", ""),
            role=app_record.get("role", ""),
            company_type=app_record.get("company_type", "unknown"),
        )
        print(f"[API] Reflection: was_correct={reflection['was_correct']} | lesson='{reflection['lesson'][:80]}'")
    except Exception as e:
        print(f"[API] WARNING: Agent reflection failed: {e}")
        reflection = {
            "was_correct": req.status in ("interview", "offer"),
            "where_i_was_wrong": "",
            "lesson": "Reflection unavailable — AI temporarily down.",
            "revised_confidence": 3,
            "confidence_should_have_been": 3,
            "confidence_delta": 0,
            "pattern_to_add": None,
        }

    try:
        memory.retain_application(user_id, app_record)
    except Exception as e:
        print(f"[API] WARNING: Stream 1 update failed: {e}")

    try:
        memory.retain_agent_reflection(
            user_id,
            {
                "application_id":             application_id,
                "strategy_used":              app_record.get("cover_letter_angle", ""),
                "did_it_work":                reflection["was_correct"],
                "confidence_was":             int(app_record.get("agent_confidence", 3)),
                "confidence_should_have_been": reflection["confidence_should_have_been"],
                "lesson":                     reflection["lesson"],
                "timestamp":                  datetime.now(timezone.utc).isoformat(),
            },
        )
    except Exception as e:
        print(f"[API] WARNING: Stream 2 retain failed: {e}")

    pattern_discovered = None
    try:
        if reflection.get("pattern_to_add"):
            p = reflection["pattern_to_add"]
            pattern_data = {
                "pattern_id":          f"pattern-{application_id}-{req.status}",
                "pattern_type":        p.get("pattern_type", "general"),
                "pattern_description": p.get("pattern_description", ""),
                "evidence_count":      2,
                "confidence":          0.6,
                "action":              p.get("action", ""),
            }
            memory.retain_pattern(user_id, pattern_data)
            pattern_discovered = pattern_data

        all_apps_text = memory.recall_applications(
            user_id, query="all applications outcomes angles company types", max_tokens=5000,
        )
        parsed_apps = parse_applications_from_recall(all_apps_text)
        if len(parsed_apps) >= 2:
            extracted = extract_patterns(parsed_apps)
            for pat in extracted:
                if pat["evidence_count"] >= 2:
                    memory.retain_pattern(user_id, pat)
            if extracted and not pattern_discovered:
                pattern_discovered = extracted[0]
    except Exception as e:
        print(f"[API] WARNING: Pattern extraction failed: {e}")

    _applications[application_id] = app_record
    _save_applications()

    return {
        "lesson_learned":         reflection["lesson"],
        "was_correct":            reflection["was_correct"],
        "where_i_was_wrong":      reflection.get("where_i_was_wrong", ""),
        "confidence_delta":       reflection["confidence_delta"],
        "pattern_discovered":     pattern_discovered,
        "agent_confidence_change": reflection["confidence_delta"],
        "company_name":           app_record.get("company_name", ""),
        "role":                   app_record.get("role", ""),
    }


# ---------------------------------------------------------------------------
# GET /api/intelligence/{user_id}
# ---------------------------------------------------------------------------

@app.get("/api/intelligence/{user_id}")
async def intelligence_report(user_id: str):
    print(f"\n[API] GET /api/intelligence/{user_id}")
    try:
        mem_ctx = memory.recall_intelligence_report(user_id)
        report  = generate_intelligence_report(mem_ctx)
    except Exception as e:
        print(f"[API] ERROR in intelligence_report: {e}")
        report = {
            "whats_working": [], "whats_not_working": [], "agent_corrections": [],
            "action_items": [], "response_rate_by_angle": {}, "response_rate_by_timing": {},
            "response_rate_by_company_type": {}, "total_applications": 0,
            "total_responses": 0, "overall_response_rate": 0.0,
            "summary": "Intelligence report temporarily unavailable — check backend logs.",
        }

    try:
        raw_patterns = memory.recall_patterns(
            user_id, query="all patterns working not working response rate", max_tokens=4000,
        )
    except Exception:
        raw_patterns = ""

    return {
        "report":                report,
        "patterns":              report.get("whats_working", []) + report.get("whats_not_working", []),
        "agent_lessons":         report.get("agent_corrections", []),
        "response_rate_data": {
            "by_angle":        report.get("response_rate_by_angle", {}),
            "by_timing":       report.get("response_rate_by_timing", {}),
            "by_company_type": report.get("response_rate_by_company_type", {}),
        },
        "action_items":          report.get("action_items", []),
        "summary":               report.get("summary", ""),
        "overall_response_rate": report.get("overall_response_rate", 0),
        "total_applications":    report.get("total_applications", 0),
        "raw_pattern_stream":    raw_patterns,
    }


# ---------------------------------------------------------------------------
# POST /api/coverletter/generate
# ---------------------------------------------------------------------------

@app.post("/api/coverletter/generate")
async def generate_cover_letter(
    req: CoverLetterRequest,
    x_user_id: Optional[str] = Header(None),
):
    user_id = _resolve_user(x_user_id, req.user_id)
    print(f"\n[API] POST /api/coverletter/generate | user={user_id} | company={req.company}")
    try:
        mem_ctx      = memory.recall_for_cover_letter(user_id, req.company, req.jd_text)
        jd_analysis  = analyze_jd(req.jd_text, mem_ctx.get("patterns", ""))
        angle_result = recommend_angle(
            company=req.company, role=req.role,
            jd_analysis=jd_analysis, memory_context=mem_ctx,
        )
        opening = generate_cover_letter_opening(
            company=req.company, role=req.role, jd_text=req.jd_text,
            recommended_angle=angle_result["angle"], memory_context=mem_ctx,
        )
        return {
            "opening_paragraph":  opening,
            "angle_used":         angle_result["angle"],
            "agent_confidence":   angle_result["confidence"],
            "reasoning":          angle_result["reasoning"],
        }
    except Exception as e:
        print(f"[API] ERROR in generate_cover_letter: {e}")
        raise HTTPException(status_code=500, detail=f"Cover letter generation failed: {str(e)}")


# ---------------------------------------------------------------------------
# POST /api/chat — Free-form Q&A grounded in all 3 memory streams
# ---------------------------------------------------------------------------

@app.post("/api/chat")
async def chat(
    req: ChatRequest,
    x_user_id: Optional[str] = Header(None),
):
    user_id = _resolve_user(x_user_id, req.user_id)
    print(f"\n[API] POST /api/chat | user={user_id} | question='{req.question[:80]}'")
    try:
        mem_ctx = memory.recall_for_cover_letter(user_id, "", req.question)
        answer  = answer_question(req.question, mem_ctx)
        return {"answer": answer, "success": True}
    except Exception as e:
        print(f"[API] ERROR in chat: {e}")
        return {"answer": f"Memory unavailable right now. Error: {str(e)[:120]}", "success": False}


# ---------------------------------------------------------------------------
# GET /api/memory/streams/{user_id}
# ---------------------------------------------------------------------------

@app.get("/api/memory/streams/{user_id}")
async def memory_streams(user_id: str):
    print(f"[API] GET /api/memory/streams/{user_id}")
    try:
        return memory.recall_all_streams_raw(user_id)
    except Exception as e:
        print(f"[API] ERROR in memory_streams: {e}")
        return {"stream1_applications": [], "stream2_reflections": [], "stream3_patterns": []}


# ---------------------------------------------------------------------------
# GET /api/applications/{user_id}
# ---------------------------------------------------------------------------

@app.get("/api/applications/{user_id}")
async def list_applications(user_id: str):
    apps = [
        a for a in _applications.values()
        if a.get("user_id") == user_id
        or (not a.get("user_id") and user_id == "demo_user")
    ]

    if not apps:
        print(f"[API] No apps in store for {user_id} — attempting Hindsight fallback")
        recalled_text = memory.recall_applications(
            user_id,
            query="all applications submitted company role outcome status",
            max_tokens=8000,
        )
        if recalled_text:
            parsed = parse_applications_from_recall(recalled_text)
            for p in parsed:
                sid = f"recalled-{abs(hash(str(p))) % 100000}"
                app_rec = {
                    "application_id": sid,
                    "user_id":        user_id,
                    "company_name":   p.get("company_name", "Unknown"),
                    "role":           p.get("role", "Unknown"),
                    "apply_date":     p.get("apply_date", datetime.now(timezone.utc).isoformat()),
                    "company_type":   p.get("company_type", "unknown"),
                    "cover_letter_angle": p.get("cover_letter_angle", ""),
                    "response_status": p.get("response_status", "pending"),
                    "days_to_response": p.get("days_to_response"),
                    "agent_confidence": p.get("agent_confidence", 3),
                    "jd_signals": p.get("jd_signals", []),
                    "notes": "",
                }
                apps.append(app_rec)
                _applications[sid] = app_rec
            if apps:
                _save_applications()
                print(f"[API] Restored {len(apps)} apps from Hindsight for {user_id}")

    apps.sort(key=lambda a: a.get("apply_date", ""), reverse=True)
    return {"applications": apps, "total": len(apps)}


# ---------------------------------------------------------------------------
# GET /api/application/{application_id} — Single application detail
# ---------------------------------------------------------------------------

@app.get("/api/application/{application_id}")
async def get_application(application_id: str):
    app = _applications.get(application_id)
    if not app:
        raise HTTPException(status_code=404, detail="Application not found")
    return app


# ---------------------------------------------------------------------------
# POST /api/applications/seed  (for seed.py)
# ---------------------------------------------------------------------------

@app.post("/api/applications/seed")
async def seed_application(data: dict):
    try:
        app_id  = data.get("application_id", str(uuid.uuid4())[:8])
        user_id = data.get("user_id", "demo_user")
        data["application_id"] = app_id
        data["user_id"] = user_id

        _applications[app_id] = data
        _save_applications()

        memory.retain_application(user_id, data)

        if data.get("response_status") and data["response_status"] != "pending":
            angle   = data.get("cover_letter_angle", "")
            conf    = data.get("agent_confidence", 3)
            outcome = data["response_status"]
            worked  = outcome in ("interview", "offer")
            conf_sh = conf + 1 if worked else max(1, conf - 1)

            memory.retain_agent_reflection(
                user_id,
                {
                    "application_id":             app_id,
                    "strategy_used":              angle,
                    "did_it_work":                worked,
                    "confidence_was":             conf,
                    "confidence_should_have_been": conf_sh,
                    "lesson": (
                        "Angle worked — keep using it." if worked else "Angle failed — revisit strategy."
                    ),
                    "timestamp": data.get("apply_date", datetime.now(timezone.utc).isoformat()),
                },
            )

        print(f"[Seed] {app_id} | user={user_id} | {data.get('company_name')} | {data.get('response_status')}")
        return {"status": "seeded", "application_id": app_id}
    except Exception as e:
        import traceback
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=str(e))
