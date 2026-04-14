import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import {
  createTestApp,
  cleanDatabase,
  seedAdminUser,
  seedEmployeeUser,
  createProjectViaApi,
  TestUser,
} from './test-setup';

async function createSchedule(
  app: INestApplication,
  token: string,
  date: string,
  opts: { entryTime?: string; exitTime?: string } = {},
) {
  await request(app.getHttpServer())
    .post('/api/schedules/me')
    .set('Authorization', `Bearer ${token}`)
    .send({
      date,
      entryTime: opts.entryTime || '09:00',
      exitTime: opts.exitTime || '18:00',
    })
    .expect(201);
}

describe('Time Entries (e2e)', () => {
  let app: INestApplication;
  let admin: TestUser;
  let employee: TestUser;
  let project: any;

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
    project = await createProjectViaApi(app, admin.accessToken, admin.id);
  });

  describe('POST /api/time-entries', () => {
    it('should create a time entry', async () => {
      await createSchedule(app, employee.accessToken, '2026-03-10');

      const res = await request(app.getHttpServer())
        .post('/api/time-entries')
        .set('Authorization', `Bearer ${employee.accessToken}`)
        .send({
          projectId: project.id,
          date: '2026-03-10',
          hours: 4.5,
          description: 'Feature work',
        })
        .expect(201);

      expect(res.body.employeeId).toBe(employee.id);
      expect(res.body.projectId).toBe(project.id);
      expect(parseFloat(res.body.hours)).toBe(4.5);
      expect(res.body.description).toBe('Feature work');
    });

    it('should validate minimum hours (0.25)', async () => {
      await request(app.getHttpServer())
        .post('/api/time-entries')
        .set('Authorization', `Bearer ${employee.accessToken}`)
        .send({
          projectId: project.id,
          date: '2026-03-10',
          hours: 0.1,
        })
        .expect(400);
    });

    it('should validate maximum hours (24)', async () => {
      await request(app.getHttpServer())
        .post('/api/time-entries')
        .set('Authorization', `Bearer ${employee.accessToken}`)
        .send({
          projectId: project.id,
          date: '2026-03-10',
          hours: 25,
        })
        .expect(400);
    });

    it('should validate date format', async () => {
      await request(app.getHttpServer())
        .post('/api/time-entries')
        .set('Authorization', `Bearer ${employee.accessToken}`)
        .send({
          projectId: project.id,
          date: 'not-a-date',
          hours: 4,
        })
        .expect(400);
    });

    it('should validate project UUID', async () => {
      await request(app.getHttpServer())
        .post('/api/time-entries')
        .set('Authorization', `Bearer ${employee.accessToken}`)
        .send({
          projectId: 'not-a-uuid',
          date: '2026-03-10',
          hours: 4,
        })
        .expect(400);
    });

    it('should reject unauthenticated request', async () => {
      await request(app.getHttpServer())
        .post('/api/time-entries')
        .send({
          projectId: project.id,
          date: '2026-03-10',
          hours: 4,
        })
        .expect(401);
    });
  });

  describe('GET /api/time-entries/me', () => {
    it('should return own time entries', async () => {
      await createSchedule(app, employee.accessToken, '2026-04-01');

      await request(app.getHttpServer())
        .post('/api/time-entries')
        .set('Authorization', `Bearer ${employee.accessToken}`)
        .send({ projectId: project.id, date: '2026-04-01', hours: 8 })
        .expect(201);

      const res = await request(app.getHttpServer())
        .get('/api/time-entries/me')
        .set('Authorization', `Bearer ${employee.accessToken}`)
        .expect(200);

      expect(Array.isArray(res.body)).toBe(true);
      expect(res.body.length).toBeGreaterThanOrEqual(1);
      expect(res.body[0].employeeId).toBe(employee.id);
    });
  });

  describe('GET /api/time-entries/me/range', () => {
    it('should return entries in date range', async () => {
      await createSchedule(app, employee.accessToken, '2026-05-10');
      await createSchedule(app, employee.accessToken, '2026-05-15');
      await createSchedule(app, employee.accessToken, '2026-06-01');

      await request(app.getHttpServer())
        .post('/api/time-entries')
        .set('Authorization', `Bearer ${employee.accessToken}`)
        .send({ projectId: project.id, date: '2026-05-10', hours: 4 })
        .expect(201);

      await request(app.getHttpServer())
        .post('/api/time-entries')
        .set('Authorization', `Bearer ${employee.accessToken}`)
        .send({ projectId: project.id, date: '2026-05-15', hours: 6 })
        .expect(201);

      // Outside range
      await request(app.getHttpServer())
        .post('/api/time-entries')
        .set('Authorization', `Bearer ${employee.accessToken}`)
        .send({ projectId: project.id, date: '2026-06-01', hours: 2 })
        .expect(201);

      const res = await request(app.getHttpServer())
        .get('/api/time-entries/me/range')
        .query({ startDate: '2026-05-01', endDate: '2026-05-31' })
        .set('Authorization', `Bearer ${employee.accessToken}`)
        .expect(200);

      expect(Array.isArray(res.body)).toBe(true);
      expect(res.body.length).toBe(2);
    });
  });

  describe('PATCH /api/time-entries/:id', () => {
    it('should update own time entry', async () => {
      await createSchedule(app, employee.accessToken, '2026-06-10');

      const createRes = await request(app.getHttpServer())
        .post('/api/time-entries')
        .set('Authorization', `Bearer ${employee.accessToken}`)
        .send({ projectId: project.id, date: '2026-06-10', hours: 4 })
        .expect(201);

      const res = await request(app.getHttpServer())
        .patch(`/api/time-entries/${createRes.body.id}`)
        .set('Authorization', `Bearer ${employee.accessToken}`)
        .send({ hours: 6, description: 'Updated' })
        .expect(200);

      expect(parseFloat(res.body.hours)).toBe(6);
      expect(res.body.description).toBe('Updated');
    });
  });

  describe('DELETE /api/time-entries/:id', () => {
    it('should delete own time entry', async () => {
      await createSchedule(app, employee.accessToken, '2026-07-10');

      const createRes = await request(app.getHttpServer())
        .post('/api/time-entries')
        .set('Authorization', `Bearer ${employee.accessToken}`)
        .send({ projectId: project.id, date: '2026-07-10', hours: 4 })
        .expect(201);

      await request(app.getHttpServer())
        .delete(`/api/time-entries/${createRes.body.id}`)
        .set('Authorization', `Bearer ${employee.accessToken}`)
        .expect(200);
    });
  });

  describe('GET /api/time-entries/me/available-hours/:date', () => {
    it('should return available hours for a date', async () => {
      // Create a schedule for the date
      await request(app.getHttpServer())
        .post('/api/schedules/me')
        .set('Authorization', `Bearer ${employee.accessToken}`)
        .send({
          date: '2026-08-10',
          entryTime: '09:00',
          lunchOutTime: '14:00',
          lunchBackTime: '15:00',
          exitTime: '18:00',
        })
        .expect(201);

      const res = await request(app.getHttpServer())
        .get('/api/time-entries/me/available-hours/2026-08-10')
        .set('Authorization', `Bearer ${employee.accessToken}`)
        .expect(200);

      expect(res.body).toHaveProperty('availableHours');
    });
  });

  describe('Reports (admin/manager)', () => {
    beforeEach(async () => {
      // Create schedules first (required for time entry creation)
      await createSchedule(app, employee.accessToken, '2026-09-01');
      await createSchedule(app, employee.accessToken, '2026-09-02');

      // Create time entries for reports
      await request(app.getHttpServer())
        .post('/api/time-entries')
        .set('Authorization', `Bearer ${employee.accessToken}`)
        .send({ projectId: project.id, date: '2026-09-01', hours: 8 })
        .expect(201);

      await request(app.getHttpServer())
        .post('/api/time-entries')
        .set('Authorization', `Bearer ${employee.accessToken}`)
        .send({ projectId: project.id, date: '2026-09-02', hours: 6 })
        .expect(201);
    });

    describe('GET /api/time-entries/report/project/:projectId', () => {
      it('should return project report as admin', async () => {
        const res = await request(app.getHttpServer())
          .get(`/api/time-entries/report/project/${project.id}`)
          .query({ startDate: '2026-09-01', endDate: '2026-09-30' })
          .set('Authorization', `Bearer ${admin.accessToken}`)
          .expect(200);

        expect(res.body).toHaveProperty('entries');
        expect(res.body).toHaveProperty('totalHours');
        expect(Array.isArray(res.body.entries)).toBe(true);
      });

      it('should reject non-admin non-manager', async () => {
        await request(app.getHttpServer())
          .get(`/api/time-entries/report/project/${project.id}`)
          .query({ startDate: '2026-09-01', endDate: '2026-09-30' })
          .set('Authorization', `Bearer ${employee.accessToken}`)
          .expect(403);
      });
    });

    describe('GET /api/time-entries/report/employee/:employeeId', () => {
      it('should return employee report as admin', async () => {
        const res = await request(app.getHttpServer())
          .get(`/api/time-entries/report/employee/${employee.id}`)
          .query({ startDate: '2026-09-01', endDate: '2026-09-30' })
          .set('Authorization', `Bearer ${admin.accessToken}`)
          .expect(200);

        expect(res.body).toHaveProperty('entries');
        expect(res.body).toHaveProperty('totalHours');
      });

      it('should allow manager to view employee report', async () => {
        const manager = await seedEmployeeUser(app, { email: 'mgr@test.com', isManager: true });

        const res = await request(app.getHttpServer())
          .get(`/api/time-entries/report/employee/${employee.id}`)
          .query({ startDate: '2026-09-01', endDate: '2026-09-30' })
          .set('Authorization', `Bearer ${manager.accessToken}`)
          .expect(200);

        expect(res.body).toHaveProperty('entries');
      });
    });

    describe('GET /api/time-entries/report/all', () => {
      it('should return all entries in range as admin', async () => {
        const res = await request(app.getHttpServer())
          .get('/api/time-entries/report/all')
          .query({ startDate: '2026-09-01', endDate: '2026-09-30' })
          .set('Authorization', `Bearer ${admin.accessToken}`)
          .expect(200);

        expect(Array.isArray(res.body)).toBe(true);
        expect(res.body.length).toBeGreaterThanOrEqual(2);
      });
    });

    describe('GET /api/time-entries/report/variance', () => {
      it('should return hours variance report as admin', async () => {
        // Schedules already created in beforeEach for 2026-09-01 and 2026-09-02
        const res = await request(app.getHttpServer())
          .get('/api/time-entries/report/variance')
          .query({ startDate: '2026-09-01', endDate: '2026-09-30' })
          .set('Authorization', `Bearer ${admin.accessToken}`)
          .expect(200);

        expect(res.body).toHaveProperty('employees');
        expect(Array.isArray(res.body.employees)).toBe(true);
      });

      it('should reject non-admin non-manager', async () => {
        await request(app.getHttpServer())
          .get('/api/time-entries/report/variance')
          .query({ startDate: '2026-09-01', endDate: '2026-09-30' })
          .set('Authorization', `Bearer ${employee.accessToken}`)
          .expect(403);
      });
    });
  });
});
