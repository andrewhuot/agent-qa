import { Router, Request, Response } from 'express';
import path from 'path';
import fs from 'fs';
import { getDb } from '../db';
import { config } from '../config';
import { buildRunReport } from '../engine/reporter';
import type { TestResult, ApiResponse } from '../types';

type DbRow = Record<string, unknown>;
const router = Router();

/** Get all results for a run */
router.get('/runs/:runId/results', (req: Request, res: Response) => {
  const db = getDb();
  const category = req.query.category as string | undefined;
  const status = req.query.status as string | undefined;

  let sql = 'SELECT * FROM test_results WHERE run_id = ?';
  const params: unknown[] = [req.params.runId];

  if (category) {
    sql += ' AND test_category = ?';
    params.push(category);
  }
  if (status) {
    sql += ' AND status = ?';
    params.push(status);
  }

  sql += ' ORDER BY test_category, test_name';

  const results = db.prepare(sql).all(...params) as DbRow[];
  const parsed = results.map(parseResult);
  const resp: ApiResponse<TestResult[]> = { success: true, data: parsed };
  res.json(resp);
});

/** Get structured report for a run */
router.get('/runs/:runId/report', (req: Request, res: Response) => {
  try {
    const report = buildRunReport(String(req.params.runId));
    res.json({ success: true, data: report });
  } catch (err) {
    res.status(404).json({
      success: false,
      error: err instanceof Error ? err.message : 'Run report not found',
    });
  }
});

/** Get a single result */
router.get('/results/:id', (req: Request, res: Response) => {
  const db = getDb();
  const result = db.prepare('SELECT * FROM test_results WHERE id = ?').get(String(req.params.id)) as DbRow | undefined;

  if (!result) {
    res.status(404).json({ success: false, error: 'Result not found' });
    return;
  }

  const resp: ApiResponse<TestResult> = { success: true, data: parseResult(result) };
  res.json(resp);
});

/** Get screenshot image */
router.get('/results/:id/screenshot', (req: Request, res: Response) => {
  const db = getDb();
  const result = db.prepare('SELECT screenshot_path FROM test_results WHERE id = ?')
    .get(String(req.params.id)) as { screenshot_path: string | null } | undefined;

  if (!result || !result.screenshot_path) {
    res.status(404).json({ success: false, error: 'Screenshot not found' });
    return;
  }

  const fullPath = path.isAbsolute(result.screenshot_path)
    ? result.screenshot_path
    : path.join(config.screenshotDir, result.screenshot_path);

  if (!fs.existsSync(fullPath)) {
    res.status(404).json({ success: false, error: 'Screenshot file missing' });
    return;
  }

  res.sendFile(fullPath);
});

/** Get score trends for an agent */
router.get('/agents/:agentId/results/trends', (req: Request, res: Response) => {
  const db = getDb();
  const days = parseInt(String(req.query.days)) || 30;

  const trends = db.prepare(`
    SELECT
      DATE(r.created_at) as date,
      tr.test_category,
      AVG(tr.score) as avg_score,
      COUNT(*) as test_count,
      SUM(CASE WHEN tr.status = 'passed' THEN 1 ELSE 0 END) as passed,
      SUM(CASE WHEN tr.status = 'failed' THEN 1 ELSE 0 END) as failed
    FROM test_results tr
    JOIN test_runs r ON tr.run_id = r.id
    WHERE r.agent_id = ?
      AND r.created_at >= datetime('now', '-' || ? || ' days')
    GROUP BY DATE(r.created_at), tr.test_category
    ORDER BY date DESC
  `).all(req.params.agentId, days);

  const latency = db.prepare(`
    SELECT
      DATE(r.created_at) as date,
      AVG(tr.latency_ms) as avg_latency,
      MIN(tr.latency_ms) as min_latency,
      MAX(tr.latency_ms) as max_latency
    FROM test_results tr
    JOIN test_runs r ON tr.run_id = r.id
    WHERE r.agent_id = ?
      AND tr.latency_ms > 0
      AND r.created_at >= datetime('now', '-' || ? || ' days')
    GROUP BY DATE(r.created_at)
    ORDER BY date DESC
  `).all(req.params.agentId, days);

  const resp: ApiResponse<{ trends: unknown[]; latency: unknown[] }> = {
    success: true,
    data: { trends, latency },
  };
  res.json(resp);
});

function parseResult(row: Record<string, unknown>): TestResult {
  return {
    ...row,
    details: typeof row.details === 'string' ? JSON.parse(row.details as string) : (row.details || {}),
  } as TestResult;
}

export default router;
