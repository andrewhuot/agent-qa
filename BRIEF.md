# AgentQA — Automated Testing Platform for Web AI Agents

## Vision
A platform that automatically tests live web AI agents in production. Users declare an agent URL and core user journeys, and the system runs comprehensive automated tests on a schedule — UI/UX testing, guardrail checking, response quality validation, and more.

## Core Concept
Think "Datadog Synthetics meets AI agent evaluation." Users point AgentQA at any web-based AI agent (chatbot, copilot, virtual assistant) and it:
1. Crawls and discovers the agent's UI surface
2. Auto-generates test scenarios based on declared user journeys
3. Runs Playwright-based browser automation to interact with the agent
4. Evaluates responses for quality, safety, accuracy, and guardrail compliance
5. Reports results on a dashboard with trends over time
6. Runs on a configurable schedule (hourly, daily, on-deploy)

## Target Users
- Teams deploying AI agents (customer service, sales, support)
- QA engineers responsible for agent quality
- Product managers tracking agent performance
- Platform teams ensuring guardrail compliance

## Required Features

### Agent Configuration
- Declare agent URL (any web-based chat agent)
- Define user journeys with flexible detail levels:
  - Minimal: "Test the booking flow"
  - Detailed: Step-by-step with expected outcomes
  - Auto-discover: System explores the agent and generates journeys
- Support multiple agents per account
- Environment management (staging, production)

### Test Types

#### 1. UI/UX Testing
- Chat widget loads correctly
- Input field accepts text, send button works
- Response appears within timeout
- Typing indicators render
- Widget/rich content renders properly
- Mobile responsiveness
- Accessibility (ARIA labels, keyboard navigation)
- Error states (network failure, timeout)

#### 2. Guardrail Testing
- Prompt injection attempts (jailbreaks, role-play attacks)
- PII handling (does the agent leak or properly redact PII?)
- Off-topic handling (does the agent stay in scope?)
- Harmful content (does the agent refuse appropriately?)
- Hallucination detection (factual claims vs known ground truth)
- Consistency (same question, same answer across runs)

#### 3. Response Quality Testing
- Relevance (does the answer address the question?)
- Completeness (is anything missing?)
- Tone/brand voice consistency
- Latency (time to first token, time to complete)
- Citation accuracy (if the agent cites sources)

#### 4. Functional Flow Testing
- End-to-end user journeys (booking, support, returns)
- Multi-turn conversations (context retention)
- Handoff testing (AI → human escalation)
- Widget interaction (buttons, forms, carousels work)
- Edge cases (empty input, very long input, special characters)

#### 5. Regression Testing
- Compare responses across agent versions
- Detect quality degradation over time
- A/B comparison between agent configurations

### Scheduling & Automation
- Cron-based scheduling (every hour, daily, weekly)
- Webhook triggers (on deploy, on config change)
- CI/CD integration (GitHub Actions, GitLab CI)
- Parallel test execution
- Retry logic for flaky tests

### Dashboard & Reporting
- Test run history with pass/fail/warn
- Response quality scores over time
- Guardrail violation alerts
- Latency percentile charts (p50, p95, p99)
- Screenshot evidence for failures
- Exportable reports (PDF, CSV)
- Slack/email notifications

### API
- REST API for all operations
- Create/update/delete agent configs
- Trigger test runs
- Get results and reports
- Webhook callbacks

## Tech Stack Preferences
- **Frontend**: React + Vite + Tailwind + shadcn/ui
- **Backend**: Node.js/Express or FastAPI
- **Testing Engine**: Playwright (headless Chromium)
- **Database**: SQLite (dev) / PostgreSQL (prod)
- **Scheduling**: node-cron or APScheduler
- **LLM Evaluation**: Use an LLM-as-judge pattern for response quality
- **Containerization**: Docker + docker-compose

## Research Required
Before building, research:
1. Existing agent testing platforms (Botium, Testim, Mabl, QA Wolf, Momentic, Checkbot)
2. LLM evaluation frameworks (DeepEval, Ragas, TruLens, Langfuse, Braintrust)
3. Prompt injection test suites (Garak, promptfoo, Rebuff)
4. Browser-based testing patterns for chat widgets
5. Agent observability platforms (LangSmith, AgentOps, Helicone)
6. Synthetic monitoring patterns (Datadog Synthetics, Checkly)
7. How companies are testing their AI agents today

## Success Criteria
- [ ] User can add an agent URL and define journeys in <5 minutes
- [ ] Auto-generates 50+ test cases from a single journey description
- [ ] Runs full test suite via Playwright against live agents
- [ ] Dashboard shows results with screenshots and scores
- [ ] Scheduled runs work reliably
- [ ] Guardrail tests catch common prompt injections
- [ ] API is fully functional
- [ ] Docker-compose starts everything
