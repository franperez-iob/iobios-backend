import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createTestApp, cleanDatabase, seedAdminUser, seedEmployeeUser, TestUser } from './test-setup';

describe('Schedules (e2e)', () => {
  let app: INestApplication;
  let admin: TestUser;
  let employee: TestUser;

  beforeAll(async () => {
    app = await createTestApp();
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(async () => {
    await cleanDatabase(app);
    admin = await seedAdminUser(app);
    employee = await seedEmployeeUser(app);
  });

  describe('POST /api/schedules/me', () => {
    it('should upsert own schedule', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/schedules/me')
        .set('Authorization', `Bearer ${employee.accessToken}`)
        .send({
          date: '2026-03-10',
          entryTime: '09:00',
          lunchOutTime: '14:00',
          lunchBackTime: '15:00',
          exitTime: '18:00',
        })
        .expect(201);

      expect(res.body.employeeId).toBe(employee.id);
      expect(res.body.entryTime).toContain('09:00');
      expect(res.body.exitTime).toContain('18:00');
    });

    it('should update existing schedule for same date', async () => {
      await request(app.getHttpServer())
        .post('/api/schedules/me')
        .set('Authorization', `Bearer ${employee.accessToken}`)
        .send({
          date: '2026-03-11',
          entryTime: '09:00',
          exitTime: '17:00',
        })
        .expect(201);

      const res = await request(app.getHttpServer())
        .post('/api/schedules/me')
        .set('Authorization', `Bearer ${employee.accessToken}`)
        .send({
          date: '2026-03-11',
          entryTime: '08:00',
          exitTime: '16:00',
        })
        .expect(201);

      expect(res.body.entryTime).toContain('08:00');
      expect(res.body.exitTime).toContain('16:00');
    });

    it('should validate time format (HH:MM)', async () => {
      await request(app.getHttpServer())
        .post('/api/schedules/me')
        .set('Authorization', `Bearer ${employee.accessToken}`)
        .send({
          date: '2026-03-12',
          entryTime: '9am',
        })
        .expect(400);
    });

    it('should validate date format', async () => {
      await request(app.getHttpServer())
        .post('/api/schedules/me')
        .set('Authorization', `Bearer ${employee.accessToken}`)
        .send({
          date: 'not-a-date',
          entryTime: '09:00',
        })
        .expect(400);
    });

    it('should allow schedule with notes', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/schedules/me')
        .set('Authorization', `Bearer ${employee.accessToken}`)
        .send({
          date: '2026-03-13',
          entryTime: '10:00',
          exitTime: '14:00',
          notes: 'Half day',
        })
        .expect(201);

      expect(res.body.notes).toBe('Half day');
    });
  });

  describe('POST /api/schedules/employee/:id', () => {
    it('should upsert employee schedule as admin', async () => {
      const res = await request(app.getHttpServer())
        .post(`/api/schedules/employee/${employee.id}`)
        .set('Authorization', `Bearer ${admin.accessToken}`)
        .send({
          date: '2026-04-01',
          entryTime: '08:30',
          exitTime: '17:30',
        })
        .expect(201);

      expect(res.body.employeeId).toBe(employee.id);
    });

    it('should reject non-admin setting employee schedule', async () => {
      await request(app.getHttpServer())
        .post(`/api/schedules/employee/${admin.id}`)
        .set('Authorization', `Bearer ${employee.accessToken}`)
        .send({
          date: '2026-04-02',
          entryTime: '09:00',
          exitTime: '18:00',
        })
        .expect(403);
    });
  });

  describe('GET /api/schedules/me', () => {
    it('should return own schedules by date range', async () => {
      // Create schedules for a range
      await request(app.getHttpServer())
        .post('/api/schedules/me')
        .set('Authorization', `Bearer ${employee.accessToken}`)
        .send({ date: '2026-05-01', entryTime: '09:00', exitTime: '18:00' })
        .expect(201);

      await request(app.getHttpServer())
        .post('/api/schedules/me')
        .set('Authorization', `Bearer ${employee.accessToken}`)
        .send({ date: '2026-05-02', entryTime: '09:00', exitTime: '18:00' })
        .expect(201);

      const res = await request(app.getHttpServer())
        .get('/api/schedules/me')
        .query({ startDate: '2026-05-01', endDate: '2026-05-31' })
        .set('Authorization', `Bearer ${employee.accessToken}`)
        .expect(200);

      expect(Array.isArray(res.body)).toBe(true);
      expect(res.body.length).toBe(2);
    });
  });

  describe('GET /api/schedules/employee/:id', () => {
    it('should return employee schedules as admin', async () => {
      await request(app.getHttpServer())
        .post('/api/schedules/me')
        .set('Authorization', `Bearer ${employee.accessToken}`)
        .send({ date: '2026-06-01', entryTime: '09:00', exitTime: '18:00' })
        .expect(201);

      const res = await request(app.getHttpServer())
        .get(`/api/schedules/employee/${employee.id}`)
        .query({ startDate: '2026-06-01', endDate: '2026-06-30' })
        .set('Authorization', `Bearer ${admin.accessToken}`)
        .expect(200);

      expect(Array.isArray(res.body)).toBe(true);
      expect(res.body.length).toBe(1);
    });

    it('should allow manager to view employee schedules', async () => {
      const manager = await seedEmployeeUser(app, { email: 'manager@test.com', isManager: true });

      await request(app.getHttpServer())
        .post('/api/schedules/me')
        .set('Authorization', `Bearer ${employee.accessToken}`)
        .send({ date: '2026-06-15', entryTime: '09:00', exitTime: '18:00' })
        .expect(201);

      const res = await request(app.getHttpServer())
        .get(`/api/schedules/employee/${employee.id}`)
        .query({ startDate: '2026-06-01', endDate: '2026-06-30' })
        .set('Authorization', `Bearer ${manager.accessToken}`)
        .expect(200);

      expect(Array.isArray(res.body)).toBe(true);
    });
  });

  describe('GET /api/schedules/all', () => {
    it('should return all schedules as admin', async () => {
      await request(app.getHttpServer())
        .post('/api/schedules/me')
        .set('Authorization', `Bearer ${employee.accessToken}`)
        .send({ date: '2026-07-01', entryTime: '09:00', exitTime: '18:00' })
        .expect(201);

      const res = await request(app.getHttpServer())
        .get('/api/schedules/all')
        .query({ startDate: '2026-07-01', endDate: '2026-07-31' })
        .set('Authorization', `Bearer ${admin.accessToken}`)
        .expect(200);

      expect(Array.isArray(res.body)).toBe(true);
      expect(res.body.length).toBeGreaterThanOrEqual(1);
    });

    it('should reject non-admin non-manager', async () => {
      await request(app.getHttpServer())
        .get('/api/schedules/all')
        .query({ startDate: '2026-07-01', endDate: '2026-07-31' })
        .set('Authorization', `Bearer ${employee.accessToken}`)
        .expect(403);
    });
  });
});
