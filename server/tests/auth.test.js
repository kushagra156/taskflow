const { app, prisma, request, resetDb } = require('./helpers');

beforeAll(resetDb);
afterAll(() => prisma.$disconnect());

const creds = { email: 'kush@test.dev', name: 'Kush', password: 'password123' };

describe('auth', () => {
  let tokens;

  test('registers a user and never returns the password', async () => {
    const res = await request(app).post('/api/auth/register').send(creds);
    expect(res.status).toBe(201);
    expect(res.body.accessToken).toBeDefined();
    expect(res.body.user.password).toBeUndefined();
  });

  test('rejects duplicate email', async () => {
    const res = await request(app).post('/api/auth/register').send(creds);
    expect(res.status).toBe(409);
  });

  test('validates input', async () => {
    const res = await request(app).post('/api/auth/register').send({ email: 'bad', name: '', password: '1' });
    expect(res.status).toBe(400);
  });

  test('logs in with the right password only', async () => {
    const bad = await request(app).post('/api/auth/login').send({ email: creds.email, password: 'wrongpass1' });
    expect(bad.status).toBe(401);
    const ok = await request(app).post('/api/auth/login').send({ email: creds.email, password: creds.password });
    expect(ok.status).toBe(200);
    tokens = ok.body;
  });

  test('protects routes without a token', async () => {
    const res = await request(app).get('/api/boards');
    expect(res.status).toBe(401);
  });

  test('refresh token rotates and cannot be reused', async () => {
    const first = await request(app).post('/api/auth/refresh').send({ refreshToken: tokens.refreshToken });
    expect(first.status).toBe(200);
    expect(first.body.refreshToken).not.toBe(tokens.refreshToken);
    const reuse = await request(app).post('/api/auth/refresh').send({ refreshToken: tokens.refreshToken });
    expect(reuse.status).toBe(401);
  });
});
