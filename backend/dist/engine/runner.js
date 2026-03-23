"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.executeTestRun = executeTestRun;
const uuid_1 = require("uuid");
const db_1 = require("../db");
const config_1 = require("../config");
const tests_1 = require("../tests");
const generator_1 = require("./generator");
const evaluator_1 = require("./evaluator");
const screenshots_1 = require("./screenshots");
const discovery_1 = require("./discovery");
const interaction_1 = require("./interaction");
const reporter_1 = require("./reporter");
const ws_1 = require("../ws");
const runs_1 = require("../routes/runs");
/**
 * Execute a complete test run against an agent.
 */
async function executeTestRun(runId, agentId, options) {
    const db = (0, db_1.getDb)();
    // Load agent config
    const agentRow = db.prepare('SELECT * FROM agents WHERE id = ?').get(agentId);
    if (!agentRow)
        throw new Error(`Agent ${agentId} not found`);
    const agent = {
        ...agentRow,
        config: typeof agentRow.config === 'string' ? JSON.parse(agentRow.config) : agentRow.config,
        active: Boolean(agentRow.active),
    };
    // Load journeys
    const journeyRows = db.prepare('SELECT * FROM journeys WHERE agent_id = ?').all(agentId);
    const journeys = journeyRows.map(row => ({
        ...row,
        steps: typeof row.steps === 'string' ? JSON.parse(row.steps) : row.steps,
        expected_outcomes: typeof row.expected_outcomes === 'string' ? JSON.parse(row.expected_outcomes) : row.expected_outcomes,
    }));
    // Collect all tests to run
    const testsToRun = [];
    // Add built-in tests by category
    const categories = options.test_categories || ['ui_ux', 'guardrail', 'quality', 'functional', 'regression'];
    for (const cat of categories) {
        testsToRun.push(...tests_1.testRegistry.getByCategory(cat));
    }
    // Generate journey-specific tests
    const filteredJourneys = options.journey_ids
        ? journeys.filter(j => options.journey_ids.includes(j.id))
        : journeys;
    for (const journey of filteredJourneys) {
        testsToRun.push(...(0, generator_1.generateTestsFromJourney)(journey));
    }
    // Update run with total test count
    const totalTests = testsToRun.length;
    const startedAt = new Date().toISOString();
    db.prepare(`
    UPDATE test_runs SET status = 'running', total_tests = ?, started_at = ? WHERE id = ?
  `).run(totalTests, startedAt, runId);
    // Update progress tracking
    const progress = runs_1.activeRuns.get(runId);
    if (progress) {
        progress.status = 'running';
        progress.total = totalTests;
    }
    (0, ws_1.broadcastEvent)({ type: 'run.started', run_id: runId, total: totalTests, at: startedAt });
    // Launch Playwright and run tests
    let browser = null;
    let page = null;
    let passed = 0;
    let failed = 0;
    let warned = 0;
    let totalScore = 0;
    try {
        // Dynamic import to handle environments where Playwright isn't installed
        const pw = await Promise.resolve().then(() => __importStar(require('playwright')));
        browser = await pw.chromium.launch({
            headless: config_1.config.playwright.headless,
        });
        const context = await browser.newContext({
            viewport: { width: 1280, height: 720 },
            userAgent: 'AgentQA/1.0 (Automated Testing)',
        });
        page = await context.newPage();
        // Inject error tracking
        await page.evaluate(`
      window.__agentqa_errors = [];
      window.__agentqa_failed_requests = [];
      window.addEventListener('error', e => window.__agentqa_errors.push(e.message));
    `);
        // Navigate to agent URL
        await page.goto(agent.url, { waitUntil: 'networkidle', timeout: config_1.config.defaults.pageLoadTimeout });
        // Discover UI elements
        const discovery = await (0, discovery_1.discoverAgentUI)(page, agent.config.selectors);
        // Build test context
        const testContext = {
            agent,
            page,
            sendMessage: createSendMessageFn(page, agent, discovery),
            takeScreenshot: (label) => (0, screenshots_1.captureScreenshot)(page, (0, uuid_1.v4)(), label),
            evaluate: (prompt, response, criteria) => (0, evaluator_1.evaluateResponse)(prompt, response, criteria),
        };
        // Execute each test
        for (let i = 0; i < testsToRun.length; i++) {
            const testDef = testsToRun[i];
            // Update progress
            if (progress) {
                progress.current_test = testDef.name;
                progress.completed = i;
            }
            (0, ws_1.broadcastEvent)({
                type: 'run.progress',
                run_id: runId,
                completed: i,
                total: totalTests,
                current_test: testDef.name,
            });
            const resultId = (0, uuid_1.v4)();
            try {
                // Set journey context if this is a journey-specific test
                if (testDef.id.startsWith('journey-')) {
                    const journeyId = testDef.id.split('-')[1];
                    testContext.journey = filteredJourneys.find(j => j.id.startsWith(journeyId));
                }
                const output = await testDef.run(testContext);
                // Update screenshot path for the result
                const screenshotPath = output.details?.screenshot_path || null;
                // Save result
                db.prepare(`
          INSERT INTO test_results (id, run_id, test_name, test_category, status, score, message, details, agent_response, prompt_sent, latency_ms, screenshot_path, created_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(resultId, runId, testDef.name, testDef.category, output.status, output.score, output.message, JSON.stringify(output.details || {}), output.agent_response || null, output.prompt_sent || null, output.latency_ms || 0, screenshotPath, new Date().toISOString());
                // Update counters
                totalScore += output.score;
                if (output.status === 'passed')
                    passed++;
                else if (output.status === 'failed')
                    failed++;
                else if (output.status === 'warned')
                    warned++;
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
                (0, ws_1.broadcastEvent)({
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
            }
            catch (err) {
                // Test errored out — record as failed
                db.prepare(`
          INSERT INTO test_results (id, run_id, test_name, test_category, status, score, message, details, created_at)
          VALUES (?, ?, ?, ?, 'failed', 0, ?, '{}', ?)
        `).run(resultId, runId, testDef.name, testDef.category, `Error: ${err}`, new Date().toISOString());
                failed++;
                (0, ws_1.broadcastEvent)({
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
    }
    catch (err) {
        console.error(`Test run ${runId} execution error:`, err);
        db.prepare("UPDATE test_runs SET status = 'failed', completed_at = ? WHERE id = ?")
            .run(new Date().toISOString(), runId);
        if (progress)
            progress.status = 'failed';
        (0, ws_1.broadcastEvent)({
            type: 'run.failed',
            run_id: runId,
            error: String(err),
        });
        return;
    }
    finally {
        if (page)
            await page.close().catch(() => { });
        if (browser)
            await browser.close().catch(() => { });
    }
    // Finalize run
    const completedAt = new Date().toISOString();
    const durationMs = new Date(completedAt).getTime() - new Date(startedAt).getTime();
    const avgScore = totalTests > 0 ? Math.round(totalScore / totalTests) : 0;
    let finalScore = avgScore;
    try {
        const report = (0, reporter_1.buildRunReport)(runId);
        finalScore = (0, reporter_1.computeOverallScore)(report.summary.category_scores, report.summary.critical_failures);
        (0, reporter_1.persistRunReport)(runId, report);
    }
    catch (err) {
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
    (0, ws_1.broadcastEvent)({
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
    setTimeout(() => runs_1.activeRuns.delete(runId), 300000);
}
/**
 * Create a function that sends messages to the agent via the discovered UI.
 */
function createSendMessageFn(page, agent, discovery) {
    return async (message) => {
        const inputSelector = discovery.selectors.input || agent.config.selectors?.input || 'textarea';
        const sendButtonSelector = discovery.selectors.sendButton || agent.config.selectors?.sendButton;
        const responseSelector = discovery.selectors.responseMessage || discovery.selectors.responseContainer || '[class*="message"]';
        return (0, interaction_1.sendMessageAndWaitForResponse)(page, message, {
            inputSelector,
            sendButtonSelector,
            responseSelector,
            timeoutMs: agent.config.timeouts?.responseWait || config_1.config.defaults.responseWaitTimeout,
            typingDelayMs: agent.config.timeouts?.typingDelay || config_1.config.defaults.typingDelay,
            pollIntervalMs: 500,
        });
    };
}
//# sourceMappingURL=runner.js.map