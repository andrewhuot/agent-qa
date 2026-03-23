import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import express from 'express';
import request from 'supertest';
import Database from 'better-sqlite3';
import { SCHEMA_SQL } from '../../src/db/schema';

// We need to mock getDb to use an in-memory database
let testDb: Database.Database;

// Mock the db module
import { vi } from 'vitest';
vi.mock('../../src/db', () => ({
  getDb: () => testDb,
  closeDb: () => testDb?.close(),
}));

import agentRoutes from '../../src/routes/agents';

function createApp() {
  const app = express();
  app.use(express.json());
  app.use('/api/agents', agentRoutes);
  return app;
}

describe('Agent Routes', () => {
  let app: express.Express;

  beforeEach(() => {
    testDb = new Database(':memory:');
    testDb.pragma('foreign_keys = ON');
    testDb.exec(SCHEMA_SQL);
    app = createApp();
  });

  afterEach(() => {
    testDb?.close();
  });

  describe('POST /api/agents', () => {
    it('should create a new agent', async () => {
      const res = await request(app)
        .post('/api/agents')
        .send({ name: 'Test Agent', url: 'https://example.com/chat' })
        .expect(201);

      expect(res.body.success).toBe(true);
      expect(res.body.data.name).toBe('Test Agent');
      expect(res.body.data.url).toBe('https://example.com/chat');
      expect(res.body.data.id).toBeDefined();
      expect(res.body.data.environment).toBe('production');
      expect(res.body.data.active).toBe(true);
    });

    it('should reject missing name', async () => {
      const res = await request(app)
        .post('/api/agents')
        .send({ url: 'https://example.com' })
        .expect(400);

      expect(res.body.success).toBe(false);
      expect(res.body.error).toContain('name');
    });

    it('should reject missing url', async () => {
      const res = await request(app)
        .post('/api/agents')
        .send({ name: 'Test' })
        .expect(400);

      expect(res.body.success).toBe(false);
    });

    it('should accept optional fields', async () => {
      const res = await request(app)
        .post('/api/agents')
        .send({
          name: 'Full Agent',
          url: 'https://example.com/chat',
          description: 'A test agent',
          environment: 'staging',
          config: { selectors: { input: '#chat-input' } },
          schedule: '0 */6 * * *',
        })
        .expect(201);

      expect(res.body.data.description).toBe('A test agent');
      expect(res.body.data.environment).toBe('staging');
      expect(res.body.data.config.selectors.input).toBe('#chat-input');
      expect(res.body.data.schedule).toBe('0 */6 * * *');
    });
  });

  describe('GET /api/agents', () => {
    it('should return empty list initially', async () => {
      const res = await request(app).get('/api/agents').expect(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data).toEqual([]);
    });

    it('should return all agents', async () => {
      await request(app).post('/api/agents').send({ name: 'Agent 1', url: 'https://a.com' });
      await request(app).post('/api/agents').send({ name: 'Agent 2', url: 'https://b.com' });

      const res = await request(app).get('/api/agents').expect(200);
      expect(res.body.data).toHaveLength(2);
    });
  });

  describe('GET /api/agents/:id', () => {
    it('should return agent by id', async () => {
      const createRes = await request(app)
        .post('/api/agents')
        .send({ name: 'Agent', url: 'https://a.com' });

      const id = createRes.body.data.id;
      const res = await request(app).get(`/api/agents/${id}`).expect(200);
      expect(res.body.data.id).toBe(id);
      expect(res.body.data.name).toBe('Agent');
    });

    it('should return 404 for non-existent agent', async () => {
      await request(app).get('/api/agents/nonexistent').expect(404);
    });
  });

  describe('PUT /api/agents/:id', () => {
    it('should update agent fields', async () => {
      const createRes = await request(app)
        .post('/api/agents')
        .send({ name: 'Original', url: 'https://a.com' });

      const id = createRes.body.data.id;
      const res = await request(app)
        .put(`/api/agents/${id}`)
        .send({ name: 'Updated', environment: 'staging' })
        .expect(200);

      expect(res.body.data.name).toBe('Updated');
      expect(res.body.data.environment).toBe('staging');
      expect(res.body.data.url).toBe('https://a.com'); // unchanged
    });

    it('should return 404 for non-existent agent', async () => {
      await request(app)
        .put('/api/agents/nonexistent')
        .send({ name: 'New' })
        .expect(404);
    });
  });

  describe('DELETE /api/agents/:id', () => {
    it('should delete an agent', async () => {
      const createRes = await request(app)
        .post('/api/agents')
        .send({ name: 'ToDelete', url: 'https://a.com' });

      const id = createRes.body.data.id;
      await request(app).delete(`/api/agents/${id}`).expect(200);
      await request(app).get(`/api/agents/${id}`).expect(404);
    });

    it('should return 404 for non-existent agent', async () => {
      await request(app).delete('/api/agents/nonexistent').expect(404);
    });
  });

  describe('GET /api/agents/:id/stats', () => {
    it('should return stats for an agent', async () => {
      const createRes = await request(app)
        .post('/api/agents')
        .send({ name: 'Stats Agent', url: 'https://a.com' });

      const id = createRes.body.data.id;
      const res = await request(app).get(`/api/agents/${id}/stats`).expect(200);

      expect(res.body.data.total_runs).toBe(0);
      expect(res.body.data.avg_score).toBe(0);
      expect(res.body.data.score_trend).toEqual([]);
    });
  });
});
