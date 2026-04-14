import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createTestApp, cleanDatabase, seedAdminUser, seedEmployeeUser, TestUser } from './test-setup';

describe('Employees (e2e)', () => {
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

  describe('GET /api/employees', () => {
    it('should return employee list for authenticated user', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/employees')
        .set('Authorization', `Bearer ${admin.accessToken}`)
        .expect(200);

      expect(Array.isArray(res.body)).toBe(true);
      expect(res.body.length).toBeGreaterThanOrEqual(1);
      expect(res.body[0]).toHaveProperty('todayStatus');
    });

    it('should reject unauthenticated request', async () => {
      await request(app.getHttpServer())
        .get('/api/employees')
        .expect(401);
    });
  });

  describe('GET /api/employees/:id', () => {
    it('should return a single employee', async () => {
      const res = await request(app.getHttpServer())
        .get(`/api/employees/${admin.id}`)
        .set('Authorization', `Bearer ${admin.accessToken}`)
        .expect(200);

      expect(res.body.id).toBe(admin.id);
      expect(res.body.email).toBe(admin.email);
      expect(res.body).toHaveProperty('todayStatus');
    });
  });

  describe('POST /api/employees', () => {
    it('should create a new employee as admin', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/employees')
        .set('Authorization', `Bearer ${admin.accessToken}`)
        .send({
          firstName: 'New',
          lastName: 'Employee',
          email: 'new@test.com',
          password: 'newpass123',
          role: 'EMPLOYEE',
        })
        .expect(201);

      expect(res.body.email).toBe('new@test.com');
      expect(res.body.firstName).toBe('New');
      expect(res.body.role).toBe('EMPLOYEE');
    });

    it('should reject duplicate email', async () => {
      await request(app.getHttpServer())
        .post('/api/employees')
        .set('Authorization', `Bearer ${admin.accessToken}`)
        .send({
          firstName: 'Dup',
          lastName: 'User',
          email: admin.email,
          password: 'duppass123',
        })
        .expect(409);
    });

    it('should reject creation by non-admin', async () => {
      const employee = await seedEmployeeUser(app);

      await request(app.getHttpServer())
        .post('/api/employees')
        .set('Authorization', `Bearer ${employee.accessToken}`)
        .send({
          firstName: 'Blocked',
          lastName: 'User',
          email: 'blocked@test.com',
          password: 'blocked123',
        })
        .expect(403);
    });

    it('should validate required fields', async () => {
      await request(app.getHttpServer())
        .post('/api/employees')
        .set('Authorization', `Bearer ${admin.accessToken}`)
        .send({ email: 'only-email@test.com' })
        .expect(400);
    });

    it('should validate email format', async () => {
      await request(app.getHttpServer())
        .post('/api/employees')
        .set('Authorization', `Bearer ${admin.accessToken}`)
        .send({
          firstName: 'Bad',
          lastName: 'Email',
          email: 'not-an-email',
          password: 'password123',
        })
        .expect(400);
    });
  });

  describe('PATCH /api/employees/:id', () => {
    it('should update employee as admin', async () => {
      const employee = await seedEmployeeUser(app);

      const res = await request(app.getHttpServer())
        .patch(`/api/employees/${employee.id}`)
        .set('Authorization', `Bearer ${admin.accessToken}`)
        .send({ firstName: 'Updated', department: 'QA' })
        .expect(200);

      expect(res.body.firstName).toBe('Updated');
      expect(res.body.department).toBe('QA');
    });

    it('should reject update by non-admin', async () => {
      const employee = await seedEmployeeUser(app);

      await request(app.getHttpServer())
        .patch(`/api/employees/${employee.id}`)
        .set('Authorization', `Bearer ${employee.accessToken}`)
        .send({ firstName: 'Hacked' })
        .expect(403);
    });

    it('should deactivate an employee', async () => {
      const employee = await seedEmployeeUser(app);

      const res = await request(app.getHttpServer())
        .patch(`/api/employees/${employee.id}`)
        .set('Authorization', `Bearer ${admin.accessToken}`)
        .send({ isActive: false })
        .expect(200);

      expect(res.body.isActive).toBe(false);
    });

    it('should promote employee to manager', async () => {
      const employee = await seedEmployeeUser(app);

      const res = await request(app.getHttpServer())
        .patch(`/api/employees/${employee.id}`)
        .set('Authorization', `Bearer ${admin.accessToken}`)
        .send({ isManager: true })
        .expect(200);

      expect(res.body.isManager).toBe(true);
    });
  });

  describe('DELETE /api/employees/:id', () => {
    it('should delete employee as admin', async () => {
      const employee = await seedEmployeeUser(app);

      await request(app.getHttpServer())
        .delete(`/api/employees/${employee.id}`)
        .set('Authorization', `Bearer ${admin.accessToken}`)
        .expect(200);

      // Verify employee is gone
      await request(app.getHttpServer())
        .get(`/api/employees/${employee.id}`)
        .set('Authorization', `Bearer ${admin.accessToken}`)
        .expect(404);
    });

    it('should reject deletion by non-admin', async () => {
      const employee = await seedEmployeeUser(app);

      await request(app.getHttpServer())
        .delete(`/api/employees/${employee.id}`)
        .set('Authorization', `Bearer ${employee.accessToken}`)
        .expect(403);
    });
  });
});
