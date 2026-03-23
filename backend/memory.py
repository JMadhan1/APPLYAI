"""
memory.py — ALL Hindsight retain/recall/reflect calls for ApplyAI.

Three distinct memory streams:
  STREAM 1: Application Episodic Memory — what happened, when, and how
  STREAM 2: Agent Strategy Memory — where the agent was right/wrong
  STREAM 3: Pattern Intelligence Memory — cross-application insights

Every retain/recall call is commented to explain:
  - Which stream
  - What is being stored/retrieved
  - Why this specific data matters for agent learning
"""

import os
import json
from datetime import datetime, timezone
from typing import Optional

from dotenv import load_dotenv
load_dotenv()

from hindsight_client import Hindsight

# ---------------------------------------------------------------------------
# Hindsight client initialisation
# ---------------------------------------------------------------------------
# Cloud base URL: https://hindsight.vectorize.io (organisation endpoint)
# The HINDSIGHT_API_KEY authenticates the request.
# Bank IDs are namespaced per user + stream so streams never cross-pollute.
HINDSIGHT_BASE_URL = os.getenv("HINDSIGHT_BASE_URL", "https://api.hindsight.vectorize.io")
HINDSIGHT_API_KEY  = os.getenv("HINDSIGHT_API_KEY", "")
HINDSIGHT_ORG_ID   = os.getenv("HINDSIGHT_ORG_ID", "")   # organisation / collection ID

_client: Optional[Hindsight] = None
# Track which bank IDs have been created this process lifetime so we only call
# create_bank() once per bank. 405 is returned by Hindsight when the bank does
# not exist, so we must create it before the first retain().
_created_banks: set = set()


def get_client() -> Hindsight:
    """Return a singleton Hindsight client."""
    global _client
    if _client is None:
        _client = Hindsight(base_url=HINDSIGHT_BASE_URL, api_key=HINDSIGHT_API_KEY)
    return _client


def _ensure_bank(bank_id: str, mission: str = "") -> None:
    """
    Create the Hindsight bank if it has not been created yet this session.
    Cached after first call per bank_id so we only create once per process.
    """
    global _created_banks
    if bank_id in _created_banks:
        return
    client = get_client()
    try:
        client.create_bank(
            bank_id=bank_id,
            name=bank_id,
            mission=mission or f"ApplyAI memory bank: {bank_id}",
        )
        print(f"[Hindsight] Created bank: {bank_id}")
    except Exception as e:
        err = str(e)
        if "409" in err or "already" in err.lower() or "exist" in err.lower():
            print(f"[Hindsight] Bank already exists (OK): {bank_id}")
        else:
            # Unexpected error — log it clearly so we can debug
            print(f"[Hindsight] WARNING create_bank failed for {bank_id}: {err[:200]}")
            # Don't add to cache so we retry next call
            return
    _created_banks.add(bank_id)


# ---------------------------------------------------------------------------
# Bank ID helpers
# ---------------------------------------------------------------------------
# Each user gets three independent banks — one per stream.
# Using separate banks keeps recall scoped and avoids noisy cross-stream hits.

def _bank_applications(user_id: str) -> str:
    return f"{HINDSIGHT_ORG_ID}-{user_id}-s1-apps"

def _bank_reflections(user_id: str) -> str:
    return f"{HINDSIGHT_ORG_ID}-{user_id}-s2-reflect"

def _bank_patterns(user_id: str) -> str:
    return f"{HINDSIGHT_ORG_ID}-{user_id}-s3-patterns"


# ===========================================================================
# STREAM 1: Application Episodic Memory
# Stores every application attempt with full context so the agent can later
# cross-reference what angle we used vs what outcome we received.
# ===========================================================================

