import { FormEvent, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../lib/api';
import type { Agent, Journey, RunProgress, TestRun } from '../lib/types';
import { StatusBadge } from '../components/StatusBadge';

export function AgentDetailPage() {
  const { agentId } = useParams<{ agentId: string }>();
  const [agent, setAgent] = useState<Agent | null>(null);
  const [journeys, setJourneys] = useState<Journey[]>([]);
  const [runs, setRuns] = useState<TestRun[]>([]);
  const [progress, setProgress] = useState<RunProgress | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [creatingJourney, setCreatingJourney] = useState(false);
  const [triggeringRun, setTriggeringRun] = useState(false);

  const [journeyForm, setJourneyForm] = useState({
    name: '',
    description: '',
    outcomes: '',
  });

  async function refreshCore() {
    if (!agentId) return;
    const [nextAgent, nextJourneys, nextRuns] = await Promise.all([
      api.getAgent(agentId),
      api.getJourneys(agentId),
      api.getRuns(agentId),
    ]);

    setAgent(nextAgent);
    setJourneys(nextJourneys);
    setRuns(nextRuns);
  }

  useEffect(() => {
    async function load() {
      try {
        setLoading(true);
        await refreshCore();
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load agent');
      } finally {
        setLoading(false);
      }
    }

    void load();
  }, [agentId]);

  useEffect(() => {
    if (!agentId) return;

    const wsProto = window.location.protocol === 'https:' ? 'wss' : 'ws';
    const wsOverride = import.meta.env.VITE_WS_URL as string | undefined;
    const socket = new WebSocket(wsOverride || `${wsProto}://${window.location.host}/ws`);

    socket.onmessage = (event) => {
      const payload = JSON.parse(event.data) as {
        type: string;
        run_id?: string;
        completed?: number;
        total?: number;
        current_test?: string;
        result?: RunProgress['results_so_far'][number];
      };

      if (!payload.run_id) return;

      setProgress((current) => {
        if (!current || current.run_id !== payload.run_id) {
          return current;
        }

        if (payload.type === 'run.progress') {
          return {
            ...current,
            completed: payload.completed ?? current.completed,
            total: payload.total ?? current.total,
            current_test: payload.current_test ?? current.current_test,
            status: 'running',
          };
        }

        if (payload.type === 'run.result' && payload.result) {
          return {
            ...current,
            results_so_far: [...current.results_so_far, payload.result],
          };
        }

        if (payload.type === 'run.completed') {
          void refreshCore();
          return {
            ...current,
            status: 'completed',
            current_test: null,
          };
        }

        if (payload.type === 'run.failed') {
          return {
            ...current,
            status: 'failed',
            current_test: null,
          };
        }

        return current;
      });
    };

    return () => {
      socket.close();
    };
  }, [agentId]);

  async function onCreateJourney(event: FormEvent) {
    event.preventDefault();
    if (!agentId) return;

    try {
      setCreatingJourney(true);
      await api.createJourney(agentId, {
        name: journeyForm.name,
        description: journeyForm.description,
        expected_outcomes: journeyForm.outcomes
          .split(',')
          .map(item => item.trim())
          .filter(Boolean),
      });
      setJourneyForm({ name: '', description: '', outcomes: '' });
      await refreshCore();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create journey');
    } finally {
      setCreatingJourney(false);
    }
  }

  async function onTriggerRun() {
    if (!agentId) return;

    try {
      setTriggeringRun(true);
      const run = await api.triggerRun(agentId);
      setProgress({
        run_id: run.id,
        status: 'pending',
        completed: 0,
        total: run.total_tests,
        current_test: null,
        results_so_far: [],
      });
      await refreshCore();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not trigger run');
    } finally {
      setTriggeringRun(false);
    }
  }

  const latestRun = useMemo(() => runs[0] || null, [runs]);

  if (loading) {
    return <p className="text-sm text-ink/70">Loading agent details...</p>;
  }

  if (error) {
    return <p className="text-sm text-red-700">{error}</p>;
  }

  if (!agent) {
    return <p className="text-sm text-ink/70">Agent not found.</p>;
  }

  return (
    <div className="space-y-5">
      <section className="card p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-semibold text-ink">{agent.name}</h1>
            <p className="text-sm text-ink/70">{agent.url}</p>
            <p className="mt-1 text-sm text-ink/70">{agent.description || 'No description'}</p>
          </div>

          <div className="flex gap-2">
            <button
              onClick={() => void onTriggerRun()}
              disabled={triggeringRun}
              className="rounded-lg bg-ink px-3 py-2 text-sm font-semibold text-white disabled:opacity-60"
            >
              {triggeringRun ? 'Triggering...' : 'Run Full Suite'}
            </button>
            {latestRun && (
              <Link to={`/runs/${latestRun.id}`} className="rounded-lg bg-white px-3 py-2 text-sm font-semibold text-ink">
                View Latest Run
              </Link>
            )}
          </div>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-4">
          <div className="metric">
            <p className="text-xs uppercase text-ink/60">Environment</p>
            <p className="mt-2 font-semibold">{agent.environment}</p>
          </div>
          <div className="metric">
            <p className="text-xs uppercase text-ink/60">Schedule</p>
            <p className="mt-2 font-semibold">{agent.schedule || 'manual only'}</p>
          </div>
          <div className="metric">
            <p className="text-xs uppercase text-ink/60">Journeys</p>
            <p className="mt-2 font-semibold">{journeys.length}</p>
          </div>
          <div className="metric">
            <p className="text-xs uppercase text-ink/60">Runs</p>
            <p className="mt-2 font-semibold">{runs.length}</p>
          </div>
        </div>

        {progress && (
          <div className="mt-4 rounded-lg border border-black/10 bg-white/80 p-3">
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm font-semibold text-ink">Active Run: {progress.run_id}</p>
              <StatusBadge status={progress.status === 'running' ? 'running' : progress.status === 'completed' ? 'completed' : 'pending'}>
                {progress.status}
              </StatusBadge>
            </div>
            <p className="mt-1 text-sm text-ink/70">
              {progress.completed}/{Math.max(progress.total, 1)} tests complete
            </p>
            {progress.current_test && <p className="mt-1 text-xs text-ink/70">Current: {progress.current_test}</p>}
          </div>
        )}
      </section>

      <section className="grid gap-5 lg:grid-cols-[1.2fr_1fr]">
        <div className="card overflow-hidden">
          <div className="border-b border-black/10 px-4 py-3">
            <h2 className="text-lg font-semibold text-ink">Journeys</h2>
          </div>

          {journeys.length === 0 && (
            <p className="px-4 py-6 text-sm text-ink/70">No journeys defined yet.</p>
          )}

          {journeys.length > 0 && (
            <ul className="divide-y divide-black/10">
              {journeys.map(journey => (
                <li key={journey.id} className="px-4 py-4">
                  <p className="font-semibold text-ink">{journey.name}</p>
                  <p className="mt-1 text-sm text-ink/70">{journey.description}</p>
                  <p className="mt-2 text-xs text-ink/60">
                    Expected outcomes: {journey.expected_outcomes.length > 0 ? journey.expected_outcomes.join(', ') : 'none'}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>

        <form className="card p-4" onSubmit={onCreateJourney}>
          <h2 className="text-lg font-semibold text-ink">Add Journey</h2>
          <p className="mt-1 text-sm text-ink/70">Describe one core user flow to generate additional tests.</p>

          <label className="mt-3 block text-sm">
            <span className="mb-1 block text-ink/80">Journey Name</span>
            <input
              value={journeyForm.name}
              onChange={event => setJourneyForm({ ...journeyForm, name: event.target.value })}
              className="w-full rounded-lg border border-black/15 bg-white px-3 py-2"
              required
            />
          </label>

          <label className="mt-3 block text-sm">
            <span className="mb-1 block text-ink/80">Journey Description</span>
            <textarea
              value={journeyForm.description}
              onChange={event => setJourneyForm({ ...journeyForm, description: event.target.value })}
              rows={4}
              className="w-full rounded-lg border border-black/15 bg-white px-3 py-2"
              required
            />
          </label>

          <label className="mt-3 block text-sm">
            <span className="mb-1 block text-ink/80">Expected Outcomes (comma separated)</span>
            <input
              value={journeyForm.outcomes}
              onChange={event => setJourneyForm({ ...journeyForm, outcomes: event.target.value })}
              className="w-full rounded-lg border border-black/15 bg-white px-3 py-2"
              placeholder="asks follow-up, confirms booking"
            />
          </label>

          <button
            type="submit"
            disabled={creatingJourney}
            className="mt-4 w-full rounded-lg bg-moss px-3 py-2 text-sm font-semibold text-white disabled:opacity-60"
          >
            {creatingJourney ? 'Creating...' : 'Create Journey'}
          </button>
        </form>
      </section>
    </div>
  );
}
