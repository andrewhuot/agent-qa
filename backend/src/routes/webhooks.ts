import { Router, Request, Response } from 'express';
import { v4 as uuid } from 'uuid';
import crypto from 'crypto';
import { getDb } from '../db';
import type { WebhookTriggerRequest, ApiResponse } from '../types';

const router = Router();

/** Trigger a run via webhook */
router.post('/trigger', (req: Request, res: Response) => {
  const db = getDb();
  const body = req.body as WebhookTriggerRequest;

  if (!body.agent_id || !body.secret) {
    res.status(400).json({ success: false, error: 'agent_id and secret are required' });
    return;
  }

  // Validate webhook secret
  const webhookConfig = db.prepare(
    'SELECT * FROM webhook_configs WHERE agent_id = ? AND active = 1'
  ).get(body.agent_id) as { secret: string } | undefined;

  if (!webhookConfig) {
    res.status(404).json({ success: false, error: 'No webhook configured for this agent' });
    return;
  }

  // Constant-time comparison to prevent timing attacks
  const valid = crypto.timingSafeEqual(
    Buffer.from(body.secret),
    Buffer.from(webhookConfig.secret),
  );

  if (!valid) {
    res.status(403).json({ success: false, error: 'Invalid webhook secret' });
    return;
  }

  // Create the run
  const runId = uuid();
  const now = new Date().toISOString();

  db.prepare(`
    INSERT INTO test_runs (id, agent_id, status, trigger, created_at)
    VALUES (?, ?, 'pending', 'webhook', ?)
  `).run(runId, body.agent_id, now);

  // Execute run async
  import('../engine/runner').then(({ executeTestRun }) => {
    executeTestRun(runId, body.agent_id, {}).catch((err: Error) => {
      console.error(`Webhook run ${runId} failed:`, err);
      db.prepare("UPDATE test_runs SET status = 'failed', completed_at = ? WHERE id = ?")
        .run(new Date().toISOString(), runId);
    });
  });

  const resp: ApiResponse<{ run_id: string }> = { success: true, data: { run_id: runId } };
  res.status(202).json(resp);
});

/** Get webhook config for an agent */
router.get('/config/:agentId', (req: Request, res: Response) => {
  const db = getDb();
  const config = db.prepare(
    'SELECT id, agent_id, callback_url, active, created_at FROM webhook_configs WHERE agent_id = ?'
  ).get(req.params.agentId);

  if (!config) {
    res.status(404).json({ success: false, error: 'No webhook config found' });
    return;
  }

  const resp: ApiResponse<unknown> = { success: true, data: config };
  res.json(resp);
});

/** Create or update webhook config */
router.put('/config/:agentId', (req: Request, res: Response) => {
  const db = getDb();
  const { callback_url } = req.body as { callback_url?: string };

  const agent = db.prepare('SELECT id FROM agents WHERE id = ?').get(req.params.agentId);
  if (!agent) {
    res.status(404).json({ success: false, error: 'Agent not found' });
    return;
  }

  const existing = db.prepare('SELECT id FROM webhook_configs WHERE agent_id = ?').get(req.params.agentId);

  const secret = crypto.randomBytes(32).toString('hex');

  if (existing) {
    db.prepare('UPDATE webhook_configs SET secret = ?, callback_url = ?, active = 1 WHERE agent_id = ?')
      .run(secret, callback_url || null, req.params.agentId);
  } else {
    db.prepare('INSERT INTO webhook_configs (id, agent_id, secret, callback_url) VALUES (?, ?, ?, ?)')
      .run(uuid(), req.params.agentId, secret, callback_url || null);
  }

  const resp: ApiResponse<{ secret: string }> = { success: true, data: { secret } };
  res.json(resp);
});

export default router;
