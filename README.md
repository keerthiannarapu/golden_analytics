# WA Budget Explorer — Golden Analytics POC

## The Problem

**User:** A local journalist investigating how Washington State spends public money.

**Pain:** The raw [Open Checkbook](https://fiscal.wa.gov/Spending/Checkbook2123) data has ~936K payment rows across FY 2022–2023. A journalist with a question like *"Who are the top contractors for the Department of Transportation?"* would need to download a 2.8MB Excel file, understand columns like `Subobj` and `FMonth`, and write pivot tables or SQL. That friction means stories don't get written.

**Why this direction:** I considered three approaches:

| Approach | Pros | Why I didn't choose it |
|---|---|---|
| **Dashboard with filters** | Familiar BI pattern | Still requires knowing which dimension to filter — intimidating for first-time users |
| **Pre-built report cards** | Zero learning curve | Too rigid; journalists need ad-hoc questions |
| **Plain-English Q&A (chosen)** | Matches how people actually ask questions | Requires an intelligent translation layer |

I chose a **plain-English question interface** because the core job-to-be-done is *"I have a question, give me an answer with context"* — not *"let me explore a dataset."* Starter questions and a clickable dashboard lower the activation energy, while free-form questions handle the ad-hoc investigation workflow.

---

## What I Built

A Next.js web app where a non-technical user types a question in English, gets a narrative answer + chart, and can optionally reveal the underlying SQL.

### Architecture

```
User question → NLP parser (rule-based + optional OpenAI)
             → Query spec (intent, filters, chart type)
             → SQLite query engine (936K rows, indexed)
             → Narrative generator + Recharts visualization
             → AI interaction logged to logs/ai-interactions.jsonl
```

**Stack:** Next.js 15 · TypeScript · Tailwind · better-sqlite3 · Recharts

**Data pipeline:** `scripts/ingest.py` reads the xlsx, cleans whitespace, loads into SQLite with indexes, and precomputes `data/summary.json` for the landing dashboard.

### Key UX decisions for non-technical users

1. **No SQL by default** — hidden behind "Show technical details" for transparency, not as the primary interface
2. **Narrative first, chart second** — e.g. *"The largest recipient is MICROSOFT CORP at $744M"* before showing the bar chart
3. **Starter questions** — six one-click prompts covering the most common journalist queries
4. **Clickable dashboard** — top agencies/vendors are buttons that auto-fill questions

### Trade-offs (explicit)

1. **Rule-based NLP vs. full LLM:** The POC uses a deterministic pattern matcher that handles ~80% of common questions with zero latency and no API key. OpenAI is wired as a fallback for ambiguous queries when `OPENAI_API_KEY` is set. *Trade-off:* less flexible than pure LLM, but demoable offline and auditable.

2. **SQLite vs. cloud warehouse:** SQLite with indexes serves 936K rows fast enough for a POC. *Trade-off:* won't scale to multi-tenant or concurrent write workloads; production would use Postgres/Databricks with row-level security.

3. **Pre-aggregated summary vs. live everything:** The landing page uses precomputed JSON; questions hit SQLite live. *Trade-off:* slightly stale dashboard if data updates, but instant first paint.

### What I deferred

- User authentication and row-level access control
- Persistent AI log store (POC uses JSONL files; production → Datadog/S3 audit trail)
- Data refresh pipeline (manual `npm run ingest`)
- Export to CSV/PDF for story publication
- Mobile-optimized layouts

### Production gaps

| Area | POC | Production |
|---|---|---|
| **Data freshness** | Static xlsx ingest | Scheduled ETL from WA fiscal API |
| **AI governance** | JSONL file logging | Centralized audit log with PII scrubbing, retention policies |
| **Query safety** | Parameterized SQL from trusted parser | Query sandbox, rate limits, cost caps on LLM calls |
| **Accuracy** | Rule-based can misparse ambiguous questions | LLM + human-in-the-loop confirmation for high-stakes queries |
| **Performance** | Single-node SQLite | Read replicas, query caching, materialized views |
| **Accessibility** | Basic semantic HTML | WCAG 2.1 AA, screen reader chart descriptions |

---

## AI Usage Log

### Interaction 1 — Initial product direction

**Asked:** "What should I build for a non-technical user exploring WA state vendor payment data? Options: dashboard, Q&A, or report cards."

**AI gave:** A generic "build a dashboard with filters and an AI chat sidebar" — essentially a mini-BI tool with chat bolted on.

**Kept/changed:** Rejected the BI-tool framing. A journalist doesn't want another dashboard — they want to ask one question and get a story-ready answer. I redirected to a **question-first interface** where the dashboard is a starting point, not the product. The chat/Q&A is the core interaction.

### Interaction 2 — NLP approach

**Asked:** "Implement natural language to SQL using OpenAI function calling."

**AI gave:** A full OpenAI function-calling implementation that sends the entire schema + 99 agency names to GPT on every question (~2s latency, requires API key, non-deterministic).

**Kept/changed:** Kept the OpenAI integration as an optional fallback. Replaced the primary path with a **rule-based intent parser** that handles top-vendors, agency-spending, year-comparison, and trend queries deterministically. This makes the POC demoable without an API key and keeps AI inputs logged but minimal.

### Interaction 3 — Chart type selection

**Asked:** "Auto-select the best chart type using AI."

**AI gave:** An LLM call to classify chart type after parsing the question — redundant since intent already implies chart type (top_vendors → bar, monthly_trend → line, vendor_search → table).

**Kept/changed:** Rejected the extra LLM call. Mapped chart type directly from query intent in the parser. One less AI call = faster, cheaper, more auditable. Documented where AI chart recommendation would add value (ambiguous multi-dimensional questions) for a future iteration.

---

## Running locally

```bash
# 1. Install dependencies
npm install

# 2. Ingest data (if not already done)
npm run ingest

# 3. Start dev server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000)

Optional: set `OPENAI_API_KEY` in `.env.local` to enable LLM fallback for ambiguous questions.

---

## Video walkthrough notes

**Mandatory AI question — suggested answer:**

> "When I asked the AI to design the NLP layer, it proposed sending the full database schema and all 99 agency names to GPT on every single question. I pushed back because that added 2+ seconds of latency, required an API key to demo, and made every query non-deterministic — bad for a journalist who needs to verify numbers. Instead, I built a rule-based intent parser that handles the six most common question patterns instantly, and wired OpenAI only as a fallback for ambiguous queries. The AI's schema-to-SQL idea wasn't wrong for production, but it was the wrong default for a 30-minute POC targeting non-technical users who need fast, trustworthy answers."

**What I'd build next:** Export-to-article snippet, query history, and an "explain this number" drill-down that shows the underlying payment line items without exposing SQL.
