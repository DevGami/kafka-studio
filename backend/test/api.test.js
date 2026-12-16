// Runs against a real broker: `docker compose up -d --wait` first.
const test = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const { io: connect } = require('socket.io-client');
const { server, shutdown } = require('../server');
const { listTopics } = require('../kafka/admin');

const topic = `test-${Date.now()}`;
let base;

async function call(method, path, body) {
  const response = await fetch(base + path, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body && JSON.stringify(body),
  });
  return { status: response.status, body: await response.json() };
}

test('Kafka Studio API', async (t) => {
  try {
    await listTopics();
  } catch {
    await shutdown();
    return t.skip('Kafka is not running. Start it with: docker compose up -d --wait');
  }
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  base = `http://127.0.0.1:${server.address().port}`;
  const socket = connect(base);
  const received = [];
  socket.on('kafka-message', (m) => received.push(m));
  await once(socket, 'connect');

  const waitFor = async (count) => {
    for (let i = 0; i < 100 && received.length < count; i += 1) await new Promise((r) => setTimeout(r, 100));
  };

  await t.test('creates a topic once', async () => {
    assert.equal((await call('POST', '/api/topics', { topic, partitions: 3 })).status, 201);
    assert.equal((await call('POST', '/api/topics', { topic, partitions: 3 })).status, 409);
    const { topics } = (await call('GET', '/api/topics')).body;
    assert.deepEqual(topics.find((x) => x.name === topic).partitions.map((p) => p.id), [0, 1, 2]);
  });

  await t.test('refuses bad requests', async () => {
    assert.equal((await call('POST', '/api/topics', { topic: 'a b' })).status, 400);
    assert.equal((await call('POST', '/api/topics')).status, 400);
    assert.equal((await call('POST', '/api/produce', { topic: 'missing-topic', message: 'x' })).status, 404);
    assert.equal((await call('POST', '/api/produce', { topic, message: 'x', partition: 9 })).status, 400);
    assert.equal((await call('POST', '/api/consumers/start', { groupId: 'g', topics: ['missing-topic'] })).status, 404);
    assert.equal((await call('POST', '/api/consumers/stop', { groupId: 'nobody' })).status, 404);
    assert.equal((await call('GET', '/api/nope')).status, 404);
  });

  await t.test('starts a group once, even when asked twice at the same moment', async () => {
    const start = () => call('POST', '/api/consumers/start', { groupId: `${topic}-a`, topics: [topic] });
    const statuses = (await Promise.all([start(), start()])).map((r) => r.status).sort();
    assert.deepEqual(statuses, [201, 409]);
    assert.equal((await call('POST', '/api/consumers/start', { groupId: `${topic}-b`, topics: [topic] })).status, 201);
  });

  await t.test('every group gets every message, and a key keeps its partition', async () => {
    for (let i = 0; i < 5; i += 1) {
      assert.equal((await call('POST', '/api/produce', { topic, key: 'user-99', message: `m${i}` })).status, 201);
    }
    await waitFor(10);
    assert.equal(received.length, 10);
    assert.equal(new Set(received.map((m) => m.partition)).size, 1);
    const fromA = received.filter((m) => m.groupId === `${topic}-a`);
    assert.deepEqual(fromA.map((m) => m.value), ['m0', 'm1', 'm2', 'm3', 'm4']);
  });

  await t.test('messages without a key are spread over all partitions', async () => {
    const used = new Set();
    for (let i = 0; i < 6; i += 1) used.add((await call('POST', '/api/produce', { topic, message: 'x' })).body.partition);
    assert.equal(used.size, 3);
  });

  await t.test('a topic in use cannot be deleted until its groups stop', async () => {
    assert.equal((await call('DELETE', `/api/topics/${topic}`)).status, 409);
    for (const g of ['a', 'b']) {
      assert.equal((await call('POST', '/api/consumers/stop', { groupId: `${topic}-${g}` })).status, 200);
    }
    assert.equal((await call('DELETE', `/api/topics/${topic}`)).status, 200);
    assert.equal((await call('DELETE', `/api/topics/${topic}`)).status, 404);
  });

  await t.test('publishing still works after a used topic was deleted', async () => {
    const next = `${topic}-next`;
    await call('POST', '/api/topics', { topic: next, partitions: 1 });
    assert.equal((await call('POST', '/api/produce', { topic: next, message: 'x' })).status, 201);
  });

  await t.test('reset clears this project\'s own broker', async () => {
    assert.equal((await call('POST', '/api/topics', { topic: `${topic}-r` })).status, 201);
    assert.equal((await call('POST', '/api/reset')).status, 200);
    assert.deepEqual((await call('GET', '/api/topics')).body.topics, []);
  });

  socket.disconnect();
  await shutdown();
});
