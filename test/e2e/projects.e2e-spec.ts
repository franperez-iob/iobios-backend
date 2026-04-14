import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createTestApp, cleanDatabase, seedAdminUser, seedEmployeeUser, createProjectViaApi, TestUser } from './test-setup';

describe('Projects (e2e)', () => {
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

  describe('POST /api/projects', () => {
    it('should create a project as admin', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/projects')
        .set('Authorization', `Bearer ${admin.accessToken}`)
        .send({
          name: 'New Project',
          description: 'A test project',
          client: 'Test Client',
          color: '#FF5733',
          ownerId: admin.id,
        })
        .expect(201);

      expect(res.body.name).toBe('New Project');
      expect(res.body.client).toBe('Test Client');
      expect(res.body.color).toBe('#FF5733');
      expect(res.body.isActive).toBe(true);
    });

    it('should reject creation by non-admin', async () => {
      const employee = await seedEmployeeUser(app);

      await request(app.getHttpServer())
        .post('/api/projects')
        .set('Authorization', `Bearer ${employee.accessToken}`)
        .send({
          name: 'Blocked Project',
          ownerId: employee.id,
        })
        .expect(403);
    });

    it('should validate required fields', async () => {
      await request(app.getHttpServer())
        .post('/api/projects')
        .set('Authorization', `Bearer ${admin.accessToken}`)
        .send({ description: 'Missing name' })
        .expect(400);
    });

    it('should validate color format', async () => {
      await request(app.getHttpServer())
        .post('/api/projects')
        .set('Authorization', `Bearer ${admin.accessToken}`)
        .send({
          name: 'Bad Color',
          ownerId: admin.id,
          color: 'not-a-color',
        })
        .expect(400);
    });

    it('should create project with member ids', async () => {
      const employee = await seedEmployeeUser(app);

      const res = await request(app.getHttpServer())
        .post('/api/projects')
        .set('Authorization', `Bearer ${admin.accessToken}`)
        .send({
          name: 'Team Project',
          ownerId: admin.id,
          memberIds: [employee.id],
        })
        .expect(201);

      expect(res.body.name).toBe('Team Project');
    });
  });

  describe('GET /api/projects', () => {
    it('should list projects', async () => {
      await createProjectViaApi(app, admin.accessToken, admin.id);

      const res = await request(app.getHttpServer())
        .get('/api/projects')
        .set('Authorization', `Bearer ${admin.accessToken}`)
        .expect(200);

      expect(Array.isArray(res.body)).toBe(true);
      expect(res.body.length).toBeGreaterThanOrEqual(1);
    });

    it('should reject unauthenticated request', async () => {
      await request(app.getHttpServer())
        .get('/api/projects')
        .expect(401);
    });
  });

  describe('GET /api/projects/:id', () => {
    it('should get a single project', async () => {
      const project = await createProjectViaApi(app, admin.accessToken, admin.id);

      const res = await request(app.getHttpServer())
        .get(`/api/projects/${project.id}`)
        .set('Authorization', `Bearer ${admin.accessToken}`)
        .expect(200);

      expect(res.body.id).toBe(project.id);
      expect(res.body.name).toBe('Test Project');
    });
  });

  describe('PATCH /api/projects/:id', () => {
    it('should update project as admin', async () => {
      const project = await createProjectViaApi(app, admin.accessToken, admin.id);

      const res = await request(app.getHttpServer())
        .patch(`/api/projects/${project.id}`)
        .set('Authorization', `Bearer ${admin.accessToken}`)
        .send({ name: 'Updated Name', client: 'New Client' })
        .expect(200);

      expect(res.body.name).toBe('Updated Name');
      expect(res.body.client).toBe('New Client');
    });

    it('should deactivate a project', async () => {
      const project = await createProjectViaApi(app, admin.accessToken, admin.id);

      const res = await request(app.getHttpServer())
        .patch(`/api/projects/${project.id}`)
        .set('Authorization', `Bearer ${admin.accessToken}`)
        .send({ isActive: false })
        .expect(200);

      expect(res.body.isActive).toBe(false);
    });

    it('should reject update by non-admin', async () => {
      const employee = await seedEmployeeUser(app);
      const project = await createProjectViaApi(app, admin.accessToken, admin.id);

      await request(app.getHttpServer())
        .patch(`/api/projects/${project.id}`)
        .set('Authorization', `Bearer ${employee.accessToken}`)
        .send({ name: 'Hacked' })
        .expect(403);
    });
  });

  describe('PUT /api/projects/:id/members', () => {
    it('should set project members', async () => {
      const employee = await seedEmployeeUser(app);
      const project = await createProjectViaApi(app, admin.accessToken, admin.id);

      await request(app.getHttpServer())
        .put(`/api/projects/${project.id}/members`)
        .set('Authorization', `Bearer ${admin.accessToken}`)
        .send({ memberIds: [employee.id, admin.id] })
        .expect(200);

      // Verify members
      const membersRes = await request(app.getHttpServer())
        .get(`/api/projects/${project.id}/members`)
        .set('Authorization', `Bearer ${admin.accessToken}`)
        .expect(200);

      expect(Array.isArray(membersRes.body)).toBe(true);
      expect(membersRes.body.length).toBe(2);
    });

    it('should replace existing members', async () => {
      const employee = await seedEmployeeUser(app);
      const project = await createProjectViaApi(app, admin.accessToken, admin.id);

      // Set initial members
      await request(app.getHttpServer())
        .put(`/api/projects/${project.id}/members`)
        .set('Authorization', `Bearer ${admin.accessToken}`)
        .send({ memberIds: [admin.id, employee.id] })
        .expect(200);

      // Replace with just one member
      await request(app.getHttpServer())
        .put(`/api/projects/${project.id}/members`)
        .set('Authorization', `Bearer ${admin.accessToken}`)
        .send({ memberIds: [employee.id] })
        .expect(200);

      const membersRes = await request(app.getHttpServer())
        .get(`/api/projects/${project.id}/members`)
        .set('Authorization', `Bearer ${admin.accessToken}`)
        .expect(200);

      expect(membersRes.body.length).toBe(1);
    });
  });

  describe('DELETE /api/projects/:id', () => {
    it('should delete project as admin', async () => {
      const project = await createProjectViaApi(app, admin.accessToken, admin.id);

      await request(app.getHttpServer())
        .delete(`/api/projects/${project.id}`)
        .set('Authorization', `Bearer ${admin.accessToken}`)
        .expect(200);
    });

    it('should reject deletion by non-admin', async () => {
      const employee = await seedEmployeeUser(app);
      const project = await createProjectViaApi(app, admin.accessToken, admin.id);

      await request(app.getHttpServer())
        .delete(`/api/projects/${project.id}`)
        .set('Authorization', `Bearer ${employee.accessToken}`)
        .expect(403);
    });
  });
});
