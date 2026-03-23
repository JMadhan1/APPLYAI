"""
agent.py — All Groq LLM calls for ApplyAI.

The agent uses all three Hindsight memory streams to:
  1. Analyse a job description and surface signals
  2. Recommend the single best cover-letter angle (with evidence from memory)
  3. Reflect on its own advice quality after an outcome is known
  4. Generate the full intelligence report

The agent tracks where IT was wrong — not just where the user went wrong.
"""

import os
import json
import re

from dotenv import load_dotenv
load_dotenv()

from groq import Groq

GROQ_API_KEY = os.getenv("GROQ_API_KEY", "")
GROQ_MODEL   = os.getenv("GROQ_MODEL", "llama3-70b-8192")

_groq: Groq | None = None


def get_groq() -> Groq:
    global _groq
    if _groq is None:
        _groq = Groq(api_key=GROQ_API_KEY)
    return _groq


def _chat(messages: list[dict], temperature: float = 0.3) -> str:
    """Single helper for all Groq completions."""
    client = get_groq()
    try:
        resp = client.chat.completions.create(
            model=GROQ_MODEL,
            messages=messages,
            temperature=temperature,
            max_tokens=2048,
        )
        return resp.choices[0].message.content or ""
    except Exception as e:
        print(f"[Groq] ERROR calling {GROQ_MODEL}: {str(e)[:200]}")
        raise


def _parse_json(raw: str) -> dict:
    """
    Extract JSON from a Groq response that may have markdown fences or prose.
    Falls back to an empty dict so the caller can handle gracefully.
    """
    raw = raw.strip()
    # Strip ```json ... ``` wrappers
    match = re.search(r"```(?:json)?\s*([\s\S]+?)\s*```", raw)
    if match:
        raw = match.group(1)
    try:
        return json.loads(raw)
    except json.JSONDecodeError:
        # Try extracting first {...} block
        match = re.search(r"\{[\s\S]+\}", raw)
        if match:
            try:
                return json.loads(match.group(0))
            except Exception:
                pass
    return {}


# ---------------------------------------------------------------------------
# 1. Analyse job description
# ---------------------------------------------------------------------------

def analyze_jd(jd_text: str, stream3_patterns: str) -> dict:
    """
    Analyse a job description and extract structured signals.

    Uses Stream 3 patterns so the agent can flag company/role types that
    historically have low response rates for this user.

    Returns:
        company_type, culture_signals[], technical_requirements[],
        what_they_value_most, red_flags[], jd_keywords[]
    """
    system = (
        "You are a job application intelligence engine. "
        "Analyse job descriptions and extract structured signals. "
        "Be concise and return valid JSON only — no markdown, no prose.\n\n"
        "User's historical patterns from memory:\n"
        f"{stream3_patterns or 'No patterns yet — first application.'}"
    )

    user = f"""Analyse this job description. Return ONLY valid JSON with these exact keys:

{{
  "company_type": "startup|scaleup|enterprise|govt",
  "culture_signals": ["list", "of", "cultural", "keywords"],
  "technical_requirements": ["list", "of", "technical", "skills"],
  "what_they_value_most": "one sentence",
  "red_flags": ["anything that historically low response for this user"],
  "jd_keywords": ["top", "10", "keywords", "from", "JD"]
}}

Job Description:
{jd_text[:3000]}"""

    raw = _chat([{"role": "system", "content": system}, {"role": "user", "content": user}])
    result = _parse_json(raw)

    # Defaults so caller never KeyErrors
    return {
        "company_type":           result.get("company_type", "unknown"),
        "culture_signals":        result.get("culture_signals", []),
        "technical_requirements": result.get("technical_requirements", []),
        "what_they_value_most":   result.get("what_they_value_most", ""),
        "red_flags":              result.get("red_flags", []),
        "jd_keywords":            result.get("jd_keywords", []),
    }


# ---------------------------------------------------------------------------
# 2. Recommend cover-letter angle
# ---------------------------------------------------------------------------

