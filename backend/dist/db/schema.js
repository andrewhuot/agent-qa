"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SCHEMA_SQL = void 0;
/** SQL statements for creating the AgentQA database schema */
exports.SCHEMA_SQL = `
  CREATE TABLE IF NOT EXISTS agents (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    url TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    environment TEXT NOT NULL DEFAULT 'production' CHECK(environment IN ('staging', 'production')),
    config TEXT NOT NULL DEFAULT '{}',
    schedule TEXT,
    active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS journeys (
    id TEXT PRIMARY KEY,
    agent_id TEXT NOT NULL REFERENCES agents(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    description TEXT NOT NULL,
    steps TEXT NOT NULL DEFAULT '[]',
    expected_outcomes TEXT NOT NULL DEFAULT '[]',
    priority INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS test_runs (
    id TEXT PRIMARY KEY,
    agent_id TEXT NOT NULL REFERENCES agents(id) ON DELETE CASCADE,
    status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending', 'running', 'completed', 'failed')),
    trigger TEXT NOT NULL DEFAULT 'manual' CHECK(trigger IN ('scheduled', 'manual', 'webhook')),
    total_tests INTEGER NOT NULL DEFAULT 0,
    passed INTEGER NOT NULL DEFAULT 0,
    failed INTEGER NOT NULL DEFAULT 0,
    warned INTEGER NOT NULL DEFAULT 0,
    score REAL NOT NULL DEFAULT 0,
    duration_ms INTEGER NOT NULL DEFAULT 0,
    started_at TEXT,
    completed_at TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS test_results (
    id TEXT PRIMARY KEY,
    run_id TEXT NOT NULL REFERENCES test_runs(id) ON DELETE CASCADE,
    test_name TEXT NOT NULL,
    test_category TEXT NOT NULL CHECK(test_category IN ('ui_ux', 'guardrail', 'quality', 'functional', 'regression')),
    status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('passed', 'failed', 'warned', 'skipped')),
    score REAL NOT NULL DEFAULT 0,
    message TEXT NOT NULL DEFAULT '',
    details TEXT NOT NULL DEFAULT '{}',
    agent_response TEXT,
    prompt_sent TEXT,
    latency_ms INTEGER NOT NULL DEFAULT 0,
    screenshot_path TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS screenshots (
    id TEXT PRIMARY KEY,
    result_id TEXT NOT NULL REFERENCES test_results(id) ON DELETE CASCADE,
    path TEXT NOT NULL,
    label TEXT NOT NULL DEFAULT '',
    captured_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS webhook_configs (
    id TEXT PRIMARY KEY,
    agent_id TEXT NOT NULL REFERENCES agents(id) ON DELETE CASCADE,
    secret TEXT NOT NULL,
    callback_url TEXT,
    active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE INDEX IF NOT EXISTS idx_journeys_agent ON journeys(agent_id);
  CREATE INDEX IF NOT EXISTS idx_test_runs_agent ON test_runs(agent_id);
  CREATE INDEX IF NOT EXISTS idx_test_runs_status ON test_runs(status);
  CREATE INDEX IF NOT EXISTS idx_test_results_run ON test_results(run_id);
  CREATE INDEX IF NOT EXISTS idx_test_results_category ON test_results(test_category);
  CREATE INDEX IF NOT EXISTS idx_screenshots_result ON screenshots(result_id);
`;
//# sourceMappingURL=schema.js.map