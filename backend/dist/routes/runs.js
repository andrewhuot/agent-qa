"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.activeRuns = void 0;
const express_1 = require("express");
const uuid_1 = require("uuid");
const db_1 = require("../db");
// In-memory progress tracking for active runs
exports.activeRuns = new Map();
const router = (0, express_1.Router)();
/** Trigger a new test run */
router.post('/agents/:agentId/runs', (req, res) => {
    const db = (0, db_1.getDb)();
    const body = req.body;
    const agent = db.prepare('SELECT * FROM agents WHERE id = ?').get(String(req.params.agentId));
    if (!agent) {
        res.status(404).json({ success: false, error: 'Agent not found' });
        return;
    }
    const id = (0, uuid_1.v4)();
    const now = new Date().toISOString();
    db.prepare(`
    INSERT INTO test_runs (id, agent_id, status, trigger, created_at)
    VALUES (?, ?, 'pending', 'manual', ?)
  `).run(id, String(req.params.agentId), now);
    // Initialize progress tracking
    exports.activeRuns.set(id, {
        run_id: id,
        status: 'pending',
        completed: 0,
        total: 0,
        current_test: null,
        results_so_far: [],
    });
    // Import and execute runner asynchronously (don't await — return immediately)
    Promise.resolve().then(() => __importStar(require('../engine/runner'))).then(({ executeTestRun }) => {
        executeTestRun(id, String(req.params.agentId), body).catch((err) => {
            console.error(`Test run ${id} failed:`, err);
            db.prepare("UPDATE test_runs SET status = 'failed', completed_at = ? WHERE id = ?")
                .run(new Date().toISOString(), id);
            const progress = exports.activeRuns.get(id);
            if (progress)
                progress.status = 'failed';
        });
    });
    const run = db.prepare('SELECT * FROM test_runs WHERE id = ?').get(id);
    const resp = { success: true, data: run };
    res.status(202).json(resp);
});
/** List runs for an agent */
router.get('/agents/:agentId/runs', (req, res) => {
    const db = (0, db_1.getDb)();
    const page = parseInt(String(req.query.page)) || 1;
    const limit = Math.min(parseInt(String(req.query.limit)) || 20, 100);
    const offset = (page - 1) * limit;
    const total = db.prepare('SELECT COUNT(*) as count FROM test_runs WHERE agent_id = ?')
        .get(String(req.params.agentId)).count;
    const runs = db.prepare('SELECT * FROM test_runs WHERE agent_id = ? ORDER BY created_at DESC LIMIT ? OFFSET ?').all(String(req.params.agentId), limit, offset);
    const resp = {
        success: true,
        data: runs,
        pagination: { page, limit, total },
    };
    res.json(resp);
});
/** Get run details */
router.get('/runs/:id', (req, res) => {
    const db = (0, db_1.getDb)();
    const run = db.prepare('SELECT * FROM test_runs WHERE id = ?').get(String(req.params.id));
    if (!run) {
        res.status(404).json({ success: false, error: 'Run not found' });
        return;
    }
    const resp = { success: true, data: run };
    res.json(resp);
});
/** Get real-time run progress */
router.get('/runs/:id/progress', (req, res) => {
    const progress = exports.activeRuns.get(String(req.params.id));
    if (progress) {
        const resp = { success: true, data: progress };
        res.json(resp);
        return;
    }
    // Fall back to DB state
    const db = (0, db_1.getDb)();
    const run = db.prepare('SELECT * FROM test_runs WHERE id = ?').get(String(req.params.id));
    if (!run) {
        res.status(404).json({ success: false, error: 'Run not found' });
        return;
    }
    const results = db.prepare('SELECT * FROM test_results WHERE run_id = ?').all(String(req.params.id));
    const resp = {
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
router.delete('/runs/:id', (req, res) => {
    const db = (0, db_1.getDb)();
    const run = db.prepare('SELECT * FROM test_runs WHERE id = ?').get(String(req.params.id));
    if (!run) {
        res.status(404).json({ success: false, error: 'Run not found' });
        return;
    }
    // Remove from active tracking
    exports.activeRuns.delete(String(req.params.id));
    db.prepare('DELETE FROM test_runs WHERE id = ?').run(String(req.params.id));
    res.json({ success: true });
});
exports.default = router;
//# sourceMappingURL=runs.js.map