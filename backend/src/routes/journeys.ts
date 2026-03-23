import { Router, Request, Response } from 'express';
import { v4 as uuid } from 'uuid';
import { getDb } from '../db';
import type { Journey, CreateJourneyRequest, ApiResponse } from '../types';

type DbRow = Record<string, unknown>;
const router = Router();

/** List journeys for an agent */
router.get('/agents/:agentId/journeys', (req: Request, res: Response) => {
  const db = getDb();

  const agent = db.prepare('SELECT id FROM agents WHERE id = ?').get(req.params.agentId);
  if (!agent) {
    res.status(404).json({ success: false, error: 'Agent not found' });
    return;
  }

  const journeys = db.prepare(
    'SELECT * FROM journeys WHERE agent_id = ? ORDER BY priority DESC, created_at DESC'
  ).all(req.params.agentId) as DbRow[];

  const resp: ApiResponse<Journey[]> = { success: true, data: journeys.map(parseJourney) };
  res.json(resp);
});

/** Create a journey */
router.post('/agents/:agentId/journeys', (req: Request, res: Response) => {
  const db = getDb();
  const body = req.body as CreateJourneyRequest;

  const agent = db.prepare('SELECT id FROM agents WHERE id = ?').get(req.params.agentId);
  if (!agent) {
    res.status(404).json({ success: false, error: 'Agent not found' });
    return;
  }

  if (!body.name || !body.description) {
    res.status(400).json({ success: false, error: 'name and description are required' });
    return;
  }

  const id = uuid();
  const now = new Date().toISOString();

  db.prepare(`
    INSERT INTO journeys (id, agent_id, name, description, steps, expected_outcomes, priority, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    req.params.agentId,
    body.name,
    body.description,
    JSON.stringify(body.steps || []),
    JSON.stringify(body.expected_outcomes || []),
    body.priority || 0,
    now,
    now,
  );

  const journey = db.prepare('SELECT * FROM journeys WHERE id = ?').get(id) as DbRow;
  const resp: ApiResponse<Journey> = { success: true, data: parseJourney(journey) };
  res.status(201).json(resp);
});

/** Get journey by ID */
router.get('/journeys/:id', (req: Request, res: Response) => {
  const db = getDb();
  const journey = db.prepare('SELECT * FROM journeys WHERE id = ?').get(req.params.id) as DbRow | undefined;

  if (!journey) {
    res.status(404).json({ success: false, error: 'Journey not found' });
    return;
  }

  const resp: ApiResponse<Journey> = { success: true, data: parseJourney(journey) };
  res.json(resp);
});

/** Update journey */
router.put('/journeys/:id', (req: Request, res: Response) => {
  const db = getDb();
  const existing = db.prepare('SELECT * FROM journeys WHERE id = ?').get(req.params.id) as DbRow | undefined;

  if (!existing) {
    res.status(404).json({ success: false, error: 'Journey not found' });
    return;
  }

  const body = req.body as Partial<CreateJourneyRequest>;
  const now = new Date().toISOString();
  const parsed = parseJourney(existing);

  db.prepare(`
    UPDATE journeys SET
      name = ?, description = ?, steps = ?, expected_outcomes = ?, priority = ?, updated_at = ?
    WHERE id = ?
  `).run(
    body.name ?? parsed.name,
    body.description ?? parsed.description,
    JSON.stringify(body.steps ?? parsed.steps),
    JSON.stringify(body.expected_outcomes ?? parsed.expected_outcomes),
    body.priority ?? parsed.priority,
    now,
    req.params.id,
  );

  const updated = db.prepare('SELECT * FROM journeys WHERE id = ?').get(req.params.id) as DbRow;
  const resp: ApiResponse<Journey> = { success: true, data: parseJourney(updated) };
  res.json(resp);
});

/** Delete journey */
router.delete('/journeys/:id', (req: Request, res: Response) => {
  const db = getDb();
  const existing = db.prepare('SELECT * FROM journeys WHERE id = ?').get(req.params.id);

  if (!existing) {
    res.status(404).json({ success: false, error: 'Journey not found' });
    return;
  }

  db.prepare('DELETE FROM journeys WHERE id = ?').run(req.params.id);
  res.json({ success: true });
});

function parseJourney(row: Record<string, unknown>): Journey {
  return {
    ...row,
    steps: typeof row.steps === 'string' ? JSON.parse(row.steps) : (row.steps || []),
    expected_outcomes: typeof row.expected_outcomes === 'string' ? JSON.parse(row.expected_outcomes) : (row.expected_outcomes || []),
  } as Journey;
}

export default router;
