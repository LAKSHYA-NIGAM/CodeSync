const { test, before, after, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { io: connect } = require('socket.io-client');
const { startServices, client, register } = require('./helpers/services');

let services, server, io, call, url, owner, guest, stranger, roomId;
let open = [];

before(async () => {
  services = await startServices(2);
  const app = require('../Src/app');
  const { attachSockets } = require('../Src/socket');
  server = http.createServer(app);
  io = attachSockets(server, app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  url = `http://127.0.0.1:${server.address().port}`;
  call = client(url);
  owner = await register(call, 'owner');
  guest = await register(call, 'guest');
  stranger = await register(call, 'stranger');
});

after(async () => {
  if (io) await io.close();
  if (services) await services.stop();
});

beforeEach(async () => {
  const res = await call('POST', '/api/room/create', {
    token: owner.token,
    body: { roomName: 'Pairing', language: 'java' }
  });
  roomId = res.body.room.roomId;
  await call('POST', '/api/room/join', { token: guest.token, body: { roomId } });
});

afterEach(() => {
  open.forEach((socket) => socket.disconnect());
  open = [];
});

function dial(token) {
  return new Promise((resolve, reject) => {
    const socket = connect(url, { auth: { token }, transports: ['websocket'], reconnection: false, forceNew: true });
    open.push(socket);
    socket.on('connect', () => resolve(socket));
    socket.on('connect_error', reject);
  });
}

const ask = (socket, event, payload) => socket.timeout(2000).emitWithAck(event, payload);

function record(socket, event) {
  const seen = [];
  socket.on(event, (value) => seen.push(value));
  return seen;
}

const nextOf = (socket, event) => new Promise((resolve) => socket.once(event, resolve));

test('a connection without a valid token is refused', async () => {
  await assert.rejects(dial(undefined), /Authentication token required/);
  await assert.rejects(dial('nonsense'), /Invalid or expired token/);
});

test('members exchange code and chat', async () => {
  const a = await dial(owner.token);
  const b = await dial(guest.token);
  assert.deepEqual(await ask(a, 'join-room', roomId), { ok: true });
  assert.deepEqual(await ask(b, 'join-room', roomId), { ok: true });

  const code = nextOf(b, 'code-change');
  assert.deepEqual(await ask(a, 'code-change', { roomId, code: 'int x = 1;' }), { ok: true });
  assert.equal(await code, 'int x = 1;');

  const chat = nextOf(a, 'receive-message');
  await ask(b, 'send-message', { roomId, message: 'hi' });
  assert.deepEqual(await chat, { username: 'guest', message: 'hi' });
});

test('a non-member can neither listen nor send', async () => {
  const member = await dial(owner.token);
  const outsider = await dial(stranger.token);
  await ask(member, 'join-room', roomId);
  const heardByMember = record(member, 'code-change');
  const heardByOutsider = record(outsider, 'code-change');

  assert.equal((await ask(outsider, 'join-room', roomId)).ok, false);
  assert.equal((await ask(outsider, 'code-change', { roomId, code: 'injected' })).ok, false);
  assert.equal((await ask(outsider, 'send-message', { roomId, message: 'spam' })).ok, false);
  await ask(member, 'code-change', { roomId, code: 'private' });
  await new Promise((resolve) => setTimeout(resolve, 100));

  assert.deepEqual(heardByMember, []);
  assert.deepEqual(heardByOutsider, []);
});

test('leaving over HTTP cuts off a connected socket', async () => {
  const a = await dial(owner.token);
  const b = await dial(guest.token);
  await ask(a, 'join-room', roomId);
  await ask(b, 'join-room', roomId);
  const heard = record(b, 'code-change');

  await call('POST', '/api/room/leave', { token: guest.token, body: { roomId } });
  await ask(a, 'code-change', { roomId, code: 'after leaving' });
  await new Promise((resolve) => setTimeout(resolve, 100));

  assert.deepEqual(heard, []);
  assert.equal((await ask(b, 'code-change', { roomId, code: 'x' })).ok, false);
});

test('malformed events are rejected and the server keeps running', async () => {
  const socket = await dial(owner.token);
  await ask(socket, 'join-room', roomId);
  for (const payload of [null, 'text', {}, { roomId }, { roomId: { $ne: null }, code: 1 }]) {
    assert.equal((await ask(socket, 'code-change', payload)).ok, false);
    assert.equal((await ask(socket, 'send-message', payload)).ok, false);
  }
  socket.emit('code-change');
  assert.equal((await ask(socket, 'join-room', { $ne: null })).ok, false);
  assert.equal((await call('GET', '/api/health')).status, 200);
});
