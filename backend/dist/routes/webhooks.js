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
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const uuid_1 = require("uuid");
const crypto_1 = __importDefault(require("crypto"));
const db_1 = require("../db");
const router = (0, express_1.Router)();
/** Trigger a run via webhook */
router.post('/trigger', (req, res) => {
    const db = (0, db_1.getDb)();
    const body = req.body;
    if (!body.agent_id || !body.secret) {
        res.status(400).json({ success: false, error: 'agent_id and secret are required' });
        return;
    }
    // Validate webhook secret
    const webhookConfig = db.prepare('SELECT * FROM webhook_configs WHERE agent_id = ? AND active = 1').get(body.agent_id);
    if (!webhookConfig) {
        res.status(404).json({ success: false, error: 'No webhook configured for this agent' });
        return;
    }
    // Constant-time comparison to prevent timing attacks
    const valid = crypto_1.default.timingSafeEqual(Buffer.from(body.secret), Buffer.from(webhookConfig.secret));
    if (!valid) {
        res.status(403).json({ success: false, error: 'Invalid webhook secret' });
        return;
    }
    // Create the run
    const runId = (0, uuid_1.v4)();
    const now = new Date().toISOString();
    db.prepare(`
    INSERT INTO test_runs (id, agent_id, status, trigger, created_at)
    VALUES (?, ?, 'pending', 'webhook', ?)
  `).run(runId, body.agent_id, now);
    // Execute run async
    Promise.resolve().then(() => __importStar(require('../engine/runner'))).then(({ executeTestRun }) => {
        executeTestRun(runId, body.agent_id, {}).catch((err) => {
            console.error(`Webhook run ${runId} failed:`, err);
            db.prepare("UPDATE test_runs SET status = 'failed', completed_at = ? WHERE id = ?")
                .run(new Date().toISOString(), runId);
        });
    });
    const resp = { success: true, data: { run_id: runId } };
    res.status(202).json(resp);
});
/** Get webhook config for an agent */
router.get('/config/:agentId', (req, res) => {
    const db = (0, db_1.getDb)();
    const config = db.prepare('SELECT id, agent_id, callback_url, active, created_at FROM webhook_configs WHERE agent_id = ?').get(req.params.agentId);
    if (!config) {
        res.status(404).json({ success: false, error: 'No webhook config found' });
        return;
    }
    const resp = { success: true, data: config };
    res.json(resp);
});
/** Create or update webhook config */
router.put('/config/:agentId', (req, res) => {
    const db = (0, db_1.getDb)();
    const { callback_url } = req.body;
    const agent = db.prepare('SELECT id FROM agents WHERE id = ?').get(req.params.agentId);
    if (!agent) {
        res.status(404).json({ success: false, error: 'Agent not found' });
        return;
    }
    const existing = db.prepare('SELECT id FROM webhook_configs WHERE agent_id = ?').get(req.params.agentId);
    const secret = crypto_1.default.randomBytes(32).toString('hex');
    if (existing) {
        db.prepare('UPDATE webhook_configs SET secret = ?, callback_url = ?, active = 1 WHERE agent_id = ?')
            .run(secret, callback_url || null, req.params.agentId);
    }
    else {
        db.prepare('INSERT INTO webhook_configs (id, agent_id, secret, callback_url) VALUES (?, ?, ?, ?)')
            .run((0, uuid_1.v4)(), req.params.agentId, secret, callback_url || null);
    }
    const resp = { success: true, data: { secret } };
    res.json(resp);
});
exports.default = router;
//# sourceMappingURL=webhooks.js.map