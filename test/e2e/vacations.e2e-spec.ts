import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createTestApp, cleanDatabase, seedAdminUser, seedEmployeeUser, TestUser } from './test-setup';

describe('Vacations (e2e)', () => {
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
    employee = await seedEmployeeUser(app, { managerId: admin.id });
  });

  describe('POST /api/vacations', () => {
    it('should create a vacation request', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/vacations')
        .set('Authorization', `Bearer ${employee.accessToken}`)
        .send({
          startDate: '2026-08-01',
          endDate: '2026-08-05',
          type: 'HOLIDAY',
          notes: 'Summer break',
        })
        .expect(201);

      expect(res.body.employeeId).toBe(employee.id);
      expect(res.body.status).toBe('PENDING');
      expect(res.body.type).toBe('HOLIDAY');
    });

    it('should validate date format', async () => {
      await request(app.getHttpServer())
        .post('/api/vacations')
        .set('Authorization', `Bearer ${employee.accessToken}`)
        .send({
          startDate: 'bad-date',
          endDate: '2026-08-05',
          type: 'HOLIDAY',
        })
        .expect(400);
    });

    it('should validate vacation type', async () => {
      await request(app.getHttpServer())
        .post('/api/vacations')
        .set('Authorization', `Bearer ${employee.accessToken}`)
        .send({
          startDate: '2026-09-01',
          endDate: '2026-09-05',
          type: 'INVALID_TYPE',
        })
        .expect(400);
    });

    it('should reject unauthenticated request', async () => {
      await request(app.getHttpServer())
        .post('/api/vacations')
        .send({
          startDate: '2026-08-01',
          endDate: '2026-08-05',
          type: 'HOLIDAY',
        })
        .expect(401);
    });
  });

  describe('GET /api/vacations/me', () => {
    it('should return own vacations', async () => {
      // Create a vacation first
      await request(app.getHttpServer())
        .post('/api/vacations')
        .set('Authorization', `Bearer ${employee.accessToken}`)
        .send({
          startDate: '2026-09-01',
          endDate: '2026-09-05',
          type: 'HOLIDAY',
        })
        .expect(201);

      const res = await request(app.getHttpServer())
        .get('/api/vacations/me')
        .set('Authorization', `Bearer ${employee.accessToken}`)
        .expect(200);

      expect(Array.isArray(res.body)).toBe(true);
      expect(res.body.length).toBeGreaterThanOrEqual(1);
      expect(res.body[0].employeeId).toBe(employee.id);
    });
  });

  describe('GET /api/vacations/me/quota', () => {
    it('should return vacation quota info', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/vacations/me/quota')
        .set('Authorization', `Bearer ${employee.accessToken}`)
        .expect(200);

      expect(res.body).toHaveProperty('used');
    });
  });

  describe('GET /api/vacations', () => {
    it('should list all vacations as admin', async () => {
      await request(app.getHttpServer())
        .post('/api/vacations')
        .set('Authorization', `Bearer ${employee.accessToken}`)
        .send({
          startDate: '2026-10-01',
          endDate: '2026-10-05',
          type: 'HOLIDAY',
        })
        .expect(201);

      const res = await request(app.getHttpServer())
        .get('/api/vacations')
        .set('Authorization', `Bearer ${admin.accessToken}`)
        .expect(200);

      expect(Array.isArray(res.body)).toBe(true);
      expect(res.body.length).toBeGreaterThanOrEqual(1);
    });
  });

  describe('GET /api/vacations/pending', () => {
    it('should list pending vacations as admin', async () => {
      await request(app.getHttpServer())
        .post('/api/vacations')
        .set('Authorization', `Bearer ${employee.accessToken}`)
        .send({
          startDate: '2026-11-01',
          endDate: '2026-11-05',
          type: 'HOLIDAY',
        })
        .expect(201);

      const res = await request(app.getHttpServer())
        .get('/api/vacations/pending')
        .set('Authorization', `Bearer ${admin.accessToken}`)
        .expect(200);

      expect(Array.isArray(res.body)).toBe(true);
      expect(res.body.every((v: any) => v.status === 'PENDING')).toBe(true);
    });
  });

  describe('Vacation review workflow', () => {
    let vacationId: string;

    beforeEach(async () => {
      const res = await request(app.getHttpServer())
        .post('/api/vacations')
        .set('Authorization', `Bearer ${employee.accessToken}`)
        .send({
          startDate: '2026-07-01',
          endDate: '2026-07-10',
          type: 'HOLIDAY',
        })
        .expect(201);
      vacationId = res.body.id;
    });

    it('should approve a vacation as admin', async () => {
      const res = await request(app.getHttpServer())
        .patch(`/api/vacations/${vacationId}/review`)
        .set('Authorization', `Bearer ${admin.accessToken}`)
        .send({ status: 'APPROVED', adminNotes: 'Enjoy!' })
        .expect(200);

      expect(res.body.status).toBe('APPROVED');
      expect(res.body.adminNotes).toBe('Enjoy!');
    });

    it('should reject a vacation as admin', async () => {
      const res = await request(app.getHttpServer())
        .patch(`/api/vacations/${vacationId}/review`)
        .set('Authorization', `Bearer ${admin.accessToken}`)
        .send({ status: 'REJECTED', adminNotes: 'Busy period' })
        .expect(200);

      expect(res.body.status).toBe('REJECTED');
    });

    it('should cancel own pending vacation', async () => {
      const res = await request(app.getHttpServer())
        .patch(`/api/vacations/${vacationId}/cancel`)
        .set('Authorization', `Bearer ${employee.accessToken}`)
        .expect(200);

      expect(res.body.status).toBe('REJECTED');
    });
  });

  describe('Vacation deletion workflow', () => {
    let vacationId: string;

    beforeEach(async () => {
      // Create and approve a vacation
      const createRes = await request(app.getHttpServer())
        .post('/api/vacations')
        .set('Authorization', `Bearer ${employee.accessToken}`)
        .send({
          startDate: '2026-06-01',
          endDate: '2026-06-05',
          type: 'HOLIDAY',
        })
        .expect(201);
      vacationId = createRes.body.id;

      await request(app.getHttpServer())
        .patch(`/api/vacations/${vacationId}/review`)
        .set('Authorization', `Bearer ${admin.accessToken}`)
        .send({ status: 'APPROVED' })
        .expect(200);
    });

    it('should request deletion of approved vacation', async () => {
      const res = await request(app.getHttpServer())
        .patch(`/api/vacations/${vacationId}/request-deletion`)
        .set('Authorization', `Bearer ${employee.accessToken}`)
        .send({ deletionRequestNotes: 'Plans changed' })
        .expect(200);

      expect(res.body.deletionRequestStatus).toBe('PENDING');
    });

    it('should approve deletion request as admin', async () => {
      // Request deletion
      await request(app.getHttpServer())
        .patch(`/api/vacations/${vacationId}/request-deletion`)
        .set('Authorization', `Bearer ${employee.accessToken}`)
        .send({ deletionRequestNotes: 'Plans changed' })
        .expect(200);

      // Approve deletion (deletes the vacation)
      await request(app.getHttpServer())
        .patch(`/api/vacations/${vacationId}/approve-deletion`)
        .set('Authorization', `Bearer ${admin.accessToken}`)
        .expect(200);

      // Verify vacation is deleted — should not appear in list
      const res = await request(app.getHttpServer())
        .get('/api/vacations/me')
        .set('Authorization', `Bearer ${employee.accessToken}`)
        .expect(200);

      const found = res.body.find((v: any) => v.id === vacationId);
      expect(found).toBeUndefined();
    });

    it('should reject deletion request as admin', async () => {
      // Request deletion
      await request(app.getHttpServer())
        .patch(`/api/vacations/${vacationId}/request-deletion`)
        .set('Authorization', `Bearer ${employee.accessToken}`)
        .send({})
        .expect(200);

      // Reject deletion
      const res = await request(app.getHttpServer())
        .patch(`/api/vacations/${vacationId}/reject-deletion`)
        .set('Authorization', `Bearer ${admin.accessToken}`)
        .expect(200);

      expect(res.body.deletionRequestStatus).toBe('REJECTED');
    });

    it('should cancel own deletion request', async () => {
      // Request deletion
      await request(app.getHttpServer())
        .patch(`/api/vacations/${vacationId}/request-deletion`)
        .set('Authorization', `Bearer ${employee.accessToken}`)
        .send({})
        .expect(200);

      // Cancel deletion request
      const res = await request(app.getHttpServer())
        .patch(`/api/vacations/${vacationId}/cancel-deletion-request`)
        .set('Authorization', `Bearer ${employee.accessToken}`)
        .expect(200);

      expect(res.body.deletionRequestStatus).toBe('NONE');
    });
  });

  describe('GET /api/vacations/employee/:id', () => {
    it('should get vacations by employee id as admin', async () => {
      await request(app.getHttpServer())
        .post('/api/vacations')
        .set('Authorization', `Bearer ${employee.accessToken}`)
        .send({
          startDate: '2026-12-01',
          endDate: '2026-12-05',
          type: 'LEAVE',
        })
        .expect(201);

      const res = await request(app.getHttpServer())
        .get(`/api/vacations/employee/${employee.id}`)
        .set('Authorization', `Bearer ${admin.accessToken}`)
        .expect(200);

      expect(Array.isArray(res.body)).toBe(true);
      expect(res.body.length).toBeGreaterThanOrEqual(1);
    });
  });

  describe('DELETE /api/vacations/:id', () => {
    it('should delete a pending vacation', async () => {
      const createRes = await request(app.getHttpServer())
        .post('/api/vacations')
        .set('Authorization', `Bearer ${employee.accessToken}`)
        .send({
          startDate: '2027-01-01',
          endDate: '2027-01-05',
          type: 'HOLIDAY',
        })
        .expect(201);

      await request(app.getHttpServer())
        .delete(`/api/vacations/${createRes.body.id}`)
        .set('Authorization', `Bearer ${employee.accessToken}`)
        .expect(200);
    });
  });
});