class ApplicationMemory:
    """Manages all three memory streams for a single user."""

    # -----------------------------------------------------------------------
    # STREAM 1 — retain
    # -----------------------------------------------------------------------

    def retain_application(self, user_id: str, application_data: dict) -> str:
        """
        STREAM 1 — Store a new or updated application record.

        WHY THIS DATA:
          Storing the full application context (company, role, JD keywords,
          angle used, outcome, timing) gives the agent a fact base to query
          when asking "what worked for companies like this?" or "what angle
          succeeded in roles tagged 'startup'?".

        Called:
          - On POST /api/application/new (status = "pending")
          - On POST /api/application/{id}/outcome (status updated)
        """
        client = get_client()

        app_id = application_data.get("application_id", "")
        company = application_data.get("company_name", "")
        role    = application_data.get("role", "")
        angle   = application_data.get("cover_letter_angle", "")
        status  = application_data.get("response_status", "pending")
        date    = application_data.get("apply_date", datetime.now(timezone.utc).isoformat())

        # Build a rich natural-language sentence so Hindsight's LLM extractor
        # captures entities (company, role), relationships (used angle →
        # produced outcome), and temporal data (apply_date, days_to_response).
        content = (
            f"Application {app_id}: Applied to {company} for {role} on {date}. "
            f"Cover letter angle used: '{angle}'. "
            f"JD signals detected: {json.dumps(application_data.get('jd_signals', []))}. "
            f"Company type: {application_data.get('company_type', 'unknown')}. "
            f"Response status: {status}. "
            f"Days to response: {application_data.get('days_to_response', 'N/A')}. "
            f"Notes: {application_data.get('notes', '')}. "
            f"Agent recommended angle confidence: {application_data.get('agent_confidence', 'N/A')}/5."
        )

        # context field gives Hindsight a retrieval hint when querying
        # "which applications used a specific angle" or "which had outcome=interview"
        context = (
            f"stream:applications user:{user_id} "
            f"company:{company} role:{role} "
            f"angle:{angle} status:{status} "
            f"company_type:{application_data.get('company_type', 'unknown')}"
        )

        # STREAM 1 — ensure bank exists, then retain
        _ensure_bank(
            _bank_applications(user_id),
            mission="Stores job application records: company, role, angle used, outcome. Used to find similar past applications.",
        )
        print(f"[Hindsight] RETAIN stream1 | user={user_id} | app={app_id} | {company} | status={status}")
        client.retain(
            bank_id=_bank_applications(user_id),
            content=content,
            context=context,
            document_id=app_id,                       # idempotent: re-retain overwrites
            timestamp=date,
            tags=[
                f"status:{status}",
                f"company_type:{application_data.get('company_type', 'unknown')}",
                f"angle:{angle[:40]}",               # truncate for tag safety
            ],
        )
        return app_id

    # -----------------------------------------------------------------------
    # STREAM 2 — retain
    # -----------------------------------------------------------------------

    def retain_agent_reflection(self, user_id: str, reflection_data: dict) -> None:
        """
        STREAM 2 — Agent evaluates the quality of its own advice.

        WHY THIS DATA:
          This is what makes ApplyAI genuinely self-improving. The agent does
          NOT just track whether the user succeeded — it tracks where ITS OWN
          REASONING was wrong. By storing the original strategy, stated
          confidence, actual outcome, and a one-sentence lesson, future
          recall calls surface "I over-estimated confidence for enterprise
          roles" or "I wrongly assumed CGPA angle works for startups".

          Hindsight's Opinion/Experience networks are ideal here because
          this is the agent's subjective belief about its own performance.

        Called:
          - On POST /api/application/new (agent logs its strategy + confidence)
          - On POST /api/application/{id}/outcome (agent self-corrects)
        """
        client = get_client()

        app_id    = reflection_data.get("application_id", "")
        strategy  = reflection_data.get("strategy_used", "")
        worked    = reflection_data.get("did_it_work")
        conf_was  = reflection_data.get("confidence_was", 3)
        conf_sh   = reflection_data.get("confidence_should_have_been", 3)
        lesson    = reflection_data.get("lesson", "")
        timestamp = reflection_data.get("timestamp", datetime.now(timezone.utc).isoformat())

        # Natural-language form maximises entity / opinion extraction
        content = (
            f"Agent self-reflection for application {app_id}: "
            f"Strategy used: '{strategy}'. "
            f"Did it work: {worked}. "
            f"Confidence stated at time: {conf_was}/5. "
            f"Confidence should have been: {conf_sh}/5. "
            f"Lesson learned: {lesson}. "
            f"Bias direction: {'overconfident' if conf_was > conf_sh else 'underconfident' if conf_was < conf_sh else 'well-calibrated'}."
        )

        context = (
            f"stream:agent_reflections user:{user_id} "
            f"application:{app_id} "
            f"worked:{worked} "
            f"bias:{'over' if conf_was > conf_sh else 'under' if conf_was < conf_sh else 'calibrated'}"
        )

        # STREAM 2 — ensure bank exists, then retain
        _ensure_bank(
            _bank_reflections(user_id),
            mission="Stores agent self-reflections: was the recommendation correct, what reasoning was wrong, lessons learned.",
        )
        print(f"[Hindsight] RETAIN stream2 | user={user_id} | app={app_id} | worked={worked}")
        client.retain(
            bank_id=_bank_reflections(user_id),
            content=content,
            context=context,
            document_id=f"reflection-{app_id}",
            timestamp=timestamp,
            tags=[
                f"worked:{worked}",
                f"confidence_was:{conf_was}",
            ],
        )

    # -----------------------------------------------------------------------
    # STREAM 3 — retain
    # -----------------------------------------------------------------------

    def retain_pattern(self, user_id: str, pattern_data: dict) -> None:
        """
        STREAM 3 — Store a cross-application pattern.

        WHY THIS DATA:
          Patterns are only stored when evidence_count >= 2, making them
          trustworthy generalisations rather than one-off flukes. Future
          cover-letter recommendations pull from this stream first because
          patterns are the highest-signal memory the agent has. Storing
          pattern_type, description, evidence_count, confidence, and action
          lets the agent cite specific evidence when recommending angles.

        Examples of patterns that emerge:
          "Hackathon angle → 75% response rate across 4 applications"
          "Applications within 48 hrs of posting → 40% vs 8% after"
          "Enterprise companies → 0 responses in this user's history"

        Called:
          - After outcome updates when pattern_extraction detects a new
            or updated cross-application signal.
        """
        client = get_client()

        p_id    = pattern_data.get("pattern_id", f"pattern-{datetime.now().timestamp()}")
        p_type  = pattern_data.get("pattern_type", "general")
        p_desc  = pattern_data.get("pattern_description", "")
        evidence= pattern_data.get("evidence_count", 2)
        conf    = pattern_data.get("confidence", 0.5)
        action  = pattern_data.get("action", "")

        content = (
            f"Pattern {p_id} [{p_type}]: {p_desc}. "
            f"Evidence count: {evidence} applications. "
            f"Confidence: {conf:.0%}. "
            f"Recommended action: {action}."
        )

        context = (
            f"stream:patterns user:{user_id} "
            f"type:{p_type} confidence:{conf:.2f} evidence:{evidence}"
        )

        # STREAM 3 — ensure bank exists, then retain
        _ensure_bank(
            _bank_patterns(user_id),
            mission="Stores cross-application patterns: which angles work, response rates by company type, timing insights.",
        )
        print(f"[Hindsight] RETAIN stream3 | user={user_id} | pattern={p_id} | type={p_type} | evidence={evidence}")
        client.retain(
            bank_id=_bank_patterns(user_id),
            content=content,
            context=context,
            document_id=p_id,
            tags=[
                f"pattern_type:{p_type}",
                f"evidence:{evidence}",
            ],
        )

    # -----------------------------------------------------------------------
    # STREAM 1 — recall
    # -----------------------------------------------------------------------

    def recall_applications(self, user_id: str, query: str, max_tokens: int = 3000) -> str:
        """
        STREAM 1 — Retrieve past application records relevant to a query.

        WHY THIS RECALL:
          Before generating a new cover-letter angle, the agent queries
          Stream 1 for similar past applications so it can say "last 3
          times you applied to startups with a hackathon angle, you got
          interviews". Without this recall the agent has no evidence base.
        """
        client = get_client()
        print(f"[Hindsight] RECALL stream1 | user={user_id} | query='{query[:60]}'")
        try:
            # STREAM 1 — recall from applications bank
            response = client.recall(
                bank_id=_bank_applications(user_id),
                query=query,
                max_tokens=max_tokens,
                budget="mid",
            )
            result = _extract_text(response)
            print(f"[Hindsight] RECALL stream1 returned {len(result)} chars")
            return result
        except Exception as e:
            print(f"[Hindsight] recall_applications error (returning empty): {str(e)[:120]}")
            return ""

    # -----------------------------------------------------------------------
    # STREAM 2 — recall
    # -----------------------------------------------------------------------

    def recall_agent_reflections(self, user_id: str, query: str, max_tokens: int = 2000) -> str:
        """
        STREAM 2 — Retrieve past instances of agent self-correction.

        WHY THIS RECALL:
          When the agent is about to give advice, querying its own past
          reasoning errors prevents it from repeating the same mistakes.
          "I previously over-estimated the CGPA angle for enterprise roles —
          confidence was 4/5 but should have been 1/5."
        """
        client = get_client()
        print(f"[Hindsight] RECALL stream2 | user={user_id} | query='{query[:60]}'")
        try:
            # STREAM 2 — recall from agent reflections bank
            response = client.recall(
                bank_id=_bank_reflections(user_id),
                query=query,
                max_tokens=max_tokens,
                budget="mid",
            )
            result = _extract_text(response)
            print(f"[Hindsight] RECALL stream2 returned {len(result)} chars")
            return result
        except Exception as e:
            print(f"[Hindsight] recall_reflections error (returning empty): {str(e)[:120]}")
            return ""

    # -----------------------------------------------------------------------
    # STREAM 3 — recall
    # -----------------------------------------------------------------------

    def recall_patterns(self, user_id: str, query: str, max_tokens: int = 2000) -> str:
        """
        STREAM 3 — Retrieve cross-application patterns relevant to a query.

        WHY THIS RECALL:
          Patterns are the highest-signal, most generalised knowledge the
          agent has about this user's job search. Querying here first gives
          the agent concrete statistics ("40% response rate when applying
          within 48 hrs") rather than anecdotes.
        """
        client = get_client()
        print(f"[Hindsight] RECALL stream3 | user={user_id} | query='{query[:60]}'")
        try:
            # STREAM 3 — recall from patterns bank
            response = client.recall(
                bank_id=_bank_patterns(user_id),
                query=query,
                max_tokens=max_tokens,
                budget="mid",
            )
            result = _extract_text(response)
            print(f"[Hindsight] RECALL stream3 returned {len(result)} chars")
            return result
        except Exception as e:
            print(f"[Hindsight] recall_patterns error (returning empty): {str(e)[:120]}")
            return ""

    # -----------------------------------------------------------------------
    # Combined recall helpers used by agent.py
    # -----------------------------------------------------------------------

    def recall_for_cover_letter(
        self,
        user_id: str,
        target_company: str,
        jd_text: str,
    ) -> dict:
        """
        Recall all three streams to assemble context for a cover letter
        angle recommendation.

        WHY ALL THREE:
          - Stream 1 gives concrete past application outcomes
          - Stream 2 reveals where the agent was previously over/under-confident
          - Stream 3 supplies the strongest statistical patterns

        Returns a dict with three keys so agent.py can compose each into
        the appropriate section of its prompt.
        """
        query_base = f"cover letter angle for {target_company}, job: {jd_text[:300]}"

        return {
            "past_applications": self.recall_applications(
                user_id,
                query=f"past applications similar companies similar roles outcomes: {query_base}",
            ),
            "agent_lessons": self.recall_agent_reflections(
                user_id,
                query=f"agent reasoning errors overconfidence cover letter strategy: {query_base}",
            ),
            "patterns": self.recall_patterns(
                user_id,
                query=f"patterns angles timing company type response rate: {query_base}",
            ),
        }

    def recall_intelligence_report(self, user_id: str) -> dict:
        """
        Recall everything to generate the "What have I learned?" report on
        the Intelligence page.

        WHY THIS RECALL:
          The intelligence report needs the full picture — all applications
          for response-rate statistics, all agent reflections for the
          self-correction timeline, and all patterns for the evidence-backed
          action items section.
        """
        return {
            "all_applications": self.recall_applications(
                user_id,
                query=(
                    "all applications outcomes response status interview "
                    "rejected no_response offer angles used company types timing"
                ),
                max_tokens=4000,
            ),
            "all_reflections": self.recall_agent_reflections(
                user_id,
                query=(
                    "agent self reflection lessons learned confidence calibration "
                    "strategy errors bias corrections"
                ),
                max_tokens=3000,
            ),
            "all_patterns": self.recall_patterns(
                user_id,
                query=(
                    "all patterns working not working response rate angle "
                    "timing company type evidence count"
                ),
                max_tokens=3000,
            ),
        }

    def recall_all_streams_raw(self, user_id: str) -> dict:
        """
        Returns the last N entries from each stream for the MemoryStream
        UI component (GET /api/memory/streams/{user_id}).

        WHY RAW:
          The dashboard panel shows Hindsight working in real time — judges
          can see all three streams updating live after each action.
        """
        client = get_client()

        def _recall_recent(bank_id: str, label: str) -> list:
            try:
                response = client.recall(
                    bank_id=bank_id,
                    query=f"most recent {label}",
                    max_tokens=4096,
                    budget="high",
                    include_chunks=True,
                )
                results = getattr(response, "results", []) or []
                return [
                    {
                        "text": getattr(r, "text", str(r))[:400],
                        "score": getattr(r, "score", None),
                    }
                    for r in results[:5]
                ]
            except Exception:
                return []

        return {
            "stream1_applications": _recall_recent(
                _bank_applications(user_id), "applications submitted"
            ),
            "stream2_reflections": _recall_recent(
                _bank_reflections(user_id), "agent reflections self-corrections"
            ),
            "stream3_patterns": _recall_recent(
                _bank_patterns(user_id), "patterns discovered"
            ),
        }


# ---------------------------------------------------------------------------
# Utility
# ---------------------------------------------------------------------------

def _extract_text(response) -> str:
    """
    Extract a string from a Hindsight RecallResponse.
    Handles both list-of-results and plain-string returns gracefully.
    """
    if response is None:
        return ""
    # RecallResponse exposes .results (list[RecallResult])
    results = getattr(response, "results", None)
    if results:
        return "\n\n".join(
            getattr(r, "text", str(r)) for r in results if r
        )
    # Fallback — some versions return the text directly
    if isinstance(response, str):
        return response
    return str(response)
