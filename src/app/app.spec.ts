import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from './app.module';
import { configureApp } from './configure-app';
import { PrismaClient } from '@prisma/client';
import { parseEnv } from 'node:util';
import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { digest, token } from '../modules/auth/credentials';

function testUrl(file: string, role: string) {
  const url = new URL(parseEnv(readFileSync(file, 'utf8')).DATABASE_URL!);
  if (
    url.pathname !== '/language_test' ||
    url.username !== 'language_test_' + role ||
    !['localhost', '127.0.0.1'].includes(url.hostname)
  )
    throw Error('Expected isolated local test database');
  return url.href;
}
describe('PostgreSQL accounts', () => {
  let app: INestApplication;
  let owner: PrismaClient;
  const email = randomUUID() + '@example.test';
  const credentials = { email, password: token() };
  const signup = { ...credentials, username: 'Practice' };
  const login = async () => {
    const response = await request(app.getHttpServer())
      .post('/auth/login')
      .send(credentials)
      .expect(200);
    expect(response.body.data).not.toHaveProperty('passwordHash');
    expect(response.headers['set-cookie'][0]).toContain('HttpOnly');
    return response.headers['set-cookie'][0].split(';')[0];
  };
  async function boot() {
    const module = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = module.createNestApplication();
    configureApp(app);
    await app.init();
  }
  beforeAll(async () => {
    process.env.DATABASE_URL = testUrl('.env.test', 'app');
    owner = new PrismaClient({
      datasourceUrl: testUrl('.env.test.migrate', 'owner'),
    });
    await boot();
  });
  afterAll(async () => {
    await app?.close();
    if (owner) {
      await owner.user.deleteMany({ where: { email } });
      await owner.$disconnect();
    }
  });
  it('serves health and rejects missing credentials', async () => {
    const api = request(app.getHttpServer());
    await api
      .get('/health')
      .expect(200, {
        statusCode: 200,
        message: 'Request successful',
        data: { status: 'ok' },
      });
    await api.get('/user').set('role', 'admin').expect(401);
  });
  it('keeps learner accounts and sessions across restarts and enforces database roles', async () => {
    const api = request(app.getHttpServer());
    await api
      .post('/auth/signup')
      .send({ ...signup, role: 'ADMIN' })
      .expect(400);
    const created = await api.post('/auth/signup').send(signup).expect(201);
    expect(created.body.data.role).toBe('LEARNER');
    expect(created.body.data).not.toHaveProperty('passwordHash');
    await api
      .post('/auth/signup')
      .send({ ...signup, email: email.toUpperCase() })
      .expect(409);
    await api
      .post('/auth/login')
      .send({ ...credentials, password: token() })
      .expect(401);
    const cookie = await login();
    await app.close();
    await boot();
    const restarted = request(app.getHttpServer());
    await restarted.get('/auth/me').set('Cookie', cookie).expect(200);
    await restarted
      .get('/user')
      .set('role', 'admin')
      .set('Cookie', cookie)
      .expect(403);
    await owner.user.update({ where: { email }, data: { role: 'ADMIN' } });
    const list = await restarted
      .get('/user')
      .query({ q: email, page: 1 })
      .set('Cookie', cookie)
      .expect(200);
    expect(list.body.data.total).toBe(1);
    expect(list.body.data.items[0]).not.toHaveProperty('passwordHash');
    await restarted.get('/user?page=0').set('Cookie', cookie).expect(400);
    await restarted
      .post('/auth/logout')
      .send({})
      .set('Cookie', cookie)
      .expect(200);
    await restarted.get('/auth/me').set('Cookie', cookie).expect(401);
    const active = await login();
    const reset = token();
    const userId = created.body.data.id;
    await owner.passwordReset.create({
      data: {
        userId,
        digest: digest(reset),
        expiresAt: new Date(Date.now() + 60000),
      },
    });
    const payload = { token: reset, password: token() };
    await restarted.post('/auth/reset').send(payload).expect(200);
    await restarted.post('/auth/reset').send(payload).expect(400);
    await restarted.get('/auth/me').set('Cookie', active).expect(401);
    await restarted.post('/auth/login').send(credentials).expect(401);
    const updated = await restarted
      .post('/auth/login')
      .send({ email, password: payload.password })
      .expect(200);
    await owner.session.updateMany({
      where: { userId },
      data: { expiresAt: new Date(0) },
    });
    await restarted
      .get('/auth/me')
      .set('Cookie', updated.headers['set-cookie'][0].split(';')[0])
      .expect(401);
  }, 30000);
});
