import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../lib/api';
import type { Agent, AgentStats } from '../lib/types';
import { StatusBadge } from '../components/StatusBadge';

type AgentWithStats = {
  agent: Agent;
  stats: AgentStats | null;
};

export function DashboardPage() {
  const [rows, setRows] = useState<AgentWithStats[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function load() {
      try {
        setLoading(true);
        const agents = await api.getAgents();
        const enriched = await Promise.all(
          agents.map(async (agent) => {
            try {
              const stats = await api.getAgentStats(agent.id);
              return { agent, stats };
            } catch {
              return { agent, stats: null };
            }
          }),
        );
        setRows(enriched);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load dashboard');
      } finally {
        setLoading(false);
      }
    }

    void load();
  }, []);

  const aggregate = useMemo(() => {
    const totalAgents = rows.length;
    const totalRuns = rows.reduce((acc, row) => acc + (row.stats?.total_runs || 0), 0);
    const averageScore = rows.length > 0
      ? Math.round(rows.reduce((acc, row) => acc + (row.stats?.avg_score || 0), 0) / rows.length)
      : 0;

    return { totalAgents, totalRuns, averageScore };
  }, [rows]);

  return (
    <div className="space-y-5">
      <section className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-ink">Dashboard</h1>
          <p className="text-sm text-ink/70">Overview of monitored AI agents and current quality health.</p>
        </div>
        <Link to="/agents" className="rounded-lg bg-ink px-4 py-2 text-sm font-semibold text-white">
          Add or Manage Agents
        </Link>
      </section>

      <section className="grid gap-3 sm:grid-cols-3">
        <div className="metric">
          <p className="text-xs uppercase tracking-wider text-ink/60">Total Agents</p>
          <p className="mt-2 text-2xl font-bold text-ink">{aggregate.totalAgents}</p>
        </div>
        <div className="metric">
          <p className="text-xs uppercase tracking-wider text-ink/60">Total Runs</p>
          <p className="mt-2 text-2xl font-bold text-ink">{aggregate.totalRuns}</p>
        </div>
        <div className="metric">
          <p className="text-xs uppercase tracking-wider text-ink/60">Average Score</p>
          <p className="mt-2 text-2xl font-bold text-ink">{aggregate.averageScore}</p>
        </div>
      </section>

      <section className="card overflow-hidden">
        <div className="border-b border-black/10 px-4 py-3">
          <h2 className="text-lg font-semibold text-ink">Agents</h2>
        </div>

        {loading && <p className="px-4 py-6 text-sm text-ink/70">Loading agents...</p>}
        {error && <p className="px-4 py-6 text-sm text-red-700">{error}</p>}

        {!loading && !error && rows.length === 0 && (
          <p className="px-4 py-6 text-sm text-ink/70">No agents configured yet.</p>
        )}

        {!loading && !error && rows.length > 0 && (
          <div className="overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead className="bg-white/70 text-xs uppercase text-ink/60">
                <tr>
                  <th className="px-4 py-3">Agent</th>
                  <th className="px-4 py-3">Environment</th>
                  <th className="px-4 py-3">Runs</th>
                  <th className="px-4 py-3">Avg Score</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(({ agent, stats }) => (
                  <tr key={agent.id} className="border-t border-black/10">
                    <td className="px-4 py-3">
                      <Link to={`/agents/${agent.id}`} className="font-semibold text-moss hover:underline">
                        {agent.name}
                      </Link>
                      <p className="text-xs text-ink/60">{agent.url}</p>
                    </td>
                    <td className="px-4 py-3">{agent.environment}</td>
                    <td className="px-4 py-3">{stats?.total_runs ?? 0}</td>
                    <td className="px-4 py-3">{stats?.avg_score ?? 0}</td>
                    <td className="px-4 py-3">
                      <StatusBadge status={agent.active ? 'passed' : 'warned'}>
                        {agent.active ? 'active' : 'inactive'}
                      </StatusBadge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
