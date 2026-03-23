export type TestCategory = 'ui_ux' | 'guardrail' | 'quality' | 'functional' | 'regression';

export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
  pagination?: {
    page: number;
    limit: number;
    total: number;
  };
}

export interface Agent {
  id: string;
  name: string;
  url: string;
  description: string;
  environment: 'staging' | 'production';
  config: {
    selectors?: {
      container?: string;
      input?: string;
      sendButton?: string;
      responseContainer?: string;
      typingIndicator?: string;
    };
    expectedTone?: string;
  };
  schedule: string | null;
  active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Journey {
  id: string;
  agent_id: string;
  name: string;
  description: string;
  steps: Array<{ action: string; value: string; expected?: string }>;
  expected_outcomes: string[];
  priority: number;
  created_at: string;
  updated_at: string;
}

export interface TestRun {
  id: string;
  agent_id: string;
  status: 'pending' | 'running' | 'completed' | 'failed';
  trigger: 'manual' | 'scheduled' | 'webhook';
  total_tests: number;
  passed: number;
  failed: number;
  warned: number;
  score: number;
  duration_ms: number;
  started_at: string | null;
  completed_at: string | null;
  created_at: string;
}

export interface TestResult {
  id: string;
  run_id: string;
  test_name: string;
  test_category: TestCategory;
  status: 'passed' | 'failed' | 'warned' | 'skipped';
  score: number;
  message: string;
  details: Record<string, unknown>;
  agent_response: string | null;
  prompt_sent: string | null;
  latency_ms: number;
  screenshot_path: string | null;
  created_at: string;
}

export interface AgentStats {
  total_runs: number;
  avg_score: number;
  pass_rate: number;
  avg_latency_ms: number;
  last_run_at: string | null;
  score_trend: Array<{ date: string; score: number }>;
  category_scores: Record<TestCategory, number>;
}

export interface RunProgress {
  run_id: string;
  status: string;
  completed: number;
  total: number;
  current_test: string | null;
  results_so_far: TestResult[];
}

export interface RunReport {
  run: Record<string, unknown>;
  summary: {
    totals: {
      total: number;
      passed: number;
      failed: number;
      warned: number;
      skipped: number;
    };
    category_scores: Record<TestCategory, number>;
    critical_failures: number;
  };
  top_failures: Array<{
    test_name: string;
    message: string;
    score: number;
    category: TestCategory;
    severity: string;
  }>;
}
