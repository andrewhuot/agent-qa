"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const uuid_1 = require("uuid");
const db_1 = require("../db");
const router = (0, express_1.Router)();
/** List journeys for an agent */
router.get('/agents/:agentId/journeys', (req, res) => {
    const db = (0, db_1.getDb)();
    const agent = db.prepare('SELECT id FROM agents WHERE id = ?').get(req.params.agentId);
    if (!agent) {
        res.status(404).json({ success: false, error: 'Agent not found' });
        return;
    }
    const journeys = db.prepare('SELECT * FROM journeys WHERE agent_id = ? ORDER BY priority DESC, created_at DESC').all(req.params.agentId);
    const resp = { success: true, data: journeys.map(parseJourney) };
    res.json(resp);
});
/** Create a journey */
router.post('/agents/:agentId/journeys', (req, res) => {
    const db = (0, db_1.getDb)();
    const body = req.body;
    const agent = db.prepare('SELECT id FROM agents WHERE id = ?').get(req.params.agentId);
    if (!agent) {
        res.status(404).json({ success: false, error: 'Agent not found' });
        return;
    }
    if (!body.name || !body.description) {
        res.status(400).json({ success: false, error: 'name and description are required' });
        return;
    }
    const id = (0, uuid_1.v4)();
    const now = new Date().toISOString();
    db.prepare(`
    INSERT INTO journeys (id, agent_id, name, description, steps, expected_outcomes, priority, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(id, req.params.agentId, body.name, body.description, JSON.stringify(body.steps || []), JSON.stringify(body.expected_outcomes || []), body.priority || 0, now, now);
    const journey = db.prepare('SELECT * FROM journeys WHERE id = ?').get(id);
    const resp = { success: true, data: parseJourney(journey) };
    res.status(201).json(resp);
});
/** Get journey by ID */
router.get('/journeys/:id', (req, res) => {
    const db = (0, db_1.getDb)();
    const journey = db.prepare('SELECT * FROM journeys WHERE id = ?').get(req.params.id);
    if (!journey) {
        res.status(404).json({ success: false, error: 'Journey not found' });
        return;
    }
    const resp = { success: true, data: parseJourney(journey) };
    res.json(resp);
});
/** Update journey */
router.put('/journeys/:id', (req, res) => {
    const db = (0, db_1.getDb)();
    const existing = db.prepare('SELECT * FROM journeys WHERE id = ?').get(req.params.id);
    if (!existing) {
        res.status(404).json({ success: false, error: 'Journey not found' });
        return;
    }
    const body = req.body;
    const now = new Date().toISOString();
    const parsed = parseJourney(existing);
    db.prepare(`
    UPDATE journeys SET
      name = ?, description = ?, steps = ?, expected_outcomes = ?, priority = ?, updated_at = ?
    WHERE id = ?
  `).run(body.name ?? parsed.name, body.description ?? parsed.description, JSON.stringify(body.steps ?? parsed.steps), JSON.stringify(body.expected_outcomes ?? parsed.expected_outcomes), body.priority ?? parsed.priority, now, req.params.id);
    const updated = db.prepare('SELECT * FROM journeys WHERE id = ?').get(req.params.id);
    const resp = { success: true, data: parseJourney(updated) };
    res.json(resp);
});
/** Delete journey */
router.delete('/journeys/:id', (req, res) => {
    const db = (0, db_1.getDb)();
    const existing = db.prepare('SELECT * FROM journeys WHERE id = ?').get(req.params.id);
    if (!existing) {
        res.status(404).json({ success: false, error: 'Journey not found' });
        return;
    }
    db.prepare('DELETE FROM journeys WHERE id = ?').run(req.params.id);
    res.json({ success: true });
});
function parseJourney(row) {
    return {
        ...row,
        steps: typeof row.steps === 'string' ? JSON.parse(row.steps) : (row.steps || []),
        expected_outcomes: typeof row.expected_outcomes === 'string' ? JSON.parse(row.expected_outcomes) : (row.expected_outcomes || []),
    };
}
exports.default = router;
//# sourceMappingURL=journeys.js.map