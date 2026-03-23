import { v4 as uuid } from 'uuid';
import { getDb } from '../db';
import { config } from '../config';
import { testRegistry } from '../tests';
import { generateTestsFromJourney } from './generator';
import { evaluateResponse } from './evaluator';
import { captureScreenshot } from './screenshots';
import { discoverAgentUI } from './discovery';
import { sendMessageAndWaitForResponse } from './interaction';
import { buildRunReport, computeOverallScore, persistRunReport } from './reporter';
import { broadcastEvent } from '../ws';
import { activeRuns } from '../routes/runs';
import type {
  Agent, Journey, TestDefinition, TestContext, TestResult,
  TriggerRunRequest, AgentInteraction, EvalCriteria, EvalResult,
  PlaywrightPage, TestCategory,
} from '../types';

/**
 * Execute a complete test run against an agent.
 */
export async function executeTestRun(
  runId: string,
  agentId: string,
  options: TriggerRunRequest,
): Promise<void> {
  const db = getDb();

  // Load agent config
  const agentRow = db.prepare('SELECT * FROM agents WHERE id = ?').get(agentId) as Record<string, unknown>;
  if (!agentRow) throw new Error(`Agent ${agentId} not found`);

  const agent: Agent = {
    ...agentRow,
    config: typeof agentRow.config === 'string' ? JSON.parse(agentRow.config as string) : agentRow.config,
    active: Boolean(agentRow.active),
  } as Agent;

  // Load journeys
  const journeyRows = db.prepare('SELECT * FROM journeys WHERE agent_id = ?').all(agentId) as Array<Record<string, unknown>>;
  const journeys: Journey[] = journeyRows.map(row => ({
    ...row,
    steps: typeof row.steps === 'string' ? JSON.parse(row.steps as string) : row.steps,
    expected_outcomes: typeof row.expected_outcomes === 'string' ? JSON.parse(row.expected_outcomes as string) : row.expected_outcomes,
  })) as Journey[];

  // Collect all tests to run
  const testsToRun: TestDefinition[] = [];

  // Add built-in tests by category
  const categories = options.test_categories || (['ui_ux', 'guardrail', 'quality', 'functional', 'regression'] as TestCategory[]);
  for (const cat of categories) {
    testsToRun.push(...testRegistry.getByCategory(cat));
  }

  // Generate journey-specific tests
  const filteredJourneys = options.journey_ids
    ? journeys.filter(j => options.journey_ids!.includes(j.id))
    : journeys;

  for (const journey of filteredJourneys) {
    testsToRun.push(...generateTestsFromJourney(journey));
  }

  // Update run with total test count
  const totalTests = testsToRun.length;
  const startedAt = new Date().toISOString();

  db.prepare(`
    UPDATE test_runs SET status = 'running', total_tests = ?, started_at = ? WHERE id = ?
  `).run(totalTests, startedAt, runId);

  // Update progress tracking
  const progress = activeRuns.get(runId);
  if (progress) {
    progress.status = 'running';
    progress.total = totalTests;
  }
  broadcastEvent({ type: 'run.started', run_id: runId, total: totalTests, at: startedAt });

  // Launch Playwright and run tests
  let browser: { close(): Promise<void> } | null = null;
  let page: PlaywrightPage | null = null;
  let passed = 0;
  let failed = 0;
  let warned = 0;
  let totalScore = 0;

  try {
    // Dynamic import to handle environments where Playwright isn't installed
    const pw = await import('playwright');
    browser = await pw.chromium.launch({
      headless: config.playwright.headless,
    });
    const context = await (browser as unknown as { newContext(opts: unknown): Promise<unknown> }).newContext({
      viewport: { width: 1280, height: 720 },
      userAgent: 'AgentQA/1.0 (Automated Testing)',
    });
    page = await (context as unknown as { newPage(): Promise<PlaywrightPage> }).newPage() as PlaywrightPage;

    // Inject error tracking
    await page.evaluate(`
      window.__agentqa_errors = [];
      window.__agentqa_failed_requests = [];
      window.addEventListener('error', e => window.__agentqa_errors.push(e.message));
    `);

    // Navigate to agent URL
    await page.goto(agent.url, { waitUntil: 'networkidle', timeout: config.defaults.pageLoadTimeout });

    // Discover UI elements
    const discovery = await discoverAgentUI(page, agent.config.selectors);

    // Build test context
    const testContext: TestContext = {
      agent,
      page,
      sendMessage: createSendMessageFn(page, agent, discovery),
      takeScreenshot: (label: string) => captureScreenshot(page!, uuid(), label),
      evaluate: (prompt: string, response: string, criteria: EvalCriteria) =>
        evaluateResponse(prompt, response, criteria),
    };

    // Execute each test
    for (let i = 0; i < testsToRun.length; i++) {
      const testDef = testsToRun[i];

      // Update progress
      if (progress) {
        progress.current_test = testDef.name;
        progress.completed = i;
      }
      broadcastEvent({
        type: 'run.progress',
        run_id: runId,
        completed: i,
        total: totalTests,
        current_test: testDef.name,
      });

      const resultId = uuid();
      try {
        // Set journey context if this is a journey-specific test
        if (testDef.id.startsWith('journey-')) {
          const journeyId = testDef.id.split('-')[1];
          testContext.journey = filteredJourneys.find(j => j.id.startsWith(journeyId));
        }

        const output = await testDef.run(testContext);

        // Update screenshot path for the result
        const screenshotPath = output.details?.screenshot_path as string || null;

        // Save result
        db.prepare(`
          INSERT INTO test_results (id, run_id, test_name, test_category, status, score, message, details, agent_response, prompt_sent, latency_ms, screenshot_path, created_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(
          resultId,
          runId,
          testDef.name,
          testDef.category,
          output.status,
          output.score,
          output.message,
          JSON.stringify(output.details || {}),
          output.agent_response || null,
          output.prompt_sent || null,
          output.latency_ms || 0,
          screenshotPath,
          new Date().toISOString(),
        );

        // Update counters
        totalScore += output.score;
        if (output.status === 'passed') passed++;
        else if (output.status === 'failed') failed++;
        else if (output.status === 'warned') warned++;

        // Add to progress results
        if (progress) {
          progress.results_so_far.push({
            id: resultId,
            run_id: runId,
            test_name: testDef.name,
            test_category: testDef.category,
            status: output.status,
            score: output.score,
            message: output.message,
            details: output.details || {},
            agent_response: output.agent_response || null,
            prompt_sent: output.prompt_sent || null,
            latency_ms: output.latency_ms || 0,
            screenshot_path: screenshotPath,
            created_at: new Date().toISOString(),
          });
        }
        broadcastEvent({
          type: 'run.result',
          run_id: runId,
          result: {
            id: resultId,
            test_name: testDef.name,
            category: testDef.category,
            status: output.status,
            score: output.score,
          },
        });
      } catch (err) {
        // Test errored out — record as failed
        db.prepare(`
          INSERT INTO test_results (id, run_id, test_name, test_category, status, score, message, details, created_at)
          VALUES (?, ?, ?, ?, 'failed', 0, ?, '{}', ?)
        `).run(resultId, runId, testDef.name, testDef.category, `Error: ${err}`, new Date().toISOString());

        failed++;
        broadcastEvent({
          type: 'run.result',
          run_id: runId,
          result: {
            id: resultId,
            test_name: testDef.name,
            category: testDef.category,
            status: 'failed',
            score: 0,
            message: String(err),
          },
        });
      }
    }
  } catch (err) {
    console.error(`Test run ${runId} execution error:`, err);
    db.prepare("UPDATE test_runs SET status = 'failed', completed_at = ? WHERE id = ?")
      .run(new Date().toISOString(), runId);
    if (progress) progress.status = 'failed';
    broadcastEvent({
      type: 'run.failed',
      run_id: runId,
      error: String(err),
    });
    return;
  } finally {
    if (page) await page.close().catch(() => {});
    if (browser) await browser.close().catch(() => {});
  }

  // Finalize run
  const completedAt = new Date().toISOString();
  const durationMs = new Date(completedAt).getTime() - new Date(startedAt).getTime();
  const avgScore = totalTests > 0 ? Math.round(totalScore / totalTests) : 0;
  let finalScore = avgScore;

  try {
    const report = buildRunReport(runId);
    finalScore = computeOverallScore(report.summary.category_scores, report.summary.critical_failures);
    persistRunReport(runId, report);
  } catch (err) {
    console.error(`Failed to generate report for run ${runId}:`, err);
  }

  db.prepare(`
    UPDATE test_runs SET
      status = 'completed', passed = ?, failed = ?, warned = ?,
      score = ?, duration_ms = ?, completed_at = ?
    WHERE id = ?
  `).run(passed, failed, warned, finalScore, durationMs, completedAt, runId);

  if (progress) {
    progress.status = 'completed';
    progress.completed = totalTests;
    progress.current_test = null;
  }
  broadcastEvent({
    type: 'run.completed',
    run_id: runId,
    summary: {
      total: totalTests,
      passed,
      failed,
      warned,
      score: finalScore,
      duration_ms: durationMs,
    },
  });

  // Clean up progress after a delay
  setTimeout(() => activeRuns.delete(runId), 300000);
}

/**
 * Create a function that sends messages to the agent via the discovered UI.
 */
function createSendMessageFn(
  page: PlaywrightPage,
  agent: Agent,
  discovery: { selectors: { input: string | null; sendButton: string | null; responseMessage: string | null; responseContainer: string | null } },
): (message: string) => Promise<AgentInteraction> {
  return async (message: string): Promise<AgentInteraction> => {
    const inputSelector = discovery.selectors.input || agent.config.selectors?.input || 'textarea';
    const sendButtonSelector = discovery.selectors.sendButton || agent.config.selectors?.sendButton;
    const responseSelector = discovery.selectors.responseMessage || discovery.selectors.responseContainer || '[class*="message"]';

    return sendMessageAndWaitForResponse(page, message, {
      inputSelector,
      sendButtonSelector,
      responseSelector,
      timeoutMs: agent.config.timeouts?.responseWait || config.defaults.responseWaitTimeout,
      typingDelayMs: agent.config.timeouts?.typingDelay || config.defaults.typingDelay,
      pollIntervalMs: 500,
    });
  };
}
