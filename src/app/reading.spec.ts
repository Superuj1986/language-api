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
describe('Reading pilot', () => {
  let app: INestApplication;
  let owner: PrismaClient;
  const ids: string[] = [];
  let testId: string;
  async function session(role: 'EDITOR' | 'LEARNER') {
    const user = await owner.user.create({
      data: {
        username: 'Reader',
        email: randomUUID() + '@example.test',
        role,
        passwordHash: 'disabled',
      },
    });
    ids.push(user.id);
    const raw = token();
    await owner.session.create({
      data: {
        digest: digest(raw),
        userId: user.id,
        expiresAt: new Date(Date.now() + 60000),
      },
    });
    return 'language_sid=' + raw;
  }
  beforeAll(async () => {
    process.env.DATABASE_URL = testUrl('.env.test', 'app');
    owner = new PrismaClient({
      datasourceUrl: testUrl('.env.test.migrate', 'owner'),
    });
    const module = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = module.createNestApplication();
    configureApp(app);
    await app.init();
  });
  afterAll(async () => {
    await app?.close();
    await owner.user.deleteMany({ where: { id: { in: ids } } });
    if (testId) await owner.readingTest.delete({ where: { id: testId } });
    await owner.$disconnect();
  });
  it('protects solutions, serializes saves and pins reviews across publication', async () => {
    const api = request(app.getHttpServer());
    const editor = await session('EDITOR'),
      learner = await session('LEARNER');
    const draft = JSON.parse(readFileSync('prisma/reading.json', 'utf8'));
    const post = (path: string, body: object, cookie = learner) =>
      api.post(path).set('Cookie', cookie).send(body);
    const get = (path: string, cookie = learner) =>
      api.get(path).set('Cookie', cookie);
    await api.get('/attempts').expect(401);
    await post('/tests/drafts', draft).expect(403);
    await post('/tests/drafts', { ...draft, questions: [null] }, editor).expect(
      400,
    );
    const created = await post(
      '/tests/drafts',
      { ...draft, passage: 'missing evidence' },
      editor,
    ).expect(201);
    testId = created.body.data.id;
    const url = '/tests/drafts/' + testId;
    await get(url).expect(403);
    await post(url + '/publish', { version: 1 }, editor).expect(400);
    await post('/attempts', { testId }).expect(404);
    await post(url, { version: 1, draft }, editor).expect(201);
    await post(url + '/publish', { version: 2 }, editor).expect(201);
    const catalog = await api.get('/tests').expect(200);
    expect(catalog.text).not.toContain('explanation');
    const start = () => post('/attempts', { testId }).expect(201);
    const run = (await start()).body.data.id;
    expect((await start()).body.data.id).toBe(run);
    const path = '/attempts/' + run;
    const initial = await get(path).expect(200);
    expect(initial.text).not.toMatch(/"correct"|"evidence"|"explanation"/);
    await get(path, editor).expect(404);
    const questionId = initial.body.data.passages[0].questions[0].id;
    const answer = { questionId, choice: 1, version: 0 };
    await post(path + '/answers', answer, editor).expect(404);
    await post(path + '/answers', { ...answer, choice: 5 }).expect(400);
    await post(path + '/answers', answer).expect(201);
    await post(path + '/answers', answer).expect(409);
    expect((await get(path)).body.data.passages[0].questions[0].choice).toBe(1);
    await post(path + '/submit', { version: 0 }).expect(409);
    const submit = () => post(path + '/submit', { version: 1 }).expect(201);
    const [a, b] = await Promise.all([submit(), submit()]);
    expect(a.body.data.score).toBe(1);
    expect(a.body.data).toEqual(b.body.data);
    await post(path + '/answers', { ...answer, version: 2 }).expect(409);
    draft.questions[0].correct = 0;
    await post(url, { version: 2, draft }, editor).expect(201);
    await post(url + '/publish', { version: 3 }, editor).expect(201);
    expect((await get(path)).body.data.passages[0].questions[0].correct).toBe(
      1,
    );
    expect((await start()).body.data.id).not.toBe(run);
  }, 20000);
});
