import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { AppModule } from '../../src/app.module';
import { SeedService } from '../../src/seed/seed.service';
import { DataSource } from 'typeorm';
import request from 'supertest';
import * as bcrypt from 'bcrypt';

// Set test environment variables before any NestJS module loads
// DB_HOST and DB_PORT are set by global-setup.ts (Testcontainers)
process.env.DB_HOST = process.env.TEST_DB_HOST || process.env.DB_HOST || 'localhost';
process.env.DB_PORT = process.env.TEST_DB_PORT || process.env.DB_PORT || '5433';
process.env.DB_USERNAME = process.env.DB_USERNAME || 'postgres';
process.env.DB_PASSWORD = process.env.DB_PASSWORD || 'postgres';
process.env.DB_NAME = process.env.DB_NAME || 'iobios_test_db';
process.env.JWT_SECRET = 'e2e-test-secret';
process.env.JWT_EXPIRES_IN = '1h';
process.env.NODE_ENV = 'test';

export async function createTestApp(): Promise<INestApplication> {
  const moduleFixture: TestingModule = await Test.createTestingModule({
    imports: [AppModule],
  })
    .overrideProvider(SeedService)
    .useValue({ onModuleInit: () => {} })
    .compile();

  const app = moduleFixture.createNestApplication();
  app.setGlobalPrefix('api');
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
  await app.init();
  return app;
}

export async function cleanDatabase(app: INestApplication): Promise<void> {
  const dataSource = app.get(DataSource);
  const entities = dataSource.entityMetadatas;

  // Disable FK checks, truncate all, re-enable
  for (const entity of entities) {
    await dataSource.query(`TRUNCATE TABLE "${entity.tableName}" CASCADE`);
  }
}

export interface TestUser {
  id: string;
  email: string;
  password: string;
  accessToken: string;
}

export async function seedAdminUser(app: INestApplication): Promise<TestUser> {
  const dataSource = app.get(DataSource);
  const hashedPassword = await bcrypt.hash('admin123', 10);
  const result = await dataSource.query(
    `INSERT INTO "employees" ("firstName", "lastName", "email", "password", "role", "isManager", "department", "position", "isActive", "vacationDaysUsed", "vacationDaysYear")
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11) RETURNING id`,
    ['Admin', 'Test', 'admin@test.com', hashedPassword, 'ADMIN', true, 'Management', 'Admin', true, 0, new Date().getFullYear()],
  );

  const token = await loginAs(app, 'admin@test.com', 'admin123');
  return { id: result[0].id, email: 'admin@test.com', password: 'admin123', accessToken: token };
}

export async function seedEmployeeUser(
  app: INestApplication,
  overrides: { email?: string; managerId?: string; isManager?: boolean } = {},
): Promise<TestUser> {
  const dataSource = app.get(DataSource);
  const email = overrides.email || 'employee@test.com';
  const password = 'employee123';
  const hashedPassword = await bcrypt.hash(password, 10);
  const result = await dataSource.query(
    `INSERT INTO "employees" ("firstName", "lastName", "email", "password", "role", "isManager", "department", "position", "isActive", "managerId", "vacationDaysUsed", "vacationDaysYear")
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12) RETURNING id`,
    ['Test', 'Employee', email, hashedPassword, 'EMPLOYEE', overrides.isManager || false, 'Dev', 'Developer', true, overrides.managerId || null, 0, new Date().getFullYear()],
  );

  const token = await loginAs(app, email, password);
  return { id: result[0].id, email, password, accessToken: token };
}

export async function loginAs(app: INestApplication, email: string, password: string): Promise<string> {
  const res = await request(app.getHttpServer())
    .post('/api/auth/login')
    .send({ email, password })
    .expect(201);

  return res.body.accessToken;
}

export async function createProjectViaApi(
  app: INestApplication,
  token: string,
  ownerId: string,
  overrides: Record<string, any> = {},
): Promise<any> {
  const res = await request(app.getHttpServer())
    .post('/api/projects')
    .set('Authorization', `Bearer ${token}`)
    .send({
      name: overrides.name || 'Test Project',
      ownerId,
      description: overrides.description || 'E2E test project',
      ...overrides,
    })
    .expect(201);

  return res.body;
}
