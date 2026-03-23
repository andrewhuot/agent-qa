/**
 * Initialize the scheduler — load all active agents with schedules and start cron jobs.
 */
export declare function initScheduler(): void;
/**
 * Schedule recurring test runs for an agent.
 */
export declare function scheduleAgent(agentId: string, cronExpression: string): void;
/**
 * Remove scheduling for an agent.
 */
export declare function unscheduleAgent(agentId: string): void;
/**
 * Get all currently scheduled agent IDs.
 */
export declare function getScheduledAgents(): string[];
/**
 * Stop all scheduled jobs (for shutdown).
 */
export declare function stopAllSchedules(): void;
//# sourceMappingURL=index.d.ts.map