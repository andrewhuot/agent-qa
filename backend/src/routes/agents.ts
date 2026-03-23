import { Router, Request, Response } from 'express';
import { v4 as uuid } from 'uuid';
import { getDb } from '../db';
import { scheduleAgent, unscheduleAgent } from '../scheduler';
import type { Agent, CreateAgentRequest, UpdateAgentRequest, ApiResponse, AgentStats } from '../types';

type DbRow = Record<string, unknown>;

const router = Router();

/** List all agents */
router.get('/', (_req: Request, res: Response) => {
  const db = getDb();
  const rows = db.prepare('SELECT * FROM agents ORDER BY created_at DESC').all() as DbRow[];
  const resp: ApiResponse<Agent[]> = { success: true, data: rows.map(parseAgent) };
  res.json(resp);
});

/** Create a new agent */
router.post('/', (req: Request, res: Response) => {
  const body = req.body as CreateAgentRequest;

  if (!body.name || !body.url) {
    const resp: ApiResponse<never> = { success: false, error: 'name and url are required' };
    res.status(400).json(resp);
    return;
  }

  const db = getDb();
  const id = uuid();
  const now = new Date().toISOString();

  db.prepare(`
    INSERT INTO agents (id, name, url, description, environment, config, schedule, active, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?)
  `).run(
    id,
    body.name,
    body.url,
    body.description || '',
    body.environment || 'production',
    JSON.stringify(body.config || {}),
    body.schedule || null,
    now,
    now,
  );

  const row = db.prepare('SELECT * FROM agents WHERE id = ?').get(id) as DbRow;
  if (body.schedule) {
    scheduleAgent(id, body.schedule);
  }
  const resp: ApiResponse<Agent> = { success: true, data: parseAgent(row) };
  res.status(201).json(resp);
});

/** Get agent by ID */
router.get('/:id', (req: Request, res: Response) => {
  const db = getDb();
  const row = db.prepare('SELECT * FROM agents WHERE id = ?').get(req.params.id) as DbRow | undefined;

  if (!row) {
    res.status(404).json({ success: false, error: 'Agent not found' });
    return;
  }

  const resp: ApiResponse<Agent> = { success: true, data: parseAgent(row) };
  res.json(resp);
});

/** Update agent */
router.put('/:id', (req: Request, res: Response) => {
  const db = getDb();
  const existing = db.prepare('SELECT * FROM agents WHERE id = ?').get(req.params.id) as DbRow | undefined;

  if (!existing) {
    res.status(404).json({ success: false, error: 'Agent not found' });
    return;
  }

  const body = req.body as UpdateAgentRequest;
  const now = new Date().toISOString();
  const previous = parseAgent(existing);

  db.prepare(`
    UPDATE agents SET
      name = ?, url = ?, description = ?, environment = ?,
      config = ?, schedule = ?, active = ?, updated_at = ?
    WHERE id = ?
  `).run(
    body.name ?? previous.name,
    body.url ?? previous.url,
    body.description ?? previous.description,
    body.environment ?? previous.environment,
    JSON.stringify(body.config ?? previous.config),
    body.schedule ?? previous.schedule,
    body.active !== undefined ? (body.active ? 1 : 0) : (previous.active ? 1 : 0),
    now,
    req.params.id,
  );

  const nextSchedule = body.schedule ?? previous.schedule;
  const nextActive = body.active ?? previous.active;
  if (nextSchedule && nextActive) {
    scheduleAgent(String(req.params.id), nextSchedule);
  } else {
    unscheduleAgent(String(req.params.id));
  }

  const updated = db.prepare('SELECT * FROM agents WHERE id = ?').get(req.params.id) as DbRow;
  const resp: ApiResponse<Agent> = { success: true, data: parseAgent(updated) };
  res.json(resp);
});

/** Delete agent */
router.delete('/:id', (req: Request, res: Response) => {
  const db = getDb();
  const existing = db.prepare('SELECT * FROM agents WHERE id = ?').get(req.params.id);

  if (!existing) {
    res.status(404).json({ success: false, error: 'Agent not found' });
    return;
  }

  db.prepare('DELETE FROM agents WHERE id = ?').run(req.params.id);
  unscheduleAgent(String(req.params.id));
  res.json({ success: true });
});

/** Get agent stats */
router.get('/:id/stats', (req: Request, res: Response) => {
  const db = getDb();
  const agent = db.prepare('SELECT * FROM agents WHERE id = ?').get(req.params.id);

  if (!agent) {
    res.status(404).json({ success: false, error: 'Agent not found' });
    return;
  }

  const stats = db.prepare(`
    SELECT
      COUNT(*) as total_runs,
      COALESCE(AVG(score), 0) as avg_score,
      COALESCE(AVG(CASE WHEN status = 'completed' THEN 1.0 ELSE 0.0 END) * 100, 0) as pass_rate,
      COALESCE(AVG(duration_ms), 0) as avg_latency_ms,
      MAX(completed_at) as last_run_at
    FROM test_runs WHERE agent_id = ?
  `).get(req.params.id) as DbRow;

  const trend = db.prepare(`
    SELECT DATE(completed_at) as date, AVG(score) as score
    FROM test_runs
    WHERE agent_id = ? AND completed_at IS NOT NULL
    GROUP BY DATE(completed_at)
    ORDER BY date DESC
    LIMIT 30
  `).all(req.params.id) as Array<{ date: string; score: number }>;

  const categories = db.prepare(`
    SELECT tr.test_category, AVG(tr.score) as avg_score
    FROM test_results tr
    JOIN test_runs r ON tr.run_id = r.id
    WHERE r.agent_id = ?
    GROUP BY tr.test_category
  `).all(req.params.id) as Array<{ test_category: string; avg_score: number }>;

  const categoryScores: Record<string, number> = {};
  for (const c of categories) {
    categoryScores[c.test_category] = Math.round(c.avg_score * 10) / 10;
  }

  const agentStats: AgentStats = {
    total_runs: stats.total_runs as number,
    avg_score: Math.round((stats.avg_score as number) * 10) / 10,
    pass_rate: Math.round((stats.pass_rate as number) * 10) / 10,
    avg_latency_ms: Math.round(stats.avg_latency_ms as number),
    last_run_at: (stats.last_run_at as string) || null,
    score_trend: trend.reverse(),
    category_scores: categoryScores as AgentStats['category_scores'],
  };

  const resp: ApiResponse<AgentStats> = { success: true, data: agentStats };
  res.json(resp);
});

function parseAgent(row: DbRow): Agent {
  return {
    ...row,
    config: typeof row.config === 'string' ? JSON.parse(row.config) : (row.config || {}),
    active: Boolean(row.active),
  } as Agent;
}

export default router;
