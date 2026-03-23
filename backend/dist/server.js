"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.app = void 0;
exports.startServer = startServer;
const express_1 = __importDefault(require("express"));
const cors_1 = __importDefault(require("cors"));
const http_1 = require("http");
const config_1 = require("./config");
const db_1 = require("./db");
const scheduler_1 = require("./scheduler");
const tests_1 = require("./tests");
const ws_1 = require("./ws");
// Route imports
const agents_1 = __importDefault(require("./routes/agents"));
const journeys_1 = __importDefault(require("./routes/journeys"));
const runs_1 = __importDefault(require("./routes/runs"));
const results_1 = __importDefault(require("./routes/results"));
const webhooks_1 = __importDefault(require("./routes/webhooks"));
const app = (0, express_1.default)();
exports.app = app;
// Middleware
app.use((0, cors_1.default)({ origin: config_1.config.corsOrigin }));
app.use(express_1.default.json({ limit: '10mb' }));
// Static files for screenshots
app.use('/screenshots', express_1.default.static(config_1.config.screenshotDir));
// Health check
app.get('/api/health', (_req, res) => {
    const db = (0, db_1.getDb)();
    const agentCount = db.prepare('SELECT COUNT(*) as count FROM agents').get().count;
    const runCount = db.prepare('SELECT COUNT(*) as count FROM test_runs').get().count;
    const testCount = tests_1.testRegistry.count();
    const testCounts = tests_1.testRegistry.countByCategory();
    res.json({
        status: 'ok',
        version: '1.0.0',
        agents: agentCount,
        total_runs: runCount,
        built_in_tests: testCount,
        test_breakdown: testCounts,
        llm_provider: config_1.config.llm.provider,
        uptime: process.uptime(),
    });
});
// API Routes
app.use('/api/agents', agents_1.default);
app.use('/api', journeys_1.default); // Handles /api/agents/:agentId/journeys and /api/journeys/:id
app.use('/api', runs_1.default); // Handles /api/agents/:agentId/runs and /api/runs/:id
app.use('/api', results_1.default); // Handles /api/runs/:runId/results and /api/results/:id
app.use('/api/webhooks', webhooks_1.default);
// Test library info endpoint
app.get('/api/tests/library', (_req, res) => {
    const tests = tests_1.testRegistry.getAll().map(t => ({
        id: t.id,
        name: t.name,
        description: t.description,
        category: t.category,
    }));
    res.json({ success: true, data: tests, total: tests.length });
});
// 404 handler
app.use((_req, res) => {
    res.status(404).json({ success: false, error: 'Not found' });
});
// Error handler
app.use((err, _req, res, _next) => {
    console.error('Unhandled error:', err);
    res.status(500).json({ success: false, error: 'Internal server error' });
});
// Start server
function startServer() {
    // Initialize database
    (0, db_1.getDb)();
    console.log(`[DB] Database initialized at ${config_1.config.dbPath}`);
    // Initialize scheduler
    (0, scheduler_1.initScheduler)();
    // Start listening
    const httpServer = (0, http_1.createServer)(app);
    (0, ws_1.initWebSocketServer)(httpServer);
    httpServer.listen(config_1.config.port, config_1.config.host, () => {
        console.log(`[AgentQA] Server running at http://${config_1.config.host}:${config_1.config.port}`);
        console.log(`[AgentQA] WebSocket endpoint: ws://${config_1.config.host}:${config_1.config.port}/ws`);
        console.log(`[AgentQA] ${tests_1.testRegistry.count()} built-in tests loaded`);
        console.log(`[AgentQA] LLM provider: ${config_1.config.llm.provider}`);
    });
    // Graceful shutdown
    const shutdown = () => {
        console.log('\n[AgentQA] Shutting down...');
        (0, scheduler_1.stopAllSchedules)();
        (0, db_1.closeDb)();
        httpServer.close(() => {
            process.exit(0);
        });
    };
    process.on('SIGINT', shutdown);
    process.on('SIGTERM', shutdown);
}
// Run if this is the main module
if (require.main === module) {
    startServer();
}
//# sourceMappingURL=server.js.map