import { useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { api } from '../lib/api';
import type { RunReport, TestResult, TestRun } from '../lib/types';
import { StatusBadge } from '../components/StatusBadge';

export function RunDetailPage() {
  const { runId } = useParams<{ runId: string }>();
  const [run, setRun] = useState<TestRun | null>(null);
  const [results, setResults] = useState<TestResult[]>([]);
  const [report, setReport] = useState<RunReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function load() {
      if (!runId) return;
      try {
        setLoading(true);
        const [nextRun, nextResults, nextReport] = await Promise.all([
          api.getRun(runId),
          api.getRunResults(runId),
          api.getRunReport(runId),
        ]);
        setRun(nextRun);
        setResults(nextResults);
        setReport(nextReport);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Could not load run');
      } finally {
        setLoading(false);
      }
    }

    void load();
  }, [runId]);

  const grouped = useMemo(() => {
    const map = new Map<string, TestResult[]>();
    for (const result of results) {
      const key = result.test_category;
      const current = map.get(key) || [];
      current.push(result);
      map.set(key, current);
    }
    return Array.from(map.entries());
  }, [results]);

  if (loading) return <p className="text-sm text-ink/70">Loading run...</p>;
  if (error) return <p className="text-sm text-red-700">{error}</p>;
  if (!run) return <p className="text-sm text-ink/70">Run not found.</p>;

  return (
    <div className="space-y-5">
      <section className="card p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-semibold text-ink">Run {run.id}</h1>
            <p className="text-sm text-ink/70">Triggered via {run.trigger}</p>
          </div>
          <StatusBadge status={run.status === 'running' ? 'running' : run.status === 'completed' ? 'completed' : run.status === 'failed' ? 'failed' : 'pending'}>
            {run.status}
          </StatusBadge>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-4">
          <div className="metric">
            <p className="text-xs uppercase text-ink/60">Total Tests</p>
            <p className="mt-2 text-xl font-semibold">{run.total_tests}</p>
          </div>
          <div className="metric">
            <p className="text-xs uppercase text-ink/60">Passed</p>
            <p className="mt-2 text-xl font-semibold">{run.passed}</p>
          </div>
          <div className="metric">
            <p className="text-xs uppercase text-ink/60">Failed</p>
            <p className="mt-2 text-xl font-semibold">{run.failed}</p>
          </div>
          <div className="metric">
            <p className="text-xs uppercase text-ink/60">Score</p>
            <p className="mt-2 text-xl font-semibold">{run.score}</p>
          </div>
        </div>
      </section>

      {report && (
        <section className="card overflow-hidden">
          <div className="border-b border-black/10 px-4 py-3">
            <h2 className="text-lg font-semibold text-ink">Structured Report</h2>
          </div>

          <div className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-5">
            {Object.entries(report.summary.category_scores).map(([category, score]) => (
              <div key={category} className="rounded-lg border border-black/10 bg-white p-3">
                <p className="text-xs uppercase text-ink/60">{category}</p>
                <p className="mt-2 text-lg font-semibold">{score}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="space-y-4">
        {grouped.map(([category, categoryResults]) => (
          <div key={category} className="card overflow-hidden">
            <div className="border-b border-black/10 px-4 py-3">
              <h3 className="text-lg font-semibold text-ink">{category}</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="min-w-full text-left text-sm">
                <thead className="bg-white/70 text-xs uppercase text-ink/60">
                  <tr>
                    <th className="px-4 py-3">Test</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Score</th>
                    <th className="px-4 py-3">Message</th>
                  </tr>
                </thead>
                <tbody>
                  {categoryResults.map(result => (
                    <tr key={result.id} className="border-t border-black/10 align-top">
                      <td className="px-4 py-3 font-medium text-ink">{result.test_name}</td>
                      <td className="px-4 py-3">
                        <StatusBadge status={result.status}>{result.status}</StatusBadge>
                      </td>
                      <td className="px-4 py-3">{result.score}</td>
                      <td className="px-4 py-3 text-ink/80">{result.message}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ))}
      </section>
    </div>
  );
}
