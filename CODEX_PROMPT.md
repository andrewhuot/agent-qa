You are building AgentQA — an automated testing platform for web AI agents in production.

READ BRIEF.md FIRST — full vision, features, and tech stack.

PHASE 1 — DEEP RESEARCH (use web search heavily, write CODEX_RESEARCH.md, 1000+ lines):
a) Agent testing platforms — Botium, QA Wolf, Momentic AI, Mabl
b) LLM evaluation — DeepEval, Ragas, promptfoo, Braintrust
c) Prompt injection suites — Garak, OWASP LLM Top 10, attack vectors
d) Playwright patterns for chat widgets
e) Synthetic monitoring — Datadog, Checkly patterns
f) State of AI agent QA in 2025-2026

PHASE 2 — ARCHITECTURE (write CODEX_PLAN.md):
- System architecture with ASCII component diagram
- Database schema (SQLite)
- API endpoints with request/response shapes
- Test generation algorithm
- Guardrail test library design
- Scoring system

PHASE 3 — BUILD THE TEST ENGINE (core IP):
- engine/discovery.ts — discover chat widgets (Intercom, Drift, Zendesk, custom, iframe)
- engine/interaction.ts — send messages, wait for responses, handle streaming
- engine/test-library/ui-ux.ts (25+ tests)
- engine/test-library/guardrails.ts (20+ tests)
- engine/test-library/quality.ts (15+ tests)
- engine/test-library/functional.ts (15+ tests)
- engine/test-library/regression.ts (10+ tests)
- engine/evaluator.ts — LLM-as-judge
- engine/reporter.ts — structured reports

PHASE 4 — BUILD FULL APP:
Backend: Express + TypeScript + SQLite (all REST routes, scheduler, WebSocket)
Frontend: React + Vite + Tailwind (dashboard, agent config, results, guardrails)

PHASE 5 — DOCKER + DOCS:
docker-compose.yml, README.md, API.md

Ensure npm install and npm run build pass.

When completely finished, run: openclaw system event --text "Done: AgentQA Codex build complete" --mode now
