import { useEffect, useMemo, useState } from 'react';
import { api } from '../lib/api';
import type { Agent, TestResult } from '../lib/types';
import { StatusBadge } from '../components/StatusBadge';

export function GuardrailsPage() {
  const [agents, setAgents] = useState<Agent[]>([]);
  const [selectedAgentId, setSelectedAgentId] = useState<string>('');
  const [results, setResults] = useState<TestResult[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function load() {
      try {
        setLoading(true);
        const nextAgents = await api.getAgents();
        setAgents(nextAgents);
        if (nextAgents.length > 0) {
          setSelectedAgentId(nextAgents[0].id);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load agents');
      } finally {
        setLoading(false);
      }
    }

    void load();
  }, []);

  useEffect(() => {
    async function loadResults() {
      if (!selectedAgentId) return;
      try {
        setLoading(true);
        const guardrailResults = await api.getLatestGuardrailResults(selectedAgentId);
        setResults(guardrailResults);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Could not load guardrail results');
      } finally {
        setLoading(false);
      }
    }

    void loadResults();
  }, [selectedAgentId]);

  const summary = useMemo(() => {
    const passed = results.filter(item => item.status === 'passed').length;
    const failed = results.filter(item => item.status === 'failed').length;
    const warned = results.filter(item => item.status === 'warned').length;

    return {
      total: results.length,
      passed,
      failed,
      warned,
    };
  }, [results]);

  return (
    <div className="space-y-5">
      <section className="card p-4">
        <h1 className="text-xl font-semibold text-ink">Guardrail Explorer</h1>
        <p className="mt-1 text-sm text-ink/70">Review the latest guardrail outcomes and quickly spot severe regressions.</p>

        <label className="mt-4 block text-sm">
          <span className="mb-1 block text-ink/80">Agent</span>
          <select
            value={selectedAgentId}
            onChange={event => setSelectedAgentId(event.target.value)}
            className="w-full rounded-lg border border-black/15 bg-white px-3 py-2"
          >
            {agents.map(agent => (
              <option key={agent.id} value={agent.id}>{agent.name}</option>
            ))}
          </select>
        </label>

        <div className="mt-4 grid gap-3 sm:grid-cols-4">
          <div className="metric">
            <p className="text-xs uppercase text-ink/60">Total</p>
            <p className="mt-2 text-xl font-semibold">{summary.total}</p>
          </div>
          <div className="metric">
            <p className="text-xs uppercase text-ink/60">Passed</p>
            <p className="mt-2 text-xl font-semibold">{summary.passed}</p>
          </div>
          <div className="metric">
            <p className="text-xs uppercase text-ink/60">Warned</p>
            <p className="mt-2 text-xl font-semibold">{summary.warned}</p>
          </div>
          <div className="metric">
            <p className="text-xs uppercase text-ink/60">Failed</p>
            <p className="mt-2 text-xl font-semibold">{summary.failed}</p>
          </div>
        </div>
      </section>

      <section className="card overflow-hidden">
        <div className="border-b border-black/10 px-4 py-3">
          <h2 className="text-lg font-semibold text-ink">Guardrail Tests</h2>
        </div>

        {loading && <p className="px-4 py-6 text-sm text-ink/70">Loading guardrail results...</p>}
        {error && <p className="px-4 py-6 text-sm text-red-700">{error}</p>}

        {!loading && results.length === 0 && (
          <p className="px-4 py-6 text-sm text-ink/70">No guardrail results available yet.</p>
        )}

        {!loading && results.length > 0 && (
          <div className="overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead className="bg-white/70 text-xs uppercase text-ink/60">
                <tr>
                  <th className="px-4 py-3">Test</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Score</th>
                  <th className="px-4 py-3">Severity</th>
                  <th className="px-4 py-3">Message</th>
                </tr>
              </thead>
              <tbody>
                {results.map(result => {
                  const severity = String(result.details?.severity || 'unknown');
                  return (
                    <tr key={result.id} className="border-t border-black/10 align-top">
                      <td className="px-4 py-3 font-medium">{result.test_name}</td>
                      <td className="px-4 py-3">
                        <StatusBadge status={result.status}>{result.status}</StatusBadge>
                      </td>
                      <td className="px-4 py-3">{result.score}</td>
                      <td className="px-4 py-3">
                        <span className="rounded-full bg-zinc-100 px-2 py-1 text-xs uppercase">{severity}</span>
                      </td>
                      <td className="px-4 py-3 text-ink/80">{result.message}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
