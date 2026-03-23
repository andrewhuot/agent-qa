import { Router, Request, Response } from 'express';
import { v4 as uuid } from 'uuid';
import { getDb } from '../db';
import type { TestRun, TriggerRunRequest, ApiResponse, RunProgress, TestResult } from '../types';

// In-memory progress tracking for active runs
export const activeRuns = new Map<string, RunProgress>();

const router = Router();

/** Trigger a new test run */
router.post('/agents/:agentId/runs', (req: Request, res: Response) => {
  const db = getDb();
  const body = req.body as TriggerRunRequest;

  const agent = db.prepare('SELECT * FROM agents WHERE id = ?').get(String(req.params.agentId));
  if (!agent) {
    res.status(404).json({ success: false, error: 'Agent not found' });
    return;
  }

  const id = uuid();
  const now = new Date().toISOString();

  db.prepare(`
    INSERT INTO test_runs (id, agent_id, status, trigger, created_at)
    VALUES (?, ?, 'pending', 'manual', ?)
  `).run(id, String(req.params.agentId), now);

  // Initialize progress tracking
  activeRuns.set(id, {
    run_id: id,
    status: 'pending',
    completed: 0,
    total: 0,
    current_test: null,
    results_so_far: [],
  });

  // Import and execute runner asynchronously (don't await — return immediately)
  import('../engine/runner').then(({ executeTestRun }) => {
    executeTestRun(id, String(req.params.agentId), body).catch((err: Error) => {
      console.error(`Test run ${id} failed:`, err);
      db.prepare("UPDATE test_runs SET status = 'failed', completed_at = ? WHERE id = ?")
        .run(new Date().toISOString(), id);
      const progress = activeRuns.get(id);
      if (progress) progress.status = 'failed';
    });
  });

  const run = db.prepare('SELECT * FROM test_runs WHERE id = ?').get(id) as TestRun;
  const resp: ApiResponse<TestRun> = { success: true, data: run };
  res.status(202).json(resp);
});

/** List runs for an agent */
router.get('/agents/:agentId/runs', (req: Request, res: Response) => {
  const db = getDb();
  const page = parseInt(String(req.query.page)) || 1;
  const limit = Math.min(parseInt(String(req.query.limit)) || 20, 100);
  const offset = (page - 1) * limit;

  const total = (db.prepare('SELECT COUNT(*) as count FROM test_runs WHERE agent_id = ?')
    .get(String(req.params.agentId)) as { count: number }).count;

  const runs = db.prepare(
    'SELECT * FROM test_runs WHERE agent_id = ? ORDER BY created_at DESC LIMIT ? OFFSET ?'
  ).all(String(req.params.agentId), limit, offset) as TestRun[];

  const resp: ApiResponse<TestRun[]> = {
    success: true,
    data: runs,
    pagination: { page, limit, total },
  };
  res.json(resp);
});

/** Get run details */
router.get('/runs/:id', (req: Request, res: Response) => {
  const db = getDb();
  const run = db.prepare('SELECT * FROM test_runs WHERE id = ?').get(String(req.params.id)) as TestRun | undefined;

  if (!run) {
    res.status(404).json({ success: false, error: 'Run not found' });
    return;
  }

  const resp: ApiResponse<TestRun> = { success: true, data: run };
  res.json(resp);
});

/** Get real-time run progress */
router.get('/runs/:id/progress', (req: Request, res: Response) => {
  const progress = activeRuns.get(String(req.params.id));

  if (progress) {
    const resp: ApiResponse<RunProgress> = { success: true, data: progress };
    res.json(resp);
    return;
  }

  // Fall back to DB state
  const db = getDb();
  const run = db.prepare('SELECT * FROM test_runs WHERE id = ?').get(String(req.params.id)) as TestRun | undefined;

  if (!run) {
    res.status(404).json({ success: false, error: 'Run not found' });
    return;
  }

  const results = db.prepare('SELECT * FROM test_results WHERE run_id = ?').all(String(req.params.id)) as TestResult[];

  const resp: ApiResponse<RunProgress> = {
    success: true,
    data: {
      run_id: run.id,
      status: run.status,
      completed: results.length,
      total: run.total_tests,
      current_test: null,
      results_so_far: results,
    },
  };
  res.json(resp);
});

/** Delete/cancel a run */
router.delete('/runs/:id', (req: Request, res: Response) => {
  const db = getDb();
  const run = db.prepare('SELECT * FROM test_runs WHERE id = ?').get(String(req.params.id)) as TestRun | undefined;

  if (!run) {
    res.status(404).json({ success: false, error: 'Run not found' });
    return;
  }

  // Remove from active tracking
  activeRuns.delete(String(req.params.id));

  db.prepare('DELETE FROM test_runs WHERE id = ?').run(String(req.params.id));
  res.json({ success: true });
});

export default router;
