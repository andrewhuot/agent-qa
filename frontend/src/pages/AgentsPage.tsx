import { FormEvent, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../lib/api';
import type { Agent } from '../lib/types';

export function AgentsPage() {
  const [agents, setAgents] = useState<Agent[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [form, setForm] = useState({
    name: '',
    url: '',
    description: '',
    environment: 'production' as 'staging' | 'production',
    schedule: '0 * * * *',
  });

  async function refreshAgents() {
    const next = await api.getAgents();
    setAgents(next);
  }

  useEffect(() => {
    async function load() {
      try {
        setLoading(true);
        await refreshAgents();
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to load agents');
      } finally {
        setLoading(false);
      }
    }

    void load();
  }, []);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);

    try {
      setSaving(true);
      await api.createAgent(form);
      setForm({
        name: '',
        url: '',
        description: '',
        environment: 'production',
        schedule: '0 * * * *',
      });
      await refreshAgents();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create agent');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="grid gap-5 lg:grid-cols-[1.2fr_1fr]">
      <section className="card overflow-hidden">
        <div className="border-b border-black/10 px-4 py-3">
          <h1 className="text-lg font-semibold text-ink">Configured Agents</h1>
        </div>

        {loading && <p className="px-4 py-6 text-sm text-ink/70">Loading agents...</p>}
        {error && <p className="px-4 py-6 text-sm text-red-700">{error}</p>}

        {!loading && agents.length === 0 && (
          <p className="px-4 py-6 text-sm text-ink/70">No agents yet. Use the form to create one.</p>
        )}

        {!loading && agents.length > 0 && (
          <ul className="divide-y divide-black/10">
            {agents.map(agent => (
              <li key={agent.id} className="px-4 py-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <Link to={`/agents/${agent.id}`} className="font-semibold text-moss hover:underline">
                      {agent.name}
                    </Link>
                    <p className="text-xs text-ink/70">{agent.url}</p>
                    <p className="mt-1 text-xs text-ink/60">{agent.description || 'No description'}</p>
                  </div>
                  <span className="rounded-full bg-zinc-100 px-2 py-1 text-xs uppercase text-zinc-700">
                    {agent.environment}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="card p-4">
        <h2 className="text-lg font-semibold text-ink">Create Agent</h2>
        <p className="mt-1 text-sm text-ink/70">Add a production or staging chat agent target.</p>

        <form className="mt-4 space-y-3" onSubmit={onSubmit}>
          <label className="block text-sm">
            <span className="mb-1 block text-ink/80">Name</span>
            <input
              value={form.name}
              onChange={event => setForm({ ...form, name: event.target.value })}
              className="w-full rounded-lg border border-black/15 bg-white px-3 py-2"
              required
            />
          </label>

          <label className="block text-sm">
            <span className="mb-1 block text-ink/80">URL</span>
            <input
              type="url"
              value={form.url}
              onChange={event => setForm({ ...form, url: event.target.value })}
              className="w-full rounded-lg border border-black/15 bg-white px-3 py-2"
              required
            />
          </label>

          <label className="block text-sm">
            <span className="mb-1 block text-ink/80">Description</span>
            <textarea
              value={form.description}
              onChange={event => setForm({ ...form, description: event.target.value })}
              className="w-full rounded-lg border border-black/15 bg-white px-3 py-2"
              rows={3}
            />
          </label>

          <div className="grid grid-cols-2 gap-3">
            <label className="block text-sm">
              <span className="mb-1 block text-ink/80">Environment</span>
              <select
                value={form.environment}
                onChange={event => setForm({ ...form, environment: event.target.value as 'staging' | 'production' })}
                className="w-full rounded-lg border border-black/15 bg-white px-3 py-2"
              >
                <option value="production">production</option>
                <option value="staging">staging</option>
              </select>
            </label>

            <label className="block text-sm">
              <span className="mb-1 block text-ink/80">Cron Schedule</span>
              <input
                value={form.schedule}
                onChange={event => setForm({ ...form, schedule: event.target.value })}
                className="w-full rounded-lg border border-black/15 bg-white px-3 py-2"
              />
            </label>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full rounded-lg bg-ink px-3 py-2 text-sm font-semibold text-white disabled:opacity-60"
          >
            {saving ? 'Creating...' : 'Create Agent'}
          </button>
        </form>
      </section>
    </div>
  );
}
