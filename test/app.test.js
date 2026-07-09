const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const net = require('node:net');
const app = require('../src/app');

test('GET /health returns ok', async () => {
  const response = await request(app).get('/health').expect(200);

  assert.deepEqual(response.body, { status: 'ok' });
});

test('POST /api/dns resolves localhost records', async () => {
  const response = await request(app)
    .post('/api/dns')
    .send({ host: 'localhost', type: 'A' })
    .expect(200);

  assert.equal(response.body.host, 'localhost');
  assert.equal(response.body.type, 'A');
  assert.ok(Array.isArray(response.body.records));
});

test('POST /api/socket reports an open TCP socket', async () => {
  const server = net.createServer();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));

  try {
    const { port } = server.address();
    const response = await request(app)
      .post('/api/socket')
      .send({ host: '127.0.0.1', port, timeoutMs: 1000 })
      .expect(200);

    assert.equal(response.body.reachable, true);
    assert.equal(response.body.status, 'open');
  } finally {
    await new Promise((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
  }
});

test('validation rejects command injection characters', async () => {
  const response = await request(app)
    .post('/api/ping')
    .send({ host: 'localhost;whoami' })
    .expect(400);

  assert.match(response.body.error, /invalid characters/);
});

test('validation requires a valid socket port', async () => {
  const response = await request(app)
    .post('/api/socket')
    .send({ host: 'localhost', port: 70000 })
    .expect(400);

  assert.match(response.body.error, /port must be an integer/);
});
