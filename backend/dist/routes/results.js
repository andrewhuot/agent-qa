"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const path_1 = __importDefault(require("path"));
const fs_1 = __importDefault(require("fs"));
const db_1 = require("../db");
const config_1 = require("../config");
const reporter_1 = require("../engine/reporter");
const router = (0, express_1.Router)();
/** Get all results for a run */
router.get('/runs/:runId/results', (req, res) => {
    const db = (0, db_1.getDb)();
    const category = req.query.category;
    const status = req.query.status;
    let sql = 'SELECT * FROM test_results WHERE run_id = ?';
    const params = [req.params.runId];
    if (category) {
        sql += ' AND test_category = ?';
        params.push(category);
    }
    if (status) {
        sql += ' AND status = ?';
        params.push(status);
    }
    sql += ' ORDER BY test_category, test_name';
    const results = db.prepare(sql).all(...params);
    const parsed = results.map(parseResult);
    const resp = { success: true, data: parsed };
    res.json(resp);
});
/** Get structured report for a run */
router.get('/runs/:runId/report', (req, res) => {
    try {
        const report = (0, reporter_1.buildRunReport)(String(req.params.runId));
        res.json({ success: true, data: report });
    }
    catch (err) {
        res.status(404).json({
            success: false,
            error: err instanceof Error ? err.message : 'Run report not found',
        });
    }
});
/** Get a single result */
router.get('/results/:id', (req, res) => {
    const db = (0, db_1.getDb)();
    const result = db.prepare('SELECT * FROM test_results WHERE id = ?').get(String(req.params.id));
    if (!result) {
        res.status(404).json({ success: false, error: 'Result not found' });
        return;
    }
    const resp = { success: true, data: parseResult(result) };
    res.json(resp);
});
/** Get screenshot image */
router.get('/results/:id/screenshot', (req, res) => {
    const db = (0, db_1.getDb)();
    const result = db.prepare('SELECT screenshot_path FROM test_results WHERE id = ?')
        .get(String(req.params.id));
    if (!result || !result.screenshot_path) {
        res.status(404).json({ success: false, error: 'Screenshot not found' });
        return;
    }
    const fullPath = path_1.default.isAbsolute(result.screenshot_path)
        ? result.screenshot_path
        : path_1.default.join(config_1.config.screenshotDir, result.screenshot_path);
    if (!fs_1.default.existsSync(fullPath)) {
        res.status(404).json({ success: false, error: 'Screenshot file missing' });
        return;
    }
    res.sendFile(fullPath);
});
/** Get score trends for an agent */
router.get('/agents/:agentId/results/trends', (req, res) => {
    const db = (0, db_1.getDb)();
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
    const resp = {
        success: true,
        data: { trends, latency },
    };
    res.json(resp);
});
function parseResult(row) {
    return {
        ...row,
        details: typeof row.details === 'string' ? JSON.parse(row.details) : (row.details || {}),
    };
}
exports.default = router;
//# sourceMappingURL=results.js.map