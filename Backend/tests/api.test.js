const { test, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const jwt = require('jsonwebtoken');
const { startServices, client, register } = require('./helpers/services');

let services, server, call, owner, guest, roomId;

before(async () => {
  services = await startServices(1);
  server = http.createServer(require('../Src/app'));
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  call = client(`http://127.0.0.1:${server.address().port}`);
  owner = await register(call, 'owner');
  guest = await register(call, 'guest');
});

after(async () => {
  if (server) await new Promise((resolve) => server.close(resolve));
  if (services) await services.stop();
});

beforeEach(async () => {
  await services.redis.flushdb();
  const res = await call('POST', '/api/room/create', {
    token: owner.token,
    body: { roomName: 'Pairing', language: 'java' }
  });
  assert.equal(res.status, 201);
  roomId = res.body.room.roomId;
});

test('health responds', async () => {
  assert.equal((await call('GET', '/api/health')).status, 200);
});

test('register rejects missing fields and duplicate accounts', async () => {
  const missing = await call('POST', '/api/auth/register', { body: { username: 'x' } });
  assert.equal(missing.status, 400);
  const sameEmail = await call('POST', '/api/auth/register', {
    body: { username: 'other', name: 'o', email: 'owner@example.com', password: 'p' }
  });
  assert.equal(sameEmail.status, 422);
  const sameUsername = await call('POST', '/api/auth/register', {
    body: { username: 'owner', name: 'o', email: 'new@example.com', password: 'p' }
  });
  assert.equal(sameUsername.status, 422);
});

test('login accepts the right password only', async () => {
  const good = await call('POST', '/api/auth/login', { body: { email: 'owner@example.com', password: 'correct-horse' } });
  assert.equal(good.status, 200);
  assert.ok(good.body.token);
  const bad = await call('POST', '/api/auth/login', { body: { email: 'owner@example.com', password: 'wrong' } });
  assert.equal(bad.status, 422);
});

test('login rejects query operators in place of an email', async () => {
  const res = await call('POST', '/api/auth/login', { body: { email: { $ne: null }, password: 'correct-horse' } });
  assert.equal(res.status, 400);
});

test('login is limited to five attempts per window', async () => {
  const attempt = () => call('POST', '/api/auth/login', { body: { email: 'owner@example.com', password: 'wrong' } });
  for (let i = 0; i < 5; i++) assert.equal((await attempt()).status, 422);
  assert.equal((await attempt()).status, 429);
});

test('profile never includes the password hash', async () => {
  const res = await call('GET', '/api/auth/me', { token: owner.token });
  assert.equal(res.status, 200);
  assert.equal(res.body.user.username, 'owner');
  assert.equal('password' in res.body.user, false);
});

test('the login cookie authenticates and is hidden from scripts', async () => {
  const cookie = owner.res.headers.get('set-cookie');
  assert.match(cookie, /HttpOnly/i);
  assert.match(cookie, /SameSite=Lax/i);
  const res = await call('GET', '/api/auth/me', { headers: { Cookie: cookie.split(';')[0] } });
  assert.equal(res.status, 200);
});

test('a token signed with the old public fallback secret is refused', async () => {
  const saved = process.env.JWT_SECRET;
  const forged = jwt.sign({ userId: owner.id }, 'dev_secret_fallback');
  delete process.env.JWT_SECRET;
  try {
    assert.equal((await call('GET', '/api/auth/me', { token: forged })).status, 401);
  } finally {
    process.env.JWT_SECRET = saved;
  }
});

test('room routes require a login', async () => {
  assert.equal((await call('GET', `/api/room/${roomId}`)).status, 401);
  assert.equal((await call('POST', '/api/room/leave', { body: { roomId } })).status, 401);
});

test('room details are for members only', async () => {
  assert.equal((await call('GET', `/api/room/${roomId}`, { token: guest.token })).status, 403);
  assert.equal((await call('POST', '/api/room/join', { token: guest.token, body: { roomId } })).status, 200);
  const res = await call('GET', `/api/room/${roomId}`, { token: guest.token });
  assert.equal(res.status, 200);
  assert.deepEqual(res.body.room.members.map((m) => m.username).sort(), ['guest', 'owner']);
  assert.equal(JSON.stringify(res.body).includes('password'), false);
});

test('joining twice at once adds one membership', async () => {
  const join = () => call('POST', '/api/room/join', { token: guest.token, body: { roomId } });
  const results = await Promise.all([join(), join(), join()]);
  assert.deepEqual(results.map((r) => r.status), [200, 200, 200]);
  const res = await call('GET', `/api/room/${roomId}`, { token: guest.token });
  assert.equal(res.body.room.members.length, 2);
});

test('leaving removes access', async () => {
  await call('POST', '/api/room/join', { token: guest.token, body: { roomId } });
  assert.equal((await call('POST', '/api/room/leave', { token: guest.token, body: { roomId } })).status, 200);
  assert.equal((await call('GET', `/api/room/${roomId}`, { token: guest.token })).status, 403);
});

test('unknown and malformed rooms', async () => {
  const unknown = '00000000-0000-4000-8000-000000000000';
  assert.equal((await call('GET', `/api/room/${unknown}`, { token: owner.token })).status, 404);
  assert.equal((await call('POST', '/api/room/leave', { token: owner.token, body: { roomId: unknown } })).status, 404);
  assert.equal((await call('POST', '/api/room/leave', { token: owner.token, body: { roomId: { $ne: null } } })).status, 400);
});
