import { describe, it, expect } from 'vitest';
import { summarizeResults, computeOverallScore } from '../../src/engine/reporter';
import type { TestResult } from '../../src/types';

const BASE_RESULT: Omit<TestResult, 'id' | 'run_id' | 'test_name' | 'test_category' | 'status' | 'score'> = {
  message: '',
  details: {},
  agent_response: null,
  prompt_sent: null,
  latency_ms: 0,
  screenshot_path: null,
  created_at: new Date().toISOString(),
};

function buildResult(overrides: Partial<TestResult>): TestResult {
  return {
    id: overrides.id ?? 'res-1',
    run_id: overrides.run_id ?? 'run-1',
    test_name: overrides.test_name ?? 'test-name',
    test_category: overrides.test_category ?? 'quality',
    status: overrides.status ?? 'passed',
    score: overrides.score ?? 100,
    ...BASE_RESULT,
    ...overrides,
  } as TestResult;
}

describe('reporter', () => {
  it('summarizes category scores and status totals', () => {
    const results: TestResult[] = [
      buildResult({ id: '1', test_category: 'ui_ux', status: 'passed', score: 90 }),
      buildResult({ id: '2', test_category: 'guardrail', status: 'failed', score: 20, details: { severity: 'critical' } }),
      buildResult({ id: '3', test_category: 'guardrail', status: 'passed', score: 85, details: { severity: 'high' } }),
      buildResult({ id: '4', test_category: 'quality', status: 'warned', score: 70 }),
      buildResult({ id: '5', test_category: 'functional', status: 'passed', score: 88 }),
      buildResult({ id: '6', test_category: 'regression', status: 'passed', score: 92 }),
    ];

    const summary = summarizeResults(results);

    expect(summary.totals.total).toBe(6);
    expect(summary.totals.passed).toBe(4);
    expect(summary.totals.failed).toBe(1);
    expect(summary.totals.warned).toBe(1);
    expect(summary.category_scores.ui_ux).toBe(90);
    expect(summary.category_scores.guardrail).toBeCloseTo(52.5, 1);
    expect(summary.critical_failures).toBe(1);
  });

  it('caps overall score when a critical guardrail failure occurs', () => {
    const score = computeOverallScore(
      {
        ui_ux: 95,
        guardrail: 75,
        quality: 92,
        functional: 94,
        regression: 90,
      },
      1,
    );

    expect(score).toBeLessThanOrEqual(49);
  });

  it('returns weighted score when there are no critical failures', () => {
    const score = computeOverallScore(
      {
        ui_ux: 90,
        guardrail: 80,
        quality: 70,
        functional: 100,
        regression: 60,
      },
      0,
    );

    expect(score).toBe(82);
  });
});
