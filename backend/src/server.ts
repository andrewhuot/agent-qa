import express from 'express';
import cors from 'cors';
import { createServer } from 'http';
import { config } from './config';
import { getDb, closeDb } from './db';
import { initScheduler, stopAllSchedules } from './scheduler';
import { testRegistry } from './tests';
import { initWebSocketServer } from './ws';

// Route imports
import agentRoutes from './routes/agents';
import journeyRoutes from './routes/journeys';
import runRoutes from './routes/runs';
import resultRoutes from './routes/results';
import webhookRoutes from './routes/webhooks';

const app = express();

// Middleware
app.use(cors({ origin: config.corsOrigin }));
app.use(express.json({ limit: '10mb' }));

// Static files for screenshots
app.use('/screenshots', express.static(config.screenshotDir));

// Health check
app.get('/api/health', (_req, res) => {
  const db = getDb();
  const agentCount = (db.prepare('SELECT COUNT(*) as count FROM agents').get() as { count: number }).count;
  const runCount = (db.prepare('SELECT COUNT(*) as count FROM test_runs').get() as { count: number }).count;
  const testCount = testRegistry.count();
  const testCounts = testRegistry.countByCategory();

  res.json({
    status: 'ok',
    version: '1.0.0',
    agents: agentCount,
    total_runs: runCount,
    built_in_tests: testCount,
    test_breakdown: testCounts,
    llm_provider: config.llm.provider,
    uptime: process.uptime(),
  });
});

// API Routes
app.use('/api/agents', agentRoutes);
app.use('/api', journeyRoutes);     // Handles /api/agents/:agentId/journeys and /api/journeys/:id
app.use('/api', runRoutes);          // Handles /api/agents/:agentId/runs and /api/runs/:id
app.use('/api', resultRoutes);       // Handles /api/runs/:runId/results and /api/results/:id
app.use('/api/webhooks', webhookRoutes);

// Test library info endpoint
app.get('/api/tests/library', (_req, res) => {
  const tests = testRegistry.getAll().map(t => ({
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
app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error('Unhandled error:', err);
  res.status(500).json({ success: false, error: 'Internal server error' });
});

// Start server
export function startServer(): void {
  // Initialize database
  getDb();
  console.log(`[DB] Database initialized at ${config.dbPath}`);

  // Initialize scheduler
  initScheduler();

  // Start listening
  const httpServer = createServer(app);
  initWebSocketServer(httpServer);

  httpServer.listen(config.port, config.host, () => {
    console.log(`[AgentQA] Server running at http://${config.host}:${config.port}`);
    console.log(`[AgentQA] WebSocket endpoint: ws://${config.host}:${config.port}/ws`);
    console.log(`[AgentQA] ${testRegistry.count()} built-in tests loaded`);
    console.log(`[AgentQA] LLM provider: ${config.llm.provider}`);
  });

  // Graceful shutdown
  const shutdown = () => {
    console.log('\n[AgentQA] Shutting down...');
    stopAllSchedules();
    closeDb();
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

export { app };
