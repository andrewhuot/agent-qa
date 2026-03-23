"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.initScheduler = initScheduler;
exports.scheduleAgent = scheduleAgent;
exports.unscheduleAgent = unscheduleAgent;
exports.getScheduledAgents = getScheduledAgents;
exports.stopAllSchedules = stopAllSchedules;
const node_cron_1 = __importDefault(require("node-cron"));
const uuid_1 = require("uuid");
const db_1 = require("../db");
const runner_1 = require("../engine/runner");
const scheduledJobs = new Map();
/**
 * Initialize the scheduler — load all active agents with schedules and start cron jobs.
 */
function initScheduler() {
    const db = (0, db_1.getDb)();
    const agents = db.prepare('SELECT * FROM agents WHERE schedule IS NOT NULL AND active = 1').all();
    console.log(`[Scheduler] Initializing ${agents.length} scheduled agents`);
    for (const agent of agents) {
        scheduleAgent(agent.id, agent.schedule);
    }
}
/**
 * Schedule recurring test runs for an agent.
 */
function scheduleAgent(agentId, cronExpression) {
    // Remove existing schedule
    unscheduleAgent(agentId);
    if (!node_cron_1.default.validate(cronExpression)) {
        console.error(`[Scheduler] Invalid cron expression for agent ${agentId}: ${cronExpression}`);
        return;
    }
    const job = node_cron_1.default.schedule(cronExpression, () => {
        console.log(`[Scheduler] Running scheduled tests for agent ${agentId}`);
        const db = (0, db_1.getDb)();
        const runId = (0, uuid_1.v4)();
        const now = new Date().toISOString();
        db.prepare(`
      INSERT INTO test_runs (id, agent_id, status, trigger, created_at)
      VALUES (?, ?, 'pending', 'scheduled', ?)
    `).run(runId, agentId, now);
        (0, runner_1.executeTestRun)(runId, agentId, {}).catch(err => {
            console.error(`[Scheduler] Run ${runId} failed:`, err);
            db.prepare("UPDATE test_runs SET status = 'failed', completed_at = ? WHERE id = ?")
                .run(new Date().toISOString(), runId);
        });
    });
    scheduledJobs.set(agentId, job);
    console.log(`[Scheduler] Scheduled agent ${agentId} with cron: ${cronExpression}`);
}
/**
 * Remove scheduling for an agent.
 */
function unscheduleAgent(agentId) {
    const existing = scheduledJobs.get(agentId);
    if (existing) {
        existing.stop();
        scheduledJobs.delete(agentId);
    }
}
/**
 * Get all currently scheduled agent IDs.
 */
function getScheduledAgents() {
    return Array.from(scheduledJobs.keys());
}
/**
 * Stop all scheduled jobs (for shutdown).
 */
function stopAllSchedules() {
    for (const [id, job] of scheduledJobs) {
        job.stop();
        scheduledJobs.delete(id);
    }
}
//# sourceMappingURL=index.js.map