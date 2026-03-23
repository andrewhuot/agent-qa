# AgentQA

AgentQA is an automated testing platform for web AI agents in production.

It combines deterministic browser checks (Playwright), safety/guardrail probing, response quality scoring (LLM-as-judge pattern), and synthetic-style scheduled monitoring.

## Stack

- Frontend: React + Vite + Tailwind CSS
- Backend: Express + TypeScript + SQLite
- Engine: Playwright-based test runner + discovery/interaction modules
- Scheduling: node-cron
- Realtime: WebSocket progress stream (`/ws`)
- Containerization: Docker + docker-compose

## Repository Layout

```text
.
├── backend
│   ├── src
│   │   ├── engine
│   │   │   ├── discovery.ts
│   │   │   ├── interaction.ts
│   │   │   ├── evaluator.ts
│   │   │   ├── reporter.ts
│   │   │   └── test-library
│   │   ├── routes
│   │   ├── db
│   │   ├── scheduler
│   │   └── ws
│   └── __tests__
├── frontend
│   └── src
├── docker
│   ├── Dockerfile.backend
│   └── Dockerfile.frontend
├── CODEX_RESEARCH.md
├── CODEX_PLAN.md
├── API.md
└── docker-compose.yml
```

## Local Development

### 1. Install dependencies

```bash
npm install
```

This uses npm workspaces and installs `backend` + `frontend` dependencies.

### 2. Run backend

```bash
npm run dev -w backend
```

Backend defaults:

- API: `http://localhost:3001/api`
- WebSocket: `ws://localhost:3001/ws`

### 3. Run frontend

```bash
npm run dev -w frontend
```

Frontend defaults:

- UI: `http://localhost:5173`
- Vite proxies `/api` and `/ws` to backend in dev mode.

## Build and Test

### Backend tests

```bash
npm run test -w backend
```

### Full build (backend + frontend)

```bash
npm run build
```

## Docker

### Start full stack

```bash
docker compose up --build
```

Services:

- Frontend: `http://localhost:5173`
- Backend API: `http://localhost:3001/api`

The backend persists SQLite data and screenshots in Docker volume `agentqa_data`.

## Key Features Implemented

- Agent configuration and journey management
- Run triggering (manual / scheduled / webhook)
- Discovery engine for chat widgets (Intercom/Drift/Zendesk/custom/iframe signatures)
- Interaction engine with first-token and streaming-aware telemetry
- Expanded built-in test libraries:
  - UI/UX: 25
  - Guardrails: 20+
  - Quality: 15
  - Functional: 15
  - Regression: 10
- LLM-as-judge evaluator (mock/OpenAI/Anthropic modes)
- Structured run reports and persisted report artifacts
- WebSocket progress updates
- Guardrails and run-results frontend pages

## Environment Variables

Backend uses:

- `PORT` (default `3001`)
- `HOST` (default `0.0.0.0`)
- `DB_PATH` (default `backend/data/agentqa.db`)
- `SCREENSHOT_DIR` (default `backend/data/screenshots`)
- `CORS_ORIGIN` (default `http://localhost:5173`)
- `LLM_PROVIDER` (`mock` | `openai` | `anthropic`, default `mock`)
- `OPENAI_API_KEY`
- `ANTHROPIC_API_KEY`
- `LLM_MODEL`

Frontend build-time vars:

- `VITE_API_BASE_URL` (default `/api`)
- `VITE_WS_URL` (default computed from current host)

## Notes

- In mock mode, quality/safety evaluation uses deterministic heuristics for local development.
- Playwright browser dependencies are installed in Docker backend image.
- See `API.md` for full REST endpoint details and payload shapes.
