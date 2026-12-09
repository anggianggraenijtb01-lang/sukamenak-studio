import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';

describe('retired public password reset', () => {
  const app = createApp();

  it.each(['/api/v1/auth/forgot-password', '/api/v1/auth/reset-password'])(
    'returns 404 for %s',
    async (path) => {
      const response = await request(app).post(path).send({ email: 'test@example.com' });
      expect(response.status).toBe(404);
      expect(response.body.error_code).toBe('NOT_FOUND');
    },
  );
});
