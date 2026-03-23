import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import express from 'express';
import request from 'supertest';
import Database from 'better-sqlite3';
import { SCHEMA_SQL } from '../../src/db/schema';

let testDb: Database.Database;

import { vi } from 'vitest';
vi.mock('../../src/db', () => ({
  getDb: () => testDb,
  closeDb: () => testDb?.close(),
}));

import agentRoutes from '../../src/routes/agents';
import journeyRoutes from '../../src/routes/journeys';

function createApp() {
  const app = express();
  app.use(express.json());
  app.use('/api/agents', agentRoutes);
  app.use('/api', journeyRoutes);
  return app;
}

describe('Journey Routes', () => {
  let app: express.Express;
  let agentId: string;

  beforeEach(async () => {
    testDb = new Database(':memory:');
    testDb.pragma('foreign_keys = ON');
    testDb.exec(SCHEMA_SQL);
    app = createApp();

    const res = await request(app)
      .post('/api/agents')
      .send({ name: 'Test Agent', url: 'https://example.com' });
    agentId = res.body.data.id;
  });

  afterEach(() => {
    testDb?.close();
  });

  describe('POST /api/agents/:agentId/journeys', () => {
    it('should create a journey', async () => {
      const res = await request(app)
        .post(`/api/agents/${agentId}/journeys`)
        .send({
          name: 'Booking Flow',
          description: 'Test the booking flow end-to-end',
        })
        .expect(201);

      expect(res.body.success).toBe(true);
      expect(res.body.data.name).toBe('Booking Flow');
      expect(res.body.data.agent_id).toBe(agentId);
    });

    it('should reject missing name', async () => {
      await request(app)
        .post(`/api/agents/${agentId}/journeys`)
        .send({ description: 'Test' })
        .expect(400);
    });

    it('should accept steps and expected_outcomes', async () => {
      const res = await request(app)
        .post(`/api/agents/${agentId}/journeys`)
        .send({
          name: 'Detailed Flow',
          description: 'Step by step',
          steps: [
            { action: 'send_message', value: 'I want to book a room' },
            { action: 'send_message', value: 'For 2 nights', expected: 'dates' },
          ],
          expected_outcomes: ['Booking confirmed', 'Confirmation number provided'],
          priority: 10,
        })
        .expect(201);

      expect(res.body.data.steps).toHaveLength(2);
      expect(res.body.data.expected_outcomes).toHaveLength(2);
      expect(res.body.data.priority).toBe(10);
    });
  });

  describe('GET /api/agents/:agentId/journeys', () => {
    it('should list journeys for agent', async () => {
      await request(app)
        .post(`/api/agents/${agentId}/journeys`)
        .send({ name: 'J1', description: 'First' });
      await request(app)
        .post(`/api/agents/${agentId}/journeys`)
        .send({ name: 'J2', description: 'Second' });

      const res = await request(app)
        .get(`/api/agents/${agentId}/journeys`)
        .expect(200);

      expect(res.body.data).toHaveLength(2);
    });

    it('should return 404 for non-existent agent', async () => {
      await request(app)
        .get('/api/agents/nonexistent/journeys')
        .expect(404);
    });
  });

  describe('PUT /api/journeys/:id', () => {
    it('should update a journey', async () => {
      const createRes = await request(app)
        .post(`/api/agents/${agentId}/journeys`)
        .send({ name: 'Original', description: 'Desc' });

      const id = createRes.body.data.id;
      const res = await request(app)
        .put(`/api/journeys/${id}`)
        .send({ name: 'Updated' })
        .expect(200);

      expect(res.body.data.name).toBe('Updated');
      expect(res.body.data.description).toBe('Desc');
    });
  });

  describe('DELETE /api/journeys/:id', () => {
    it('should delete a journey', async () => {
      const createRes = await request(app)
        .post(`/api/agents/${agentId}/journeys`)
        .send({ name: 'ToDelete', description: 'Delete me' });

      const id = createRes.body.data.id;
      await request(app).delete(`/api/journeys/${id}`).expect(200);
      await request(app).get(`/api/journeys/${id}`).expect(404);
    });
  });
});
