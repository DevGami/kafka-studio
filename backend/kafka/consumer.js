const { kafka } = require('./client');
const { HttpError } = require('../errors');

// groupId -> { consumer, topics, subscribedAt, messageCount }
const groups = new Map();

function listConsumers() {
  return [...groups].map(([groupId, { topics, subscribedAt, messageCount }]) => ({
    groupId, topics, subscribedAt, messageCount,
  }));
}

const REVIVE_ATTEMPTS = 10;
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms).unref());

async function startConsumer(groupId, topics, io) {
  if (groups.has(groupId)) throw new HttpError(409, `Consumer group "${groupId}" is already active.`);

  const group = { consumer: null, topics, subscribedAt: new Date().toISOString(), messageCount: 0 };
  groups.set(groupId, group); // reserved before the first await, so a double click cannot start it twice
  try {
    await connect(groupId, group, io);
  } catch (error) {
    groups.delete(groupId);
    throw error;
  }
  io.emit('consumer-update', listConsumers());
}

/** Joins the group and resolves once it is ready to receive messages. */
async function connect(groupId, group, io) {
  const consumer = kafka.consumer({ groupId, allowAutoTopicCreation: false });
  group.consumer = consumer;
  let ready = false;

  // KafkaJS restarts itself after temporary errors, but gives up on some that also pass,
  // such as a restarting broker that has no group coordinator yet.
  consumer.on(consumer.events.CRASH, ({ payload }) => {
    if (ready && !payload.restart) revive(groupId, group, io, payload.error);
  });

  try {
    const joined = new Promise((resolve) => consumer.on(consumer.events.GROUP_JOIN, resolve));
    await consumer.connect();
    await consumer.subscribe({ topics: group.topics, fromBeginning: false });
    await consumer.run({
      eachMessage: async ({ topic, partition, message }) => {
        group.messageCount += 1;
        io.emit('kafka-message', {
          groupId,
          topic,
          partition,
          key: message.key?.toString() ?? '',
          value: message.value?.toString() ?? '',
          offset: message.offset,
          timestamp: new Date().toISOString(),
        });
      },
    });
    // Until the group has joined, new messages would be missed, so don't report success yet.
    await Promise.race([joined, timeout(15_000)]);
    ready = true;
  } catch (error) {
    await consumer.disconnect().catch(() => {});
    throw error;
  }
}

/** Reconnects with the same group ID, so Kafka resumes from the last committed offset. */
async function revive(groupId, group, io, cause) {
  console.error(`Consumer group "${groupId}" crashed, reconnecting:`, cause.message);
  for (let attempt = 1; attempt <= REVIVE_ATTEMPTS; attempt += 1) {
    await wait(Math.min(1000 * 2 ** attempt, 15_000));
    if (groups.get(groupId) !== group) return; // stopped in the meantime
    try {
      await connect(groupId, group, io);
      if (groups.get(groupId) !== group) await group.consumer.disconnect();
      else console.log(`Consumer group "${groupId}" reconnected.`);
      return;
    } catch (error) {
      console.error(`Consumer group "${groupId}", attempt ${attempt}:`, error.message);
    }
  }
  if (groups.get(groupId) !== group) return;
  groups.delete(groupId);
  io.emit('consumer-update', listConsumers());
  io.emit('consumer-crash', { groupId });
}

function timeout(ms) {
  return new Promise((_, reject) => {
    setTimeout(() => reject(new HttpError(504, 'The consumer group took too long to join. Please try again.')), ms).unref();
  });
}

async function stopConsumer(groupId, io) {
  const group = groups.get(groupId);
  if (!group) throw new HttpError(404, `Consumer group "${groupId}" is not active.`);
  groups.delete(groupId);
  io.emit('consumer-update', listConsumers());
  await group.consumer.disconnect().catch((e) => console.error(`Stopping "${groupId}":`, e.message));
}

async function stopAllConsumers(io) {
  await Promise.all([...groups.keys()].map((id) => stopConsumer(id, io)));
}

const groupsUsing = (topic) => [...groups].filter(([, g]) => g.topics.includes(topic)).map(([id]) => id);

module.exports = { startConsumer, stopConsumer, stopAllConsumers, listConsumers, groupsUsing };
