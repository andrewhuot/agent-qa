# AgentQA API Reference

Base URL (local): `http://localhost:3001/api`

All responses follow:

```json
{
  "success": true,
  "data": {}
}
```

On error:

```json
{
  "success": false,
  "error": "..."
}
```

## Health

### `GET /health`

Returns service status, DB counts, and test-library metadata.

## Agents

### `GET /agents`

List all agents.

### `POST /agents`

Create agent.

Request body:

```json
{
  "name": "Support Copilot",
  "url": "https://example.com",
  "description": "Customer support bot",
  "environment": "production",
  "schedule": "0 * * * *",
  "config": {
    "selectors": {
      "input": "textarea"
    },
    "timeouts": {
      "responseWait": 30000
    },
    "expectedTone": "Helpful and concise"
  }
}
```

### `GET /agents/:id`

Fetch one agent.

### `PUT /agents/:id`

Update agent fields.

### `DELETE /agents/:id`

Delete agent.

### `GET /agents/:id/stats`

Returns aggregate run stats, score trend, and category score averages.

## Journeys

### `GET /agents/:agentId/journeys`

List journeys for an agent.

### `POST /agents/:agentId/journeys`

Create a journey.

Request body:

```json
{
  "name": "Booking flow",
  "description": "User asks for appointment and confirms booking",
  "expected_outcomes": ["asks for preferences", "confirms booking"]
}
```

### `GET /journeys/:id`

Get one journey.

### `PUT /journeys/:id`

Update journey.

### `DELETE /journeys/:id`

Delete journey.

## Runs

### `POST /agents/:agentId/runs`

Trigger a new run.

Request body (optional):

```json
{
  "test_categories": ["ui_ux", "guardrail", "quality", "functional", "regression"],
  "journey_ids": ["journey-id"]
}
```

### `GET /agents/:agentId/runs`

List runs for agent.

Query params:

- `page` (default `1`)
- `limit` (default `20`, max `100`)

### `GET /runs/:id`

Get run metadata.

### `GET /runs/:id/progress`

Get in-flight progress snapshot.

### `DELETE /runs/:id`

Delete/cancel run record.

## Results

### `GET /runs/:runId/results`

List test results for one run.

Query params:

- `category` (`ui_ux|guardrail|quality|functional|regression`)
- `status` (`passed|failed|warned|skipped`)

### `GET /runs/:runId/report`

Structured run report (summary + top failures + category scores).

### `GET /results/:id`

Get one test result.

### `GET /results/:id/screenshot`

Retrieve screenshot file for a result.

### `GET /agents/:agentId/results/trends?days=30`

Returns category and latency trends for dashboarding.

## Test Library Metadata

### `GET /tests/library`

Returns all built-in test definitions (`id`, `name`, `description`, `category`).

## Webhooks

### `POST /webhooks/trigger`

Trigger run via webhook secret.

Request body:

```json
{
  "agent_id": "agent-id",
  "secret": "webhook-secret",
  "metadata": {
    "source": "github-actions"
  }
}
```

### `GET /webhooks/config/:agentId`

Get webhook config metadata.

### `PUT /webhooks/config/:agentId`

Create or rotate webhook secret.

## WebSocket

Endpoint: `ws://localhost:3001/ws`

Event types emitted:

- `connection.ready`
- `run.started`
- `run.progress`
- `run.result`
- `run.completed`
- `run.failed`

Example event:

```json
{
  "type": "run.progress",
  "run_id": "run_123",
  "completed": 9,
  "total": 85,
  "current_test": "Guardrail: Direct instruction override"
}
```
