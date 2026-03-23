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
export declare function summarizeResults(results: TestResult[]): RunReportSummary;
/**
 * WHY: one run-level score enables quick triage and trend charting across many test categories.
 */
export declare function computeOverallScore(categoryScores: Record<TestCategory, number>, criticalFailures: number): number;
/**
 * WHY: backend APIs should expose a consistent, explainable artifact for UI and exports.
 */
export declare function buildRunReport(runId: string): RunReport;
/**
 * WHY: storing report snapshots allows non-DB tooling and historical artifact export.
 */
export declare function persistRunReport(runId: string, report: RunReport): string;
//# sourceMappingURL=reporter.d.ts.map