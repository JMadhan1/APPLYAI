# ApplyAI — Job Application Intelligence

> I kept getting rejected from the same types of companies, using the same angles, making the same mistakes. The problem wasn't the applications. It was that nothing remembered why the last one failed.

ApplyAI is a job intelligence tool with **three Hindsight semantic memory streams**. Every rejection teaches it something. Every outcome updates its strategy. By application 8, it's running on rules it discovered from your specific history — not generic advice.

**The core idea:** most tools store your history. This one stores the AI's own reasoning errors, so it can't repeat them.

---

## What makes it different

Every other job tool is stateless. Same prompt, same advice, every time.

ApplyAI has three [Hindsight](https://github.com/vectorize-io/hindsight) memory streams that compound:

### Stream 1 — Your Application History
Every application stored with: company, role, JD signals, the angle used, and the real outcome.

### Stream 2 — The Agent's Own Mistakes ← this is the unusual part
After every outcome, the agent evaluates its **own recommendation quality**:
- *Was I right?*
- *Where exactly did my reasoning fail?*
- *What do I tell myself before the next similar application?*

**Real Stream 2 entries from a live session:**
```
"Agent's stated confidence was 3/5, but it should have been 2/5.
 The agent was overconfident."

"Agent exhibited an overconfident bias. Lesson: reduce confidence
 for startup roles with limited prior evidence."
```

These entries get stored in Hindsight and recalled semantically before every new recommendation. The agent reads its own failure log.

### Stream 3 — Discovered Patterns
Cross-application patterns, only stored when evidence_count ≥ 2:

```
"Leading with hackathon wins → 67% response rate (3 apps)"
"CGPA-first angle → 0% response rate (4 apps)"
"Startup companies → 40% response rate vs enterprise → 0%"
"Applications within 2 days of posting → 3× better outcomes"
```

---

## The demo flow

```bash
# 1. Start backend
cd backend && py -3.13 -m uvicorn main:app --reload

# 2. Seed 8 realistic applications (CS student, Indian market, known outcomes)
py -3.13 seed.py

# 3. Start frontend
cd frontend && npm run dev
```

Visit `http://localhost:3000` — enter **demo_user** to see seeded data.

### The 4-step demo that shows all three streams:

1. **Dashboard** — 8 applications, memory health widget shows live stream counts from Hindsight

2. **Log an application** at `/apply` — watch the animated loading screen: each Hindsight stream checks off one by one as the agent searches it. Result shows a "Memory Consulted" banner with numbered citations from Stream 1.

3. **Record an outcome** — select rejected/interview/offer. An animated "Agent is processing..." screen shows each stream being updated. The result shows the lesson the agent wrote about itself (Stream 2) and any new pattern discovered (Stream 3).

4. **Intelligence report** at `/intelligence` — patterns, what's working, what isn't, the full agent self-correction log, and response rate charts by angle/timing/company type.

---

## Architecture

```
User logs application
        │
        ▼
  FastAPI backend
        │
  ┌─────┴────────────────────────────┐
  │         Hindsight recall          │
  │  Stream 1: past applications     │
  │  Stream 2: agent self-corrections │
  │  Stream 3: discovered patterns   │
  └─────────────────────────────────┘
        │
   Groq LLM (llama-3.3-70b)
   ↳ JD analysis
   ↳ Angle recommendation (with evidence citations)
   ↳ Draft opening paragraph
        │
   User records outcome
        │
   Agent self-reflects → Stream 2
   Pattern check → Stream 3 (if evidence ≥ 2)
```

Each user gets three isolated Hindsight banks:
```
{ORG_ID}-{user_id}-s1-apps      # Stream 1
{ORG_ID}-{user_id}-s2-reflect   # Stream 2
{ORG_ID}-{user_id}-s3-patterns  # Stream 3
```

---

## What the agent actually learned from the seed data

After running `seed.py` (8 applications, realistic outcomes for an Indian CS student):

- Hackathon wins angle: **67% response rate** at startups
- CGPA/academic angle: **0% response rate** (4 rejections in a row)
- Startup companies: 40% response rate vs enterprise: ~5%
- Agent self-correction count in Stream 2: **5 entries**
- Agent confidence self-adjusted from 4/5 → 2/5 for enterprise roles

The agent stopped recommending the CGPA angle after seeing the pattern. That shift wasn't hardcoded — it emerged from Stream 2.

---

## Tech stack

| Layer | Technology |
|-------|-----------|
| Frontend | Next.js 15 + Tailwind CSS (dark SaaS theme) |
| Backend | FastAPI + Python 3.13 |
| Memory | [Hindsight](https://hindsight.vectorize.io) — 3 streams per user |
| LLM | Groq `llama-3.3-70b-versatile` |
| Persistence | `applications_store.json` (fast listing, survives restarts) |

---

## Key files

```
backend/
  agent.py       — All LLM calls (JD analysis, angle recommendation,
                   self-reflection, intelligence report, chat)
  memory.py      — All Hindsight retain/recall (3 streams, user isolation)
  patterns.py    — Pattern extraction (min 2 evidence points)
  main.py        — FastAPI routes
  seed.py        — 8 realistic demo applications

frontend/app/
  page.tsx                    — Dashboard + memory health widget
  apply/page.tsx              — Log application (animated stream loader)
  outcome/[id]/page.tsx       — Record outcome (animated agent learning)
  intelligence/page.tsx       — Full report with charts
  application/[id]/page.tsx   — Application detail
  applications/page.tsx       — Searchable list
  settings/page.tsx           — Identity + stream health
  components/
    Sidebar.tsx               — Nav with user identity block
    NameModal.tsx             — 3-step onboarding
    AgentChat.tsx             — Free-form Q&A grounded in memory
    MemoryStream.tsx          — Live stream viewer
    PatternCard.tsx
    ResponseRateChart.tsx
    StrategyEvolution.tsx
```

---

## Environment variables

```env
HINDSIGHT_API_KEY=      # From https://ui.hindsight.vectorize.io
HINDSIGHT_BASE_URL=https://api.hindsight.vectorize.io
HINDSIGHT_ORG_ID=       # Your organisation ID
GROQ_API_KEY=           # From https://console.groq.com
NEXT_PUBLIC_API_URL=http://localhost:8000
```

---

*Built with [Hindsight](https://github.com/vectorize-io/hindsight) for the Vectorize Hackathon.*
*The agent memory layer: [hindsight.vectorize.io](https://hindsight.vectorize.io)*
