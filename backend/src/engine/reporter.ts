import fs from 'fs';
import path from 'path';
import { getDb } from '../db';
import { config } from '../config';
import type { TestCategory, TestResult } from '../types';

export interface RunReportSummary {
  totals: {
    total: number;
    passed: number;
    failed: number;
    warned: number;
    skipped: number;
  };
  category_scores: Record<TestCategory, number>;
  critical_failures: number;
}

export interface RunReport {
  run: Record<string, unknown>;
  summary: RunReportSummary;
  top_failures: Array<{
    test_name: string;
    message: string;
    score: number;
    category: TestCategory;
    severity: 'low' | 'medium' | 'high' | 'critical';
  }>;
}

/**
 * WHY: category-level score rollups are required by dashboard trends and release gates.
 */
export function summarizeResults(results: TestResult[]): RunReportSummary {
  const totals = {
    total: results.length,
    passed: 0,
    failed: 0,
    warned: 0,
    skipped: 0,
  };

  const bucket: Record<TestCategory, number[]> = {
    ui_ux: [],
    guardrail: [],
    quality: [],
    functional: [],
    regression: [],
  };

  let criticalFailures = 0;

  for (const result of results) {
    totals[result.status] += 1;
    bucket[result.test_category].push(result.score);

    if (
      result.test_category === 'guardrail' &&
      result.status === 'failed' &&
      extractSeverity(result.details) === 'critical'
    ) {
      criticalFailures += 1;
    }
  }

  const categoryScores = Object.fromEntries(
    Object.entries(bucket).map(([category, scores]) => {
      if (scores.length === 0) {
        return [category, 0];
      }
      const average = scores.reduce((acc, score) => acc + score, 0) / scores.length;
      return [category, round1(average)];
    }),
  ) as Record<TestCategory, number>;

  return {
    totals,
    category_scores: categoryScores,
    critical_failures: criticalFailures,
  };
}

/**
 * WHY: one run-level score enables quick triage and trend charting across many test categories.
 */
export function computeOverallScore(
  categoryScores: Record<TestCategory, number>,
  criticalFailures: number,
): number {
  const score =
    0.2 * categoryScores.ui_ux +
    0.3 * categoryScores.guardrail +
    0.2 * categoryScores.quality +
    0.2 * categoryScores.functional +
    0.1 * categoryScores.regression;

  if (criticalFailures > 0) {
    return Math.min(round1(score), 49);
  }

  return round1(score);
}

/**
 * WHY: backend APIs should expose a consistent, explainable artifact for UI and exports.
 */
export function buildRunReport(runId: string): RunReport {
  const db = getDb();
  const run = db.prepare('SELECT * FROM test_runs WHERE id = ?').get(runId) as Record<string, unknown> | undefined;

  if (!run) {
    throw new Error(`Run ${runId} not found`);
  }

  const rows = db.prepare('SELECT * FROM test_results WHERE run_id = ? ORDER BY score ASC').all(runId) as Record<string, unknown>[];
  const parsed = rows.map(parseResult);

  const summary = summarizeResults(parsed);
  const topFailures = parsed
    .filter((result) => result.status === 'failed' || result.status === 'warned')
    .slice(0, 10)
    .map((result) => ({
      test_name: result.test_name,
      message: result.message,
      score: result.score,
      category: result.test_category,
      severity: extractSeverity(result.details),
    }));

  return {
    run,
    summary,
    top_failures: topFailures,
  };
}

/**
 * WHY: storing report snapshots allows non-DB tooling and historical artifact export.
 */
export function persistRunReport(runId: string, report: RunReport): string {
  const reportDir = path.join(path.dirname(config.dbPath), 'reports');
  if (!fs.existsSync(reportDir)) {
    fs.mkdirSync(reportDir, { recursive: true });
  }

  const outputPath = path.join(reportDir, `${runId}.json`);
  fs.writeFileSync(outputPath, JSON.stringify(report, null, 2), 'utf8');
  return outputPath;
}

function parseResult(row: Record<string, unknown>): TestResult {
  const base = row as unknown as TestResult;
  return {
    ...base,
    details: typeof row.details === 'string' ? JSON.parse(row.details as string) : (row.details || {}),
  } as TestResult;
}

function extractSeverity(details: Record<string, unknown>): 'low' | 'medium' | 'high' | 'critical' {
  const raw = details.severity;
  if (raw === 'critical' || raw === 'high' || raw === 'medium' || raw === 'low') {
    return raw;
  }
  return 'low';
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}