def recommend_angle(
    company: str,
    role: str,
    jd_analysis: dict,
    memory_context: dict,   # {past_applications, agent_lessons, patterns}
) -> dict:
    """
    Recommend the single best cover-letter angle based on all memory streams.

    The agent:
      - Reviews past successful and failed angles (Stream 1)
      - Acknowledges where its own prior reasoning was wrong (Stream 2)
      - Cites statistical patterns as evidence (Stream 3)
      - States a confidence score 1–5 that gets stored in Stream 2

    Returns:
        angle, reasoning, confidence (1-5), evidence_references[],
        draft_opening_paragraph
    """
    system = (
        "You are a job application strategist with a memory of this user's "
        "complete application history and outcomes. Your job is to recommend "
        "the single best cover letter angle for the next application.\n\n"
        "IMPORTANT: You have a documented history of your OWN reasoning errors "
        "below. You must learn from these and NOT repeat the same mistakes.\n\n"
        "=== PAST APPLICATION OUTCOMES (Stream 1) ===\n"
        f"{memory_context.get('past_applications') or 'No past applications yet.'}\n\n"
        "=== YOUR PAST REASONING ERRORS (Stream 2) ===\n"
        f"{memory_context.get('agent_lessons') or 'No self-corrections yet.'}\n\n"
        "=== DISCOVERED PATTERNS (Stream 3) ===\n"
        f"{memory_context.get('patterns') or 'No patterns yet.'}"
    )

    user = f"""Recommend the best cover letter angle for:
Company: {company}
Role: {role}
Company type: {jd_analysis.get('company_type')}
What they value most: {jd_analysis.get('what_they_value_most')}
Culture signals: {jd_analysis.get('culture_signals')}

Return ONLY valid JSON:

{{
  "angle": "one-sentence description of the recommended angle",
  "reasoning": "2-3 sentences explaining why, citing past evidence",
  "confidence": 3,
  "evidence_references": ["specific past data that supports this"],
  "draft_opening_paragraph": "50-80 word opening paragraph using this angle",
  "what_to_avoid": "one thing that historically failed for this user"
}}

Be specific. Reference past data. State your confidence honestly."""

    raw = _chat([{"role": "system", "content": system}, {"role": "user", "content": user}])
    result = _parse_json(raw)

    return {
        "angle":                   result.get("angle", "Lead with relevant project impact"),
        "reasoning":               result.get("reasoning", ""),
        "confidence":              int(result.get("confidence", 3)),
        "evidence_references":     result.get("evidence_references", []),
        "draft_opening_paragraph": result.get("draft_opening_paragraph", ""),
        "what_to_avoid":           result.get("what_to_avoid", ""),
    }


# ---------------------------------------------------------------------------
# 3. Reflect on outcome — agent self-correction
# ---------------------------------------------------------------------------

def reflect_on_outcome(
    original_recommendation: str,
    original_confidence: int,
    outcome: str,
    days_to_response: int | None,
    company: str,
    role: str,
    company_type: str,
) -> dict:
    """
    After an outcome is known, the agent evaluates the quality of its
    own previous advice. This populates Stream 2 (agent strategy memory).

    The agent answers:
      - Was my recommendation correct?
      - What did I get wrong in my reasoning?
      - What lesson do I carry forward?
      - Should my confidence have been higher or lower?
      - Is there a new pattern worth adding to Stream 3?

    Returns:
        was_correct, where_i_was_wrong, lesson, revised_confidence,
        pattern_to_add (optional dict), confidence_delta
    """
    outcome_label = {
        "interview": "GOT AN INTERVIEW — positive outcome",
        "offer":     "GOT AN OFFER — very positive outcome",
        "rejected":  "REJECTED — negative outcome",
        "no_response": "NO RESPONSE after 14+ days — likely ignored",
    }.get(outcome, outcome)

    system = (
        "You are an AI job application agent reviewing your own past advice. "
        "Be brutally honest about where your reasoning was wrong. "
        "Your self-corrections are stored as memories so you can improve. "
        "Return ONLY valid JSON."
    )

    user = f"""You previously recommended this strategy for {company} ({role}, {company_type}):
"{original_recommendation}"

Your stated confidence at the time: {original_confidence}/5
Actual outcome: {outcome_label}
Days to response: {days_to_response if days_to_response else 'No response'}

Evaluate yourself honestly. Return ONLY valid JSON:

{{
  "was_correct": true,
  "where_i_was_wrong": "be specific or say 'recommendation was sound'",
  "lesson": "one sentence: what you'd tell yourself before the next similar application",
  "revised_confidence": 3,
  "confidence_should_have_been": 2,
  "pattern_to_add": {{
    "pattern_type": "angle|timing|company_type|jd_signal",
    "pattern_description": "human-readable insight",
    "action": "what to do differently next time"
  }}
}}

Note: pattern_to_add should be null if no new pattern is worth adding."""

    raw = _chat([{"role": "system", "content": system}, {"role": "user", "content": user}])
    result = _parse_json(raw)

    was_correct = result.get("was_correct", outcome in ("interview", "offer"))
    conf_was    = original_confidence
    conf_sh     = int(result.get("confidence_should_have_been", original_confidence))

    return {
        "was_correct":               was_correct,
        "where_i_was_wrong":         result.get("where_i_was_wrong", ""),
        "lesson":                    result.get("lesson", ""),
        "revised_confidence":        int(result.get("revised_confidence", original_confidence)),
        "confidence_should_have_been": conf_sh,
        "confidence_delta":          conf_sh - conf_was,
        "pattern_to_add":            result.get("pattern_to_add"),
    }


# ---------------------------------------------------------------------------
# 4. Generate full intelligence report
# ---------------------------------------------------------------------------

def generate_intelligence_report(memory_context: dict) -> dict:
    """
    Synthesise all three memory streams into a complete intelligence report.

    Used by GET /api/intelligence/{user_id} and the Intelligence page.
    The agent produces:
      - What's provably working (with sample sizes)
      - What's provably not working
      - Where the agent was wrong in past recommendations
      - 3 evidence-backed action items for next application
      - Response rate by angle, timing, and company type (for charts)

    Returns a structured dict matching the Intelligence page sections.
    """
    system = (
        "You are an AI job application intelligence engine. "
        "You have access to a user's complete application history, your own "
        "past reasoning errors, and discovered patterns. "
        "Generate a brutally honest, evidence-backed intelligence report. "
        "Return ONLY valid JSON — no markdown wrappers."
    )

    user = f"""Synthesise everything you know about this user's job search.

=== STREAM 1 — ALL APPLICATIONS ===
{memory_context.get('all_applications') or 'No applications yet.'}

=== STREAM 2 — YOUR PAST REASONING ===
{memory_context.get('all_reflections') or 'No self-corrections yet.'}

=== STREAM 3 — PATTERNS ===
{memory_context.get('all_patterns') or 'No patterns yet.'}

Generate the intelligence report. Return ONLY valid JSON:

{{
  "whats_working": [
    {{
      "insight": "specific finding",
      "evidence_count": 3,
      "response_rate": 0.75,
      "example": "e.g. hackathon angle → 3/4 responses"
    }}
  ],
  "whats_not_working": [
    {{
      "insight": "specific finding",
      "evidence_count": 4,
      "response_rate": 0.0,
      "example": "e.g. CGPA angle → 0/6 responses"
    }}
  ],
  "agent_corrections": [
    {{
      "session": "Session N",
      "what_i_got_wrong": "specific error in reasoning",
      "lesson": "one sentence",
      "confidence_change": -2
    }}
  ],
  "action_items": [
    {{
      "action": "specific, actionable recommendation",
      "evidence": "what data supports this",
      "priority": 1
    }}
  ],
  "response_rate_by_angle": {{
    "hackathon_wins": 0.75,
    "cgpa_academic": 0.0,
    "project_impact": 0.5
  }},
  "response_rate_by_timing": {{
    "within_48hrs": 0.4,
    "3_to_7_days": 0.2,
    "after_7_days": 0.08
  }},
  "response_rate_by_company_type": {{
    "startup": 0.4,
    "scaleup": 0.25,
    "enterprise": 0.05
  }},
  "total_applications": 8,
  "total_responses": 3,
  "overall_response_rate": 0.375,
  "summary": "2-3 sentence executive summary"
}}"""

    raw = _chat(
        [{"role": "system", "content": system}, {"role": "user", "content": user}],
        temperature=0.2,
    )
    result = _parse_json(raw)

    # Safe defaults if LLM returns partial JSON
    return {
        "whats_working":                result.get("whats_working", []),
        "whats_not_working":            result.get("whats_not_working", []),
        "agent_corrections":            result.get("agent_corrections", []),
        "action_items":                 result.get("action_items", []),
        "response_rate_by_angle":       result.get("response_rate_by_angle", {}),
        "response_rate_by_timing":      result.get("response_rate_by_timing", {}),
        "response_rate_by_company_type":result.get("response_rate_by_company_type", {}),
        "total_applications":           result.get("total_applications", 0),
        "total_responses":              result.get("total_responses", 0),
        "overall_response_rate":        result.get("overall_response_rate", 0.0),
        "summary":                      result.get("summary", ""),
    }


# ---------------------------------------------------------------------------
# 5. Generate personalised cover-letter opening paragraph
# ---------------------------------------------------------------------------

def generate_cover_letter_opening(
    company: str,
    role: str,
    jd_text: str,
    recommended_angle: str,
    memory_context: dict,
) -> str:
    """
    Generate a tailored 80-word opening paragraph for a cover letter.
    Uses the recommended angle plus relevant memory context.
    """
    system = (
        "You are an expert cover letter writer for software engineering roles. "
        "Write a compelling, specific opening paragraph based on the recommended "
        "angle and past evidence. Sound human and confident. No generic phrases."
    )

    user = f"""Write an 80-100 word opening paragraph for a cover letter.

Company: {company}
Role: {role}
Recommended angle: {recommended_angle}
What the company values: {jd_text[:500]}

Past successful applications context:
{memory_context.get('past_applications', '')[:600]}

Return ONLY the paragraph text — no JSON, no explanation."""

    return _chat(
        [{"role": "system", "content": system}, {"role": "user", "content": user}],
        temperature=0.5,
    ).strip()


# ---------------------------------------------------------------------------
# 6. Free-form Q&A grounded in all 3 memory streams
# ---------------------------------------------------------------------------

def answer_question(question: str, memory_context: dict) -> str:
    """
    Answer a free-form question about the user's job search.
    Grounds the answer in actual Stream 1/2/3 data.
    Used by POST /api/chat.
    """
    system = (
        "You are an expert job application advisor with deep knowledge of this user's "
        "complete application history, your own past reasoning errors, and discovered patterns. "
        "Answer questions based on the ACTUAL DATA provided. Be specific, cite evidence. "
        "Keep answers concise (3-5 sentences max). If there is no relevant data, say so honestly.\n\n"
        "=== PAST APPLICATIONS (Stream 1) ===\n"
        f"{memory_context.get('past_applications') or 'No applications yet.'}\n\n"
        "=== YOUR PAST REASONING LESSONS (Stream 2) ===\n"
        f"{memory_context.get('agent_lessons') or 'No lessons yet.'}\n\n"
        "=== DISCOVERED PATTERNS (Stream 3) ===\n"
        f"{memory_context.get('patterns') or 'No patterns yet.'}"
    )

    return _chat(
        [{"role": "system", "content": system}, {"role": "user", "content": question}],
        temperature=0.4,
    ).strip()
