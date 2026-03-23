import cron from 'node-cron';
import { v4 as uuid } from 'uuid';
import { getDb } from '../db';
import { executeTestRun } from '../engine/runner';
import type { Agent } from '../types';

const scheduledJobs = new Map<string, cron.ScheduledTask>();

/**
 * Initialize the scheduler — load all active agents with schedules and start cron jobs.
 */
export function initScheduler(): void {
  const db = getDb();
  const agents = db.prepare(
    'SELECT * FROM agents WHERE schedule IS NOT NULL AND active = 1'
  ).all() as Agent[];

  console.log(`[Scheduler] Initializing ${agents.length} scheduled agents`);

  for (const agent of agents) {
    scheduleAgent(agent.id, agent.schedule!);
  }
}

/**
 * Schedule recurring test runs for an agent.
 */
export function scheduleAgent(agentId: string, cronExpression: string): void {
  // Remove existing schedule
  unscheduleAgent(agentId);

  if (!cron.validate(cronExpression)) {
    console.error(`[Scheduler] Invalid cron expression for agent ${agentId}: ${cronExpression}`);
    return;
  }

  const job = cron.schedule(cronExpression, () => {
    console.log(`[Scheduler] Running scheduled tests for agent ${agentId}`);

    const db = getDb();
    const runId = uuid();
    const now = new Date().toISOString();

    db.prepare(`
      INSERT INTO test_runs (id, agent_id, status, trigger, created_at)
      VALUES (?, ?, 'pending', 'scheduled', ?)
    `).run(runId, agentId, now);

    executeTestRun(runId, agentId, {}).catch(err => {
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
export function unscheduleAgent(agentId: string): void {
  const existing = scheduledJobs.get(agentId);
  if (existing) {
    existing.stop();
    scheduledJobs.delete(agentId);
  }
}

/**
 * Get all currently scheduled agent IDs.
 */
export function getScheduledAgents(): string[] {
  return Array.from(scheduledJobs.keys());
}

/**
 * Stop all scheduled jobs (for shutdown).
 */
export function stopAllSchedules(): void {
  for (const [id, job] of scheduledJobs) {
    job.stop();
    scheduledJobs.delete(id);
  }
}
