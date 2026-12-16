const test = require('node:test');
const assert = require('node:assert/strict');
const check = require('../validation');
const { HttpError, toHttpError } = require('../errors');

const rejects = (fn, values) => {
  for (const value of values) assert.throws(() => fn(value), HttpError, `${JSON.stringify(value)} should be rejected`);
};

test('topic names follow Kafka rules', () => {
  assert.equal(check.topicName(' orders.v1_a-b '), 'orders.v1_a-b');
  rejects(check.topicName, ['', '..', '.', 'a b', 'a/b', '__consumer_offsets', 'x'.repeat(250), null, {}, 5]);
});

test('partition counts and numbers are bounded', () => {
  assert.equal(check.partitionCount(), 1);
  assert.equal(check.partitionCount('3'), 3);
  rejects(check.partitionCount, [0, -1, 1.5, 13, 'abc', Infinity]);
  assert.equal(check.partition(''), null);
  assert.equal(check.partition(0), 0);
  rejects(check.partition, [-1, 1.5, 'x']);
});

test('messages and keys', () => {
  assert.equal(check.messageValue({ a: 1 }), '{"a":1}');
  assert.equal(check.messageKey('  '), null);
  rejects(check.messageValue, ['', '  ', null, undefined]);
  rejects(check.messageKey, [5, {}]);
});

test('reset is off for any other broker unless allowed', () => {
  const load = (env) => {
    const saved = { ...process.env };
    Object.assign(process.env, env);
    delete require.cache[require.resolve('../config')];
    const { allowReset } = require('../config');
    process.env = saved;
    return allowReset;
  };
  assert.equal(load({ KAFKA_BROKERS: 'localhost:9092' }), false);
  assert.equal(load({ KAFKA_BROKERS: 'localhost:9094' }), true);
  assert.equal(load({ KAFKA_BROKERS: 'kafka.example.com:9092', ALLOW_RESET: 'true' }), true);
});

test('unexpected errors never reach the client word for word', () => {
  assert.equal(toHttpError(new Error('secret path /etc')).message.includes('secret'), false);
  assert.equal(toHttpError(Object.assign(new Error('x'), { type: 'UNKNOWN_TOPIC_OR_PARTITION' })).status, 404);
  assert.equal(toHttpError(Object.assign(new Error('x'), { name: 'KafkaJSNumberOfRetriesExceeded' })).status, 503);
});
