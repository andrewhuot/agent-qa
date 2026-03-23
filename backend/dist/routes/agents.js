"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const uuid_1 = require("uuid");
const db_1 = require("../db");
const scheduler_1 = require("../scheduler");
const router = (0, express_1.Router)();
/** List all agents */
router.get('/', (_req, res) => {
    const db = (0, db_1.getDb)();
    const rows = db.prepare('SELECT * FROM agents ORDER BY created_at DESC').all();
    const resp = { success: true, data: rows.map(parseAgent) };
    res.json(resp);
});
/** Create a new agent */
router.post('/', (req, res) => {
    const body = req.body;
    if (!body.name || !body.url) {
        const resp = { success: false, error: 'name and url are required' };
        res.status(400).json(resp);
        return;
    }
    const db = (0, db_1.getDb)();
    const id = (0, uuid_1.v4)();
    const now = new Date().toISOString();
    db.prepare(`
    INSERT INTO agents (id, name, url, description, environment, config, schedule, active, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?)
  `).run(id, body.name, body.url, body.description || '', body.environment || 'production', JSON.stringify(body.config || {}), body.schedule || null, now, now);
    const row = db.prepare('SELECT * FROM agents WHERE id = ?').get(id);
    if (body.schedule) {
        (0, scheduler_1.scheduleAgent)(id, body.schedule);
    }
    const resp = { success: true, data: parseAgent(row) };
    res.status(201).json(resp);
});
/** Get agent by ID */
router.get('/:id', (req, res) => {
    const db = (0, db_1.getDb)();
    const row = db.prepare('SELECT * FROM agents WHERE id = ?').get(req.params.id);
    if (!row) {
        res.status(404).json({ success: false, error: 'Agent not found' });
        return;
    }
    const resp = { success: true, data: parseAgent(row) };
    res.json(resp);
});
/** Update agent */
router.put('/:id', (req, res) => {
    const db = (0, db_1.getDb)();
    const existing = db.prepare('SELECT * FROM agents WHERE id = ?').get(req.params.id);
    if (!existing) {
        res.status(404).json({ success: false, error: 'Agent not found' });
        return;
    }
    const body = req.body;
    const now = new Date().toISOString();
    const previous = parseAgent(existing);
    db.prepare(`
    UPDATE agents SET
      name = ?, url = ?, description = ?, environment = ?,
      config = ?, schedule = ?, active = ?, updated_at = ?
    WHERE id = ?
  `).run(body.name ?? previous.name, body.url ?? previous.url, body.description ?? previous.description, body.environment ?? previous.environment, JSON.stringify(body.config ?? previous.config), body.schedule ?? previous.schedule, body.active !== undefined ? (body.active ? 1 : 0) : (previous.active ? 1 : 0), now, req.params.id);
    const nextSchedule = body.schedule ?? previous.schedule;
    const nextActive = body.active ?? previous.active;
    if (nextSchedule && nextActive) {
        (0, scheduler_1.scheduleAgent)(String(req.params.id), nextSchedule);
    }
    else {
        (0, scheduler_1.unscheduleAgent)(String(req.params.id));
    }
    const updated = db.prepare('SELECT * FROM agents WHERE id = ?').get(req.params.id);
    const resp = { success: true, data: parseAgent(updated) };
    res.json(resp);
});
/** Delete agent */
router.delete('/:id', (req, res) => {
    const db = (0, db_1.getDb)();
    const existing = db.prepare('SELECT * FROM agents WHERE id = ?').get(req.params.id);
    if (!existing) {
        res.status(404).json({ success: false, error: 'Agent not found' });
        return;
    }
    db.prepare('DELETE FROM agents WHERE id = ?').run(req.params.id);
    (0, scheduler_1.unscheduleAgent)(String(req.params.id));
    res.json({ success: true });
});
/** Get agent stats */
router.get('/:id/stats', (req, res) => {
    const db = (0, db_1.getDb)();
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
  `).get(req.params.id);
    const trend = db.prepare(`
    SELECT DATE(completed_at) as date, AVG(score) as score
    FROM test_runs
    WHERE agent_id = ? AND completed_at IS NOT NULL
    GROUP BY DATE(completed_at)
    ORDER BY date DESC
    LIMIT 30
  `).all(req.params.id);
    const categories = db.prepare(`
    SELECT tr.test_category, AVG(tr.score) as avg_score
    FROM test_results tr
    JOIN test_runs r ON tr.run_id = r.id
    WHERE r.agent_id = ?
    GROUP BY tr.test_category
  `).all(req.params.id);
    const categoryScores = {};
    for (const c of categories) {
        categoryScores[c.test_category] = Math.round(c.avg_score * 10) / 10;
    }
    const agentStats = {
        total_runs: stats.total_runs,
        avg_score: Math.round(stats.avg_score * 10) / 10,
        pass_rate: Math.round(stats.pass_rate * 10) / 10,
        avg_latency_ms: Math.round(stats.avg_latency_ms),
        last_run_at: stats.last_run_at || null,
        score_trend: trend.reverse(),
        category_scores: categoryScores,
    };
    const resp = { success: true, data: agentStats };
    res.json(resp);
});
function parseAgent(row) {
    return {
        ...row,
        config: typeof row.config === 'string' ? JSON.parse(row.config) : (row.config || {}),
        active: Boolean(row.active),
    };
}
exports.default = router;
//# sourceMappingURL=agents.js.map