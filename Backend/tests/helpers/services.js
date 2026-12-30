const { MongoMemoryServer } = require('mongodb-memory-server');

/**
 * Points the application at a throwaway MongoDB and one Redis database, then loads it.
 * Each test file uses its own Redis database number, because files run in parallel.
 */
async function startServices(redisDb) {
  const mongo = await MongoMemoryServer.create();
  const redisBase = process.env.TEST_REDIS_URL || 'redis://127.0.0.1:6380';
  process.env.MONGO_URI = mongo.getUri('codesync_test');
  process.env.REDIS_URL = `${redisBase}/${redisDb}`;
  process.env.JWT_SECRET = 'test-only-secret';

  const mongoose = require('mongoose');
  const redis = require('../../Src/DB/redis');
  await mongoose.connect(process.env.MONGO_URI);
  await redis.flushdb();

  return {
    redis,
    async stop() {
      await mongoose.disconnect();
      redis.disconnect();
      await mongo.stop();
    }
  };
}

function client(baseUrl) {
  return async function call(method, path, { token, body, headers } = {}) {
    const response = await fetch(baseUrl + path, {
      method,
      headers: {
        ...(body ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...headers
      },
      body: body ? JSON.stringify(body) : undefined
    });
    return { status: response.status, headers: response.headers, body: await response.json() };
  };
}

async function register(call, username) {
  const res = await call('POST', '/api/auth/register', {
    body: { username, name: username, email: `${username}@example.com`, password: 'correct-horse' }
  });
  return { token: res.body.token, id: res.body.user.id, res };
}

module.exports = { startServices, client, register };
