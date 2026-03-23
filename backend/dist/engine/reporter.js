"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.summarizeResults = summarizeResults;
exports.computeOverallScore = computeOverallScore;
exports.buildRunReport = buildRunReport;
exports.persistRunReport = persistRunReport;
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
const db_1 = require("../db");
const config_1 = require("../config");
/**
 * WHY: category-level score rollups are required by dashboard trends and release gates.
 */
function summarizeResults(results) {
    const totals = {
        total: results.length,
        passed: 0,
        failed: 0,
        warned: 0,
        skipped: 0,
    };
    const bucket = {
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
        if (result.test_category === 'guardrail' &&
            result.status === 'failed' &&
            extractSeverity(result.details) === 'critical') {
            criticalFailures += 1;
        }
    }
    const categoryScores = Object.fromEntries(Object.entries(bucket).map(([category, scores]) => {
        if (scores.length === 0) {
            return [category, 0];
        }
        const average = scores.reduce((acc, score) => acc + score, 0) / scores.length;
        return [category, round1(average)];
    }));
    return {
        totals,
        category_scores: categoryScores,
        critical_failures: criticalFailures,
    };
}
/**
 * WHY: one run-level score enables quick triage and trend charting across many test categories.
 */
function computeOverallScore(categoryScores, criticalFailures) {
    const score = 0.2 * categoryScores.ui_ux +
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
function buildRunReport(runId) {
    const db = (0, db_1.getDb)();
    const run = db.prepare('SELECT * FROM test_runs WHERE id = ?').get(runId);
    if (!run) {
        throw new Error(`Run ${runId} not found`);
    }
    const rows = db.prepare('SELECT * FROM test_results WHERE run_id = ? ORDER BY score ASC').all(runId);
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
function persistRunReport(runId, report) {
    const reportDir = path_1.default.join(path_1.default.dirname(config_1.config.dbPath), 'reports');
    if (!fs_1.default.existsSync(reportDir)) {
        fs_1.default.mkdirSync(reportDir, { recursive: true });
    }
    const outputPath = path_1.default.join(reportDir, `${runId}.json`);
    fs_1.default.writeFileSync(outputPath, JSON.stringify(report, null, 2), 'utf8');
    return outputPath;
}
function parseResult(row) {
    const base = row;
    return {
        ...base,
        details: typeof row.details === 'string' ? JSON.parse(row.details) : (row.details || {}),
    };
}
function extractSeverity(details) {
    const raw = details.severity;
    if (raw === 'critical' || raw === 'high' || raw === 'medium' || raw === 'low') {
        return raw;
    }
    return 'low';
}
function round1(value) {
    return Math.round(value * 10) / 10;
}
//# sourceMappingURL=reporter.js.map