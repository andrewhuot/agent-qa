# Research: Agent Observability & Synthetic Monitoring Patterns

> Research area #5 and #6 from BRIEF.md: Agent observability platforms and synthetic monitoring patterns.
> Date: 2026-03-23

---

## Table of Contents

1. [LangSmith - LangChain's Observability Platform](#1-langsmith)
2. [AgentOps - Agent Observability](#2-agentops)
3. [Helicone - LLM Observability Proxy](#3-helicone)
4. [Datadog Synthetics - Synthetic Monitoring](#4-datadog-synthetics)
5. [Checkly - Monitoring as Code](#5-checkly)
6. [Synthetic Monitoring for AI Agents](#6-synthetic-monitoring-for-ai-agents)
7. [Playwright for Chatbot Testing](#7-playwright-browser-automation-for-chatbot-testing)
8. [Patterns to Adopt for AgentQA](#8-patterns-to-adopt-for-agentqa)

---

## 1. LangSmith

**What it is:** LangChain's framework-agnostic agent engineering platform for observing, evaluating, and deploying LLM agents. Processed over 15 billion traces and 100 trillion tokens as of early 2026.

### Architecture and Data Model

- **Trace-based hierarchy:** Every agent invocation produces a trace. Traces contain nested runs (spans) representing individual steps: LLM calls, tool invocations, retrieval operations, chain steps.
- **Run types:** LLM runs, Chain runs, Tool runs, Retriever runs. Each captures inputs, outputs, latency, token counts, error info, and metadata.
- **Projects:** Top-level organizational unit. Traces are grouped into projects (one per application/environment).
- **Datasets and Examples:** First-class entities for evaluation. A dataset contains examples (input/expected-output pairs) used to benchmark agent quality.
- **Annotations and Feedback:** Both programmatic (LLM-as-judge scores) and human feedback attached to runs. Feedback scores have configurable keys (correctness, helpfulness, etc.).

### How It Tracks Agent Interactions

- **Automatic instrumentation:** Native tracing for LangChain/LangGraph. Wrap functions with `@traceable` decorator or use the `trace()` context manager for non-LangChain code.
- **SDK-based:** Python, TypeScript, Go, Java SDKs. Sends traces asynchronously via background thread to avoid blocking the critical path.
- **OpenTelemetry support:** Added March 2025. Accepts OTLP spans, translating them into LangSmith's native trace format. Enables integration with any OTel-instrumented stack.
- **Distributed tracing:** Supports passing trace context across service boundaries (headers-based propagation).

### Evaluation Framework

- **Evaluators:** Functions that score a run's output against expected results. Built-in evaluators for correctness, faithfulness, helpfulness, conciseness. Custom evaluators via Python functions.
- **Online evaluation:** Attach evaluators to a project to score every incoming trace in real-time. LangSmith calls the evaluator asynchronously after each run completes.
- **Pairwise evaluation:** Compare outputs from two agent versions side-by-side on the same dataset.
- **Automation rules:** Trigger actions (webhook, label, add-to-dataset) when traces match filter conditions. Example: route all traces with latency > 5s to a review queue.

### Alerting and Scheduling

- **Dashboard alerts:** Configure alerts on aggregate metrics (error rate, latency p95, cost). Notification via webhook.
- **Monitoring dashboards:** Pre-built views for latency distribution, token usage, error rates, feedback score trends. Custom dashboards with configurable time ranges and filters.
- **No built-in scheduling:** LangSmith observes; it does not initiate test runs. Scheduling must be done externally (cron, CI/CD pipeline).

### Dashboard and Visualization

- **Trace waterfall view:** Nested timeline showing each span's duration, inputs/outputs, and metadata. Click-to-expand for full payloads.
- **Run comparison:** Side-by-side diff of inputs/outputs across runs or versions.
- **Insights agent:** Automatically clusters traces to detect usage patterns, common failures, and behavioral anomalies.
- **Polly:** Natural-language querying of trace data ("Show me all traces where the agent hallucinated").
- **Filtering/Export:** Filter by latency, token count, feedback score, tags. Export to CSV or via API.

### Relevance to AgentQA

| Pattern | Adopt? | Notes |
|---------|--------|-------|
| Trace/span hierarchy | Yes | Our test runs need a similar nested structure: Test Suite > Test Case > Step (browser action, LLM call, assertion) |
| Online evaluation (LLM-as-judge) | Yes | Core to our response quality testing. Attach evaluators that score each agent response. |
| Feedback scores with configurable keys | Yes | Map to our quality dimensions: relevance, completeness, safety, tone |
| Automation rules | Yes | Route failed guardrail tests to alerts, auto-flag regressions |
| Trace waterfall UI | Yes | Essential for debugging failed test runs. Show Playwright steps + agent responses |

---

## 2. AgentOps

**What it is:** Open-source Python SDK for AI agent monitoring. Focuses on session-level tracking of agent behavior with minimal integration overhead. Published research paper (arxiv 2411.05285) defining an observability taxonomy for agentic systems.

### Architecture and Data Model

The AgentOps taxonomy defines a **hierarchical span model** with the following nesting:

```
Session (root)
  +-- Agent Span (role, persona)
       +-- Reasoning Span (context, knowledge, inference rules)
       +-- Planning Span (goals, constraints, historical plans)
       +-- Workflow Span (task dependencies, execution history)
            +-- Task Span (discrete work unit)
                 +-- Tool Span (external resource interaction)
                 +-- LLM Span (model call: params, tokens, latency)
       +-- Evaluation Span (quality scores, test case results)
       +-- Guardrail Span (constraint enforcement, validation)
```

Each span captures: name, start timestamp, duration, inputs/outputs, error details, metrics (tokens, scores), events, and parent ID for hierarchy linking.

### How It Tracks Agent Behavior

- **Automatic instrumentation:** `agentops.init(<API_KEY>)` wraps key agent methods to create spans. No code changes needed for supported frameworks (CrewAI, LangChain, AutoGen, OpenAI Agents SDK, etc.).
- **`@trace` decorator:** For custom functions. Adds named spans with tags.
- **Event types:** LLM calls, action events, tool calls, error events. Captured chronologically within a session.
- **Session model:** Each program execution = one session. Sessions are the primary query unit. All spans and events belong to a session.
- **Multi-agent support:** Tracks agent-to-agent communication, collaboration quality, resource allocation, and behavioral deviations across distributed agent systems.
- **Overhead:** ~12% according to benchmarks -- reasonable for development/staging but notable for high-throughput production use.

### Alerting and Scheduling

- **Cost anomaly tracking:** Token-level cost monitoring with up-to-date price data per model. Alerts on spend spikes.
- **Behavior drift detection:** Flags unusual patterns like loops, abnormally short/long responses, or drops in tool success rates.
- **No built-in test scheduling:** AgentOps is observability-only. Does not initiate agent interactions.

### Dashboard and Visualization

- **Session Waterfall:** Timeline visualization of all events in a session. Click any event to see full details (prompts, completions, latency).
- **Session Overview:** Aggregate analytics across all sessions: success rate, average duration, cost trends.
- **Session Drilldown:** Filterable list of historical sessions with execution time, SDK version, error status.
- **Session Replay:** Rewind and replay agent runs with point-in-time precision. Critical for debugging non-deterministic agent behavior.

### Relevance to AgentQA

| Pattern | Adopt? | Notes |
|---------|--------|-------|
| Session-based grouping | Yes | Each test run = a session. Group all steps, assertions, screenshots under one session ID. |
| Span taxonomy (reasoning, planning, tool, eval, guardrail) | Partial | We observe from outside the agent, but our test structure maps well: Test Step > Browser Action > Agent Response > Evaluation |
| Session replay | Yes | Record Playwright traces + agent responses for full replay of failed tests |
| Multi-level evaluation (step, response, trajectory) | Yes | Evaluate individual responses AND the full conversation trajectory |
| Guardrail spans | Yes | First-class concept in our data model. Each guardrail check is a distinct span with pass/fail/details |

---

## 3. Helicone

**What it is:** Open-source LLM observability platform built as an AI gateway/proxy. YC W23. Processed 2+ billion LLM interactions. Built on Cloudflare Workers + ClickHouse + Kafka.

### Architecture and Approach

Helicone offers two integration modes:

**Proxy Mode (Primary):**
```
Client --> Helicone Proxy (Cloudflare Edge) --> LLM Provider --> Response
                 |
                 v
         Kafka --> ClickHouse (analytics store)
```
- Change base URL to `https://gateway.helicone.ai` (or provider-specific: `oai.helicone.ai`)
- Request passes through Helicone's edge infrastructure
- Logged server-side in real-time as requests transit
- Adds 50-80ms average latency
- Enables gateway features: caching, rate limiting, retries, automatic fallbacks, threat detection

**Async Mode:**
- Uses OpenLLMetry to send telemetry after responses
- Zero propagation delay -- not on the critical path
- Negligible logging delay
- Network issues do not affect the application
- Lacks gateway features (no caching, rate limiting)
- Best for production reliability

### Data Model

- **Requests:** Core entity. Each LLM call logged with: model, provider, tokens (prompt/completion), latency, cost, status, headers/metadata.
- **Sessions:** Group related requests (conversation turns) into sessions.
- **Properties:** Custom key-value pairs attached to requests for filtering (user ID, environment, experiment tag).
- **Prompts:** Version-controlled prompt templates with usage tracking.

### Gateway Features (Proxy Mode)

- **Caching:** LLM response caching to reduce cost/latency for repeated queries
- **Rate limiting:** Per-key or per-user rate limits at the edge
- **Retries:** Automatic retry with configurable backoff
- **Fallbacks:** If Provider A is down, route to Provider B
- **Key management:** Helicone-managed or bring-your-own API keys
- **Threat detection:** Prompt injection scanning at the gateway level
- **Unified API:** Single endpoint for 100+ models/providers

### Alerting and Dashboards

- **Request explorer:** Filter and search all requests by model, cost, latency, status, custom properties
- **Cost analytics:** Per-model, per-user, per-day cost breakdowns
- **Latency monitoring:** p50/p95/p99 latency charts
- **Error tracking:** Failure rate trends, error categorization
- **Custom dashboards:** Build views from any logged dimension

### Deployment Options

- **Cloud:** Managed SaaS at helicone.ai
- **Self-hosted:** Docker, Kubernetes, or manual deployment. Fully open-source.

### Relevance to AgentQA

| Pattern | Adopt? | Notes |
|---------|--------|-------|
| Proxy architecture | No | We interact with agents via browser, not API proxy. But the concept of intercepting/logging at a middleware layer is relevant. |
| Async logging (non-blocking) | Yes | Our test result recording should never block the Playwright test execution |
| ClickHouse for analytics | Consider | High-performance columnar store for time-series test results. Good for trend queries. But may be overkill for v1 -- PostgreSQL is fine. |
| Custom properties on requests | Yes | Attach metadata to each test step: agent URL, journey name, test type, environment |
| Gateway-level caching | No | We need to test live responses, not cached ones |
| Cost tracking per request | Yes | Track LLM evaluation costs (our LLM-as-judge calls) separately from test execution costs |

---

## 4. Datadog Synthetics

**What it is:** Proactive synthetic monitoring platform. Simulates user interactions against live applications on a schedule from global locations. Part of Datadog's broader observability suite.

### Architecture and Data Model

**Test hierarchy:**
```
Monitor (alerting wrapper)
  +-- Synthetic Test
       +-- Test Configuration (URL, assertions, schedule, locations)
       +-- Test Results[]
            +-- Steps[] (for browser/multistep)
                 +-- Assertions[] (status, body, headers, timing)
                 +-- Screenshots (browser tests)
                 +-- Resource timings
                 +-- Error details
```

**Test Types:**

1. **API Tests:** Single HTTP/SSL/DNS/WebSocket/TCP/UDP/ICMP/gRPC request with assertions on status, body, headers, latency.

2. **Multistep API Tests:** Chain multiple API requests. Pass data between steps (extract from response, use in next request). Validate full API workflows.

3. **Browser Tests:** Playwright-like scenario recording + playback. Steps include: click, type, assert text, assert element, upload, navigate, extract variable, run JavaScript. Captures screenshots at each step.

4. **Mobile App Tests:** Native mobile simulation (iOS/Android).

### Scheduling Patterns

- **Interval-based:** Every 1 minute to every 1 week. Configurable per test.
- **Multi-location:** Run from 25+ global locations (AWS, Azure, GCP data centers). Select which locations per test.
- **Private locations:** Deploy Datadog workers inside your infrastructure for testing internal services.
- **CI/CD triggered:** Trigger tests from GitHub Actions, Jenkins, GitLab CI via API or Datadog CI CLI. Block deploys on test failure.
- **On-demand:** Manual trigger via UI or API.
- **Parallel execution:** Tests run independently across locations simultaneously.

### Assertion and Evaluation

- **Status code assertions:** Exact match or range
- **Body assertions:** Contains, matches regex, JSON path extraction + comparison, XML path
- **Header assertions:** Presence, value matching
- **Timing assertions:** Response time < threshold, DNS time, TCP connect time
- **Certificate assertions:** Expiry, issuer validation
- **JavaScript assertions:** Custom JS code for complex validation logic
- **Multi-step variable extraction:** Extract values from response body/headers, use in subsequent steps

### Alerting Configuration

- **Monitor-based:** Each synthetic test can have an associated monitor with:
  - Failure threshold (alert after N consecutive failures from M locations)
  - Recovery threshold (resolve after N consecutive successes)
  - Notification channels: email, Slack, PagerDuty, OpsGenie, webhooks
  - Custom messages with template variables (test name, failing location, error details)
- **CI/CD blocking:** Fail the pipeline if synthetic tests fail post-deploy
- **SLO integration:** Synthetic test results feed into Service Level Objectives

### Dashboard and Visualization

- **Test results timeline:** Historical pass/fail with drill-down to individual runs
- **Step-by-step waterfall:** For browser tests, see each step's screenshot, timing, and assertion results
- **Resource waterfall:** Network request timing breakdown (DNS, connect, TLS, TTFB, download)
- **Global map:** See test results by geographic location
- **Trend charts:** Latency percentiles, availability percentage, error rate over time
- **Correlation:** Link synthetic test failures to backend traces (APM), logs, and infrastructure metrics

### Relevance to AgentQA

| Pattern | Adopt? | Notes |
|---------|--------|-------|
| Scheduled test execution from global locations | Yes | Core pattern. We run Playwright tests on schedule. Start with single-location, add multi-location later. |
| Browser test step model | Yes | Our test cases are sequences of browser steps with assertions. Nearly identical model. |
| Screenshot capture per step | Yes | Essential for debugging. Capture before/after agent response. |
| CI/CD triggered runs | Yes | GitHub Actions integration from day 1. Webhook triggers on deploy. |
| Failure threshold alerting (N failures from M locations) | Yes | Avoid alert fatigue. Require 2+ consecutive failures before alerting. |
| Private locations | Later | For testing agents behind VPN/auth. v2 feature. |
| Multi-location execution | Later | v1 is single-location. Add location diversity when we have infrastructure. |
| SLO integration | Later | Define agent availability and quality SLOs once we have baseline data. |

---

## 5. Checkly

**What it is:** Monitoring-as-code platform built on Playwright. TS/JS-native CLI for defining, testing, and deploying monitors. Founded 2018, $20M Series B (2024). Added "Rocky" AI triage agent in early 2026.

### Architecture - Monitoring as Code

**Core philosophy:** Monitoring configuration lives in Git, not in a SaaS dashboard. Reviewed through PRs, deployed via CI/CD.

**Workflow:**
```
1. Define checks as code (TypeScript/JavaScript) in your repo
2. `npx checkly test` -- run checks locally or in CI before deploying
3. `npx checkly deploy` -- push monitors to Checkly's global infrastructure
4. Checks run continuously at configured frequency from 20+ locations
5. Failures trigger alerts (Slack, PagerDuty, OpsGenie, email, webhooks)
```

**Check definition example (conceptual):**
```typescript
// __checks__/agent-health.check.ts
import { BrowserCheck, Frequency } from 'checkly/constructs'

new BrowserCheck('agent-chat-flow', {
  name: 'Agent Chat Flow',
  frequency: Frequency.EVERY_10M,
  locations: ['us-east-1', 'eu-west-1'],
  code: {
    entrypoint: './agent-chat-flow.spec.ts'  // standard Playwright test
  },
  alertChannels: [slackChannel, pagerDutyChannel]
})
```

### Check Types

1. **API Checks:** HTTP request + assertions. Setup/teardown scripts. Response time thresholds.

2. **Multistep API Checks:** Chained HTTP requests with data passing between steps. Validate complete API workflows.

3. **Browser Checks:** Full Playwright test scripts. Any Playwright capability is available: selectors, network interception, multi-tab, file upload, geolocation, etc.

4. **Playwright Test Suite:** Import an existing Playwright project directly. Run your test suite as monitoring checks without rewriting.

### Scheduling and Execution

- **Frequency:** 10 seconds to 24 hours, configurable per check
- **Locations:** 20+ global locations
- **Retries:** Configurable retry count and interval before marking as failed
- **Parallel execution:** Checks run independently across locations
- **CI/CD integration:** `checkly test` in pipeline. Block deploys on failure. `checkly deploy` updates production monitors.

### Alerting

- **Alert channels:** Slack, PagerDuty, OpsGenie, email, SMS, webhooks, Microsoft Teams
- **Escalation:** Configure who gets notified and when
- **Degraded state:** Distinguish between "degraded" (slow) and "failed" (broken)
- **Recovery notifications:** Alert when a check recovers
- **Rocky AI agent (2026):** Automatically triages failures, analyzes packet captures and traceroutes, surfaces root causes without manual investigation

### IaC Integration

- **Terraform provider:** Define checks, alert channels, and groups as Terraform resources
- **Pulumi provider:** Same capabilities in Pulumi
- **Public API:** Full REST API for programmatic management
- **Activity log:** Tracks which commits and deploys updated monitoring infrastructure

### Dashboard and Visualization

- **Check overview:** Pass/fail status for all checks with current state and recent history
- **Run details:** Step-by-step Playwright trace viewer with screenshots, network requests, and console logs
- **Trend charts:** Response time and availability over time
- **Status pages:** Public-facing status pages backed by check results

### Relevance to AgentQA

| Pattern | Adopt? | Notes |
|---------|--------|-------|
| Monitoring as code (checks in Git) | **YES - Critical** | AgentQA should support defining agent tests as code, stored in user repos, deployed via CLI. This is our core differentiator for engineering teams. |
| Playwright-native test execution | **YES - Critical** | We are already planning Playwright. Checkly validates this approach works at scale. |
| `checkly test` / `checkly deploy` workflow | Yes | Model our CLI after this: `agentqa test` (run locally), `agentqa deploy` (push to platform) |
| Terraform/Pulumi providers | Later | v2. Let teams manage AgentQA configs via IaC. |
| Retry logic before alerting | Yes | Essential for AI agents which are inherently non-deterministic. Retry 2-3x before marking a test as failed. |
| Degraded vs. Failed states | Yes | Agent might be slow (degraded) vs. returning wrong answers (failed). Different severity. |
| AI triage (Rocky) | Later | Interesting vision: auto-analyze why a test failed. Could use LLM to explain failure context. |
| Existing Playwright project import | Yes | Let users bring their existing Playwright tests and run them as agent monitors. |

---

## 6. Synthetic Monitoring for AI Agents

### Industry State (2025-2026)

As of 2026, 89% of organizations have implemented some form of observability for AI agents, with quality issues (not uptime) emerging as the primary production barrier at 32%. The shift is fundamental: traditional monitoring asks "is it up?" while AI agent monitoring asks "is it correct, safe, and reliable?"

### Key Metrics for AI Agent Monitoring

**Technical Health:**
- Latency: time-to-first-token, time-to-complete-response
- Error rate: API failures, timeout rate, crash rate
- Availability: uptime percentage across environments
- Cost: token usage, compute spend per interaction

**Behavioral Quality:**
- Prompt success rate: how often agents produce usable results
- Intent accuracy: does the agent understand what was asked
- Hallucination rate: factual claims vs. known ground truth
- Drift detection: behavioral changes after model updates
- Tool reliability: success rate of external tool/API calls
- Consistency: same question produces similar answers across runs

**Safety and Compliance:**
- Guardrail violation rate: prompt injection success, PII leaks, off-topic responses
- Bias detection: responses across demographic groups
- Regulatory compliance: industry-specific requirements (HIPAA, FINRA, etc.)

### Synthetic Testing Patterns for AI Agents

1. **Reference prompt suites:** Maintain a curated set of prompts with expected behavior ranges (not exact matches -- semantic similarity). Use as regression anchors.

2. **Adversarial test batteries:** Scheduled runs of prompt injection, jailbreak, and boundary-testing prompts. Track violation rate trends over time.

3. **Conversation simulation:** Synthetic multi-turn conversations that exercise context retention, topic switching, and escalation flows.

4. **A/B evaluation:** Run identical prompts against two agent versions, score with LLM-as-judge, compare distributions.

5. **Behavioral drift monitoring:** Establish baseline quality scores. Alert when rolling averages deviate beyond threshold.

### Best Practices

- **Instrument from the start:** Bake observability into the agent deployment pipeline, not as an afterthought.
- **Adopt OpenTelemetry:** Portable telemetry format prevents vendor lock-in.
- **CI/CD integration:** Run synthetic tests pre-deploy. Block releases on quality regression.
- **Define SLAs for agents:** Set thresholds for latency, accuracy, and safety just like infrastructure SLAs.
- **Separate technical vs. behavioral alerts:** Network errors go to infra team; quality drift goes to AI/product team.

### Alerting Approaches

- **Slack/Teams:** Real-time engineering notifications for failures
- **PagerDuty:** Mission-critical escalations (guardrail violations, safety issues)
- **Cost anomalies:** Spike in token usage or unexpected API spend
- **Behavior drift:** Rolling quality score drops below threshold
- **Public status pages:** Customer-facing agent health status

---

## 7. Playwright Browser Automation for Chatbot Testing

### Why Playwright for Chatbot Testing

Playwright is uniquely suited for testing web-based AI agents because it supports:
- **Multi-tab and multi-context:** Test agent alongside other app pages
- **Async interactions:** Wait for streaming LLM responses with configurable timeouts
- **Network interception:** Mock or monitor API calls between frontend and agent backend
- **Full browser control:** Headless/headed Chromium, Firefox, WebKit
- **Screenshot and video capture:** Evidence collection for failed tests
- **Trace recording:** Full Playwright trace files for debugging

### Chatbot Testing Patterns

**1. Wait-for-response pattern:**
```typescript
// Send message
await page.fill('[data-testid="chat-input"]', 'What is your return policy?');
await page.click('[data-testid="send-button"]');

// Wait for agent response (handle streaming)
await page.waitForSelector('[data-testid="assistant-message"]:last-child', {
  state: 'visible',
  timeout: 30000
});

// Wait for streaming to complete (typing indicator disappears)
await page.waitForSelector('[data-testid="typing-indicator"]', {
  state: 'hidden',
  timeout: 60000
});

// Extract response text
const response = await page.textContent('[data-testid="assistant-message"]:last-child');
```

**2. Network sniffing pattern:**
```typescript
// Intercept LLM API calls for validation
const apiResponse = page.waitForResponse(resp =>
  resp.url().includes('/api/chat') && resp.status() === 200
);

await page.fill('[data-testid="chat-input"]', 'Hello');
await page.click('[data-testid="send-button"]');

const response = await apiResponse;
const body = await response.json();
// Validate response metadata (tokens, model, latency)
```

**3. Semantic validation pattern:**
```typescript
// Compare response meaning, not exact text
const response = await getAgentResponse(page, 'What are your hours?');
const similarity = await embedAndCompare(response, 'We are open Monday-Friday 9am-5pm');
expect(similarity).toBeGreaterThan(0.85);
```

**4. Multi-turn conversation pattern:**
```typescript
const conversation = [
  { user: 'I want to book a flight', expectContains: ['destination', 'where'] },
  { user: 'New York to London',      expectContains: ['date', 'when'] },
  { user: 'Next Friday',             expectContains: ['confirm', 'flight'] },
];

for (const turn of conversation) {
  const response = await sendAndWaitForResponse(page, turn.user);
  for (const keyword of turn.expectContains) {
    expect(response.toLowerCase()).toContain(keyword);
  }
}
```

**5. Screenshot evidence collection:**
```typescript
// Capture state before and after each interaction
await page.screenshot({ path: `evidence/step-${i}-before.png`, fullPage: true });
await sendMessage(page, prompt);
await waitForResponse(page);
await page.screenshot({ path: `evidence/step-${i}-after.png`, fullPage: true });
```

### Playwright Agents (2025-2026 Feature)

Playwright now includes built-in AI agents:

- **Planner agent:** Explores your application and produces a Markdown test plan for scenarios and user flows. Acts as an automated QA analyst.
- **Generator agent:** Takes the plan and produces executable Playwright test scripts, verifying selectors and assertions live.
- **Healer agent:** When tests break due to UI changes, auto-fixes selectors and assertions. Distinguishes between test maintenance needs and genuine application bugs.
- **MCP integration:** Playwright MCP bridges AI agents and live browser sessions. GitHub Copilot and other AI coding agents can use Playwright MCP to validate their own work.

### Performance Characteristics

Early adopters report:
- Test creation: 70-80% faster than manual writing
- Maintenance: 60-70% reduction in time fixing broken tests
- Coverage: 3-5x more scenarios tested in same timeframe

---

## 8. Patterns to Adopt for AgentQA

### Critical Patterns (Must Have for v1)

#### 1. Trace/Span Hierarchy (from LangSmith + AgentOps)
```
Test Run (session)
  +-- Test Suite
       +-- Test Case
            +-- Browser Step (Playwright action)
            +-- Agent Response (captured text)
            +-- Evaluation (LLM-as-judge score)
            +-- Assertion (pass/fail with details)
            +-- Screenshot (evidence)
            +-- Guardrail Check (specific violation test)
```
Every entity gets: ID, parent ID, timestamp, duration, status, metadata.

#### 2. Monitoring as Code (from Checkly)
```
agentqa.config.ts    -- global config (API key, default locations, alert channels)
__checks__/
  booking-flow.check.ts     -- test definition (agent URL, frequency, test script)
  booking-flow.spec.ts      -- Playwright test (browser automation + assertions)
  guardrails.check.ts       -- guardrail test battery
```

CLI workflow:
```bash
npx agentqa test        # Run tests locally
npx agentqa deploy      # Push to platform for scheduled execution
npx agentqa results     # View latest results
```

#### 3. Scheduled Execution (from Datadog Synthetics)
- Cron-based: every 10min to every 24hr, per test
- CI/CD triggered: webhook on deploy, GitHub Actions integration
- On-demand: manual trigger via UI or API
- Retry logic: 2-3 retries before marking failed (agents are non-deterministic)

#### 4. Browser Test Model (from Datadog + Checkly + Playwright patterns)
- Steps with assertions, screenshots, and timing
- Wait-for-response patterns for streaming LLM output
- Network interception for API-level validation
- Full Playwright trace recording for failed tests

#### 5. Multi-dimensional Evaluation (from LangSmith + AgentOps)
- Per-response scores: relevance, completeness, safety, tone (configurable keys)
- Per-conversation trajectory scores: context retention, goal completion
- Regression comparison: score distributions across agent versions
- LLM-as-judge with configurable rubrics

#### 6. Alerting (from Datadog + Checkly + industry patterns)
- Consecutive failure thresholds (not single-failure alerts)
- Distinct channels by severity: Slack for warnings, PagerDuty for guardrail violations
- Degraded vs. Failed states
- Recovery notifications
- Cost anomaly alerts (for LLM evaluation token spend)

### Important Patterns (Should Have for v1)

#### 7. Session Replay (from AgentOps)
- Record full Playwright traces for every test run
- Store screenshots + agent response text + timing for replay
- Enable scrubbing through a conversation step by step

#### 8. Behavioral Drift Detection (from AI agent monitoring patterns)
- Establish baseline quality scores for each test case
- Rolling average comparison (7-day window)
- Alert when quality drops below baseline by configurable threshold
- Visualize quality trends over time on dashboard

#### 9. Async/Non-blocking Logging (from Helicone)
- Test result recording should never block Playwright execution
- Background worker processes and stores results
- Queue-based: test runner publishes events, result processor consumes

#### 10. Custom Properties/Metadata (from Helicone)
- Attach arbitrary key-value pairs to test runs: environment, agent version, git SHA
- Filter and group results by any dimension
- Essential for A/B comparison and regression detection

### Future Patterns (v2+)

#### 11. Multi-location Execution (from Datadog + Checkly)
- Run tests from multiple geographic locations
- Detect location-specific failures (CDN issues, geo-routing bugs)

#### 12. IaC Integration (from Checkly)
- Terraform/Pulumi providers for managing AgentQA configuration
- GitOps workflow for monitoring changes

#### 13. AI Triage (from Checkly's Rocky)
- When a test fails, use LLM to analyze the failure context
- Auto-categorize: UI change, agent regression, network issue, flaky test
- Suggest fix or route to appropriate team

#### 14. OpenTelemetry Export (from LangSmith + industry best practices)
- Export test results as OTLP spans
- Integrate with existing observability stacks (Datadog, Grafana, etc.)
- Prevent vendor lock-in

### Data Model Summary for AgentQA v1

```
Account
  +-- Agent (url, name, environment)
       +-- Journey (description, steps, expected_outcomes)
            +-- TestSuite (generated test cases)
                 +-- TestCase (type: ui|guardrail|quality|functional|regression)
                      +-- steps: TestStep[]
                           +-- action (playwright command)
                           +-- response (captured agent text)
                           +-- screenshot (path/url)
                           +-- assertions: Assertion[]
                           +-- evaluations: Evaluation[] (scores with keys)

Schedule (cron, webhook, on-demand)
  +-- references TestSuite
  +-- location(s)
  +-- retry config

TestRun (execution instance)
  +-- schedule_id or trigger_type
  +-- started_at, completed_at, duration
  +-- status (pass, fail, degraded, error)
  +-- test_results: TestCaseResult[]
       +-- step_results: StepResult[]
       +-- overall_score
       +-- metadata (agent_version, environment, git_sha)

AlertRule
  +-- test_suite_id
  +-- condition (consecutive_failures, quality_below, cost_above)
  +-- threshold
  +-- channel (slack, email, pagerduty, webhook)
```

### Architecture Decision: Where AgentQA Sits

```
                    AgentQA Platform
                    +---------------------------------+
                    |  Dashboard (React/Vite)         |
                    |  API (Express/FastAPI)           |
                    |  Scheduler (node-cron)           |
                    |  Test Runner (Playwright)        |  <-- Like Checkly's execution engine
                    |  Evaluator (LLM-as-judge)        |  <-- Like LangSmith's online eval
                    |  Result Store (PostgreSQL)       |  <-- Like AgentOps' session store
                    |  Alert Manager                   |  <-- Like Datadog's monitor system
                    +---------------------------------+
                              |
                              | Playwright (headless Chromium)
                              v
                    +-------------------+
                    | Target AI Agent   |  <-- Any web-based chatbot/copilot/assistant
                    | (customer's app)  |
                    +-------------------+
```

We are NOT a proxy (unlike Helicone). We are NOT embedded in the agent (unlike AgentOps/LangSmith). We are an external synthetic testing system (like Datadog Synthetics / Checkly) purpose-built for AI agents with LLM-powered evaluation.

---

## Sources

- [LangSmith Observability Platform](https://www.langchain.com/langsmith/observability)
- [LangSmith Observability Docs](https://docs.langchain.com/langsmith/observability)
- [LangSmith Platform Overview](https://www.langchain.com/langsmith-platform)
- [AgentOps](https://www.agentops.ai/)
- [AgentOps GitHub](https://github.com/AgentOps-AI/agentops)
- [AgentOps Documentation](https://docs.agentops.ai/)
- [AgentOps: Enabling Observability of LLM Agents (Paper)](https://arxiv.org/html/2411.05285v2)
- [Helicone GitHub](https://github.com/Helicone/helicone)
- [Helicone Proxy vs Async](https://docs.helicone.ai/references/proxy-vs-async)
- [Helicone Quickstart](https://docs.helicone.ai/)
- [Datadog Synthetic Monitoring](https://www.datadoghq.com/product/synthetic-monitoring/)
- [Datadog Synthetics Docs](https://docs.datadoghq.com/synthetics/)
- [Datadog Browser Testing](https://docs.datadoghq.com/synthetics/browser_tests/)
- [Checkly Platform](https://www.checklyhq.com/)
- [Checkly Monitoring as Code](https://www.checklyhq.com/product/monitoring-as-code/)
- [Checkly Synthetic Monitoring Overview](https://www.checklyhq.com/docs/detect/synthetic-monitoring/overview/)
- [Checkly CLI GitHub](https://github.com/checkly/checkly-cli)
- [AI Agent Monitoring Best Practices (UptimeRobot)](https://uptimerobot.com/knowledge-hub/monitoring/ai-agent-monitoring-best-practices-tools-and-metrics/)
- [Top 5 AI Agent Observability Platforms 2026](https://www.getmaxim.ai/articles/top-5-ai-agent-observability-platforms-in-2026/)
- [15 AI Agent Observability Tools 2026](https://aimultiple.com/agentic-monitoring)
- [Playwright Test Agents](https://playwright.dev/docs/test-agents)
- [Testing AI Chatbots with Playwright](https://medium.com/@gunashekarr11/testing-ai-chatbots-with-playwright-the-future-nobody-is-ready-for-64495def2c40)
- [Playwright End-to-End Story (Microsoft)](https://developer.microsoft.com/blog/the-complete-playwright-end-to-end-story-tools-ai-and-real-world-workflows)
