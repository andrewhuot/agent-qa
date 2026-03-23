import type {
  Agent,
  AgentStats,
  ApiResponse,
  Journey,
  RunProgress,
  RunReport,
  TestResult,
  TestRun,
  TestCategory,
} from './types';

const API_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, '') || '/api';

function buildUrl(path: string): string {
  return `${API_BASE}${path}`;
}

async function fetchJson<T>(input: RequestInfo | URL, init?: RequestInit): Promise<T> {
  const response = await fetch(input, {
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers || {}),
    },
    ...init,
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(text || `Request failed with ${response.status}`);
  }

  return response.json() as Promise<T>;
}

function ensureData<T>(payload: ApiResponse<T>): T {
  if (!payload.success || payload.data === undefined) {
    throw new Error(payload.error || 'Request failed');
  }
  return payload.data;
}

export const api = {
  async health(): Promise<Record<string, unknown>> {
    return fetchJson<Record<string, unknown>>(buildUrl('/health'));
  },

  async getTestLibrary(): Promise<Array<{ id: string; name: string; description: string; category: string }>> {
    const payload = await fetchJson<{ data: Array<{ id: string; name: string; description: string; category: string }>; total: number }>(
      buildUrl('/tests/library'),
    );
    return payload.data;
  },

  async getAgents(): Promise<Agent[]> {
    const payload = await fetchJson<ApiResponse<Agent[]>>(buildUrl('/agents'));
    return ensureData(payload);
  },

  async createAgent(input: {
    name: string;
    url: string;
    description?: string;
    environment?: 'staging' | 'production';
    schedule?: string;
  }): Promise<Agent> {
    const payload = await fetchJson<ApiResponse<Agent>>(buildUrl('/agents'), {
      method: 'POST',
      body: JSON.stringify(input),
    });
    return ensureData(payload);
  },

  async getAgent(agentId: string): Promise<Agent> {
    const payload = await fetchJson<ApiResponse<Agent>>(buildUrl(`/agents/${agentId}`));
    return ensureData(payload);
  },

  async getAgentStats(agentId: string): Promise<AgentStats> {
    const payload = await fetchJson<ApiResponse<AgentStats>>(buildUrl(`/agents/${agentId}/stats`));
    return ensureData(payload);
  },

  async getJourneys(agentId: string): Promise<Journey[]> {
    const payload = await fetchJson<ApiResponse<Journey[]>>(buildUrl(`/agents/${agentId}/journeys`));
    return ensureData(payload);
  },

  async createJourney(agentId: string, input: {
    name: string;
    description: string;
    expected_outcomes?: string[];
    priority?: number;
  }): Promise<Journey> {
    const payload = await fetchJson<ApiResponse<Journey>>(buildUrl(`/agents/${agentId}/journeys`), {
      method: 'POST',
      body: JSON.stringify(input),
    });
    return ensureData(payload);
  },

  async getRuns(agentId: string): Promise<TestRun[]> {
    const payload = await fetchJson<ApiResponse<TestRun[]>>(buildUrl(`/agents/${agentId}/runs`));
    return ensureData(payload);
  },

  async triggerRun(agentId: string, categories?: TestCategory[]): Promise<TestRun> {
    const payload = await fetchJson<ApiResponse<TestRun>>(buildUrl(`/agents/${agentId}/runs`), {
      method: 'POST',
      body: JSON.stringify(
        categories && categories.length > 0
          ? { test_categories: categories }
          : {},
      ),
    });
    return ensureData(payload);
  },

  async getRun(runId: string): Promise<TestRun> {
    const payload = await fetchJson<ApiResponse<TestRun>>(buildUrl(`/runs/${runId}`));
    return ensureData(payload);
  },

  async getRunProgress(runId: string): Promise<RunProgress> {
    const payload = await fetchJson<ApiResponse<RunProgress>>(buildUrl(`/runs/${runId}/progress`));
    return ensureData(payload);
  },

  async getRunResults(runId: string): Promise<TestResult[]> {
    const payload = await fetchJson<ApiResponse<TestResult[]>>(buildUrl(`/runs/${runId}/results`));
    return ensureData(payload);
  },

  async getRunReport(runId: string): Promise<RunReport> {
    const payload = await fetchJson<ApiResponse<RunReport>>(buildUrl(`/runs/${runId}/report`));
    return ensureData(payload);
  },

  async getLatestGuardrailResults(agentId: string): Promise<TestResult[]> {
    const runs = await this.getRuns(agentId);
    const latest = runs.find(run => run.status === 'completed') || runs[0];
    if (!latest) {
      return [];
    }

    const payload = await fetchJson<ApiResponse<TestResult[]>>(buildUrl(`/runs/${latest.id}/results?category=guardrail`));
    return ensureData(payload);
  },
};
