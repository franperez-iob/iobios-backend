import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createTestApp, cleanDatabase, seedAdminUser, seedEmployeeUser, TestUser } from './test-setup';

describe('Auth (e2e)', () => {
  let app: INestApplication;
  let admin: TestUser;

  beforeAll(async () => {
    app = await createTestApp();
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(async () => {
    await cleanDatabase(app);
    admin = await seedAdminUser(app);
  });

  describe('POST /api/auth/login', () => {
    it('should login with valid credentials and return accessToken', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/auth/login')
        .send({ email: admin.email, password: admin.password })
        .expect(201);

      expect(res.body).toHaveProperty('accessToken');
      expect(res.body).toHaveProperty('employee');
      expect(res.body.employee.email).toBe(admin.email);
      expect(res.body.employee).not.toHaveProperty('password');
    });

    it('should reject invalid password', async () => {
      await request(app.getHttpServer())
        .post('/api/auth/login')
        .send({ email: admin.email, password: 'wrongpassword' })
        .expect(401);
    });

    it('should reject non-existent email', async () => {
      await request(app.getHttpServer())
        .post('/api/auth/login')
        .send({ email: 'nonexistent@test.com', password: 'whatever' })
        .expect(401);
    });

    it('should reject invalid DTO (missing email)', async () => {
      await request(app.getHttpServer())
        .post('/api/auth/login')
        .send({ password: 'admin123' })
        .expect(400);
    });

    it('should reject invalid DTO (short password)', async () => {
      await request(app.getHttpServer())
        .post('/api/auth/login')
        .send({ email: admin.email, password: '123' })
        .expect(400);
    });
  });

  describe('GET /api/auth/me', () => {
    it('should return profile for authenticated user', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${admin.accessToken}`)
        .expect(200);

      expect(res.body.email).toBe(admin.email);
      expect(res.body.firstName).toBe('Admin');
      expect(res.body).not.toHaveProperty('password');
    });

    it('should reject request without token', async () => {
      await request(app.getHttpServer())
        .get('/api/auth/me')
        .expect(401);
    });

    it('should reject request with invalid token', async () => {
      await request(app.getHttpServer())
        .get('/api/auth/me')
        .set('Authorization', 'Bearer invalid-token')
        .expect(401);
    });

    it('should work for employee users', async () => {
      const employee = await seedEmployeeUser(app);

      const res = await request(app.getHttpServer())
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${employee.accessToken}`)
        .expect(200);

      expect(res.body.email).toBe(employee.email);
      expect(res.body.role).toBe('EMPLOYEE');
    });
  });
});
