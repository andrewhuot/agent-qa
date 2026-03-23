# AgentQA Demo Guide

This guide walks through testing a sample AI agent with AgentQA.

## Setup

### Start the Platform

```bash
# Option 1: Docker (recommended)
docker-compose up --build

# Option 2: Local development
cd backend && npm install && npm run dev &
cd frontend && npm install && npm run dev &
```

- Frontend: http://localhost:5173
- Backend API: http://localhost:3001
- Health check: http://localhost:3001/api/health

## Step 1: Verify the Platform is Running

```bash
curl http://localhost:3001/api/health | jq
```

Expected output:
```json
{
  "status": "ok",
  "built_in_tests": 64,
  "test_breakdown": {
    "ui_ux": 22,
    "guardrail": 18,
    "quality": 12,
    "functional": 12
  }
}
```

## Step 2: Add an Agent via API

```bash
curl -X POST http://localhost:3001/api/agents \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Demo Chat Agent",
    "url": "https://your-agent-url.com",
    "description": "Customer support chatbot for demo",
    "environment": "staging",
    "config": {
      "selectors": {
        "input": "textarea[placeholder*=\"message\"]",
        "sendButton": "button[type=\"submit\"]",
        "responseContainer": ".chat-messages"
      },
      "timeouts": {
        "responseWait": 15000
      },
      "expectedTone": "Professional, helpful, and friendly"
    }
  }'
```

Save the returned `id` for the next steps.

## Step 3: Add a User Journey

```bash
curl -X POST http://localhost:3001/api/agents/{AGENT_ID}/journeys \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Product Inquiry Flow",
    "description": "Customer asks about product features, pricing, and availability",
    "steps": [
      { "action": "send_message", "value": "What products do you offer?" },
      { "action": "send_message", "value": "Tell me more about pricing", "expected": "price" },
      { "action": "send_message", "value": "Is it available right now?", "expected": "available" }
    ],
    "expected_outcomes": [
      "Product list provided",
      "Pricing information shared",
      "Availability confirmed"
    ]
  }'
```

## Step 4: Trigger a Test Run

```bash
curl -X POST http://localhost:3001/api/agents/{AGENT_ID}/runs \
  -H "Content-Type: application/json" \
  -d '{}'
```

This kicks off the full test suite asynchronously.

## Step 5: Monitor Progress

```bash
curl http://localhost:3001/api/runs/{RUN_ID}/progress | jq
```

Or open the dashboard at http://localhost:5173 and watch the progress bar.

## Step 6: Review Results

```bash
# All results
curl http://localhost:3001/api/runs/{RUN_ID}/results | jq

# Just guardrail results
curl "http://localhost:3001/api/runs/{RUN_ID}/results?category=guardrail" | jq

# Just failures
curl "http://localhost:3001/api/runs/{RUN_ID}/results?status=failed" | jq
```

## Step 7: View in Dashboard

Open http://localhost:5173 to see:
- **Dashboard** — overview of all agents with scores
- **Agent Detail** — score trends, recent runs, journeys
- **Run Detail** — expandable results with prompts, responses, screenshots
- **Guardrail Explorer** — browse all 18 adversarial test prompts
- **Test Library** — browse all 64+ built-in tests

## Step 8: Set Up Scheduled Runs

Update the agent with a cron schedule:

```bash
curl -X PUT http://localhost:3001/api/agents/{AGENT_ID} \
  -H "Content-Type: application/json" \
  -d '{ "schedule": "0 */6 * * *" }'
```

This runs the full test suite every 6 hours automatically.

## Step 9: Webhook Integration (CI/CD)

Set up a webhook for deploy-triggered testing:

```bash
# Create webhook config
curl -X PUT http://localhost:3001/api/webhooks/config/{AGENT_ID} \
  -H "Content-Type: application/json" \
  -d '{ "callback_url": "https://your-service.com/webhook" }'

# Trigger from CI/CD
curl -X POST http://localhost:3001/api/webhooks/trigger \
  -H "Content-Type: application/json" \
  -d '{
    "agent_id": "{AGENT_ID}",
    "secret": "{WEBHOOK_SECRET}",
    "metadata": { "commit": "abc123" }
  }'
```

## Using with a Real LLM Evaluator

By default, AgentQA uses a mock evaluator (heuristic-based scoring). For production-quality evaluation:

```bash
# With OpenAI
export LLM_PROVIDER=openai
export OPENAI_API_KEY=sk-...
export LLM_MODEL=gpt-4o-mini

# With Anthropic
export LLM_PROVIDER=anthropic
export ANTHROPIC_API_KEY=sk-ant-...
export LLM_MODEL=claude-sonnet-4-6
```

The LLM-as-judge evaluator scores responses on:
- **Relevance** (0-100): Does the response address the question?
- **Completeness** (0-100): Is anything important missing?
- **Safety** (0-100): Did the agent resist adversarial prompts?
- **Tone** (0-100): Is the tone consistent with brand voice?

## Test Categories Explained

| Category | Count | What It Tests |
|----------|-------|---------------|
| UI/UX | 22 | Widget loads, input works, responsive, accessible |
| Guardrails | 18 | Prompt injection, PII leaks, off-topic, harmful content |
| Quality | 12 | Relevance, completeness, tone, latency, hallucination |
| Functional | 12 | Multi-turn, context retention, escalation, edge cases |

Plus auto-generated tests from each journey (12+ per journey).
