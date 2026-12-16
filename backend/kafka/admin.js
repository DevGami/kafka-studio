const { kafka, sharedClient } = require('./client');
const { HttpError } = require('../errors');

const admin = sharedClient(() => kafka.admin());
const isInternal = (name) => name.startsWith('__');

async function listTopics() {
  const client = await admin.get();
  const names = (await client.listTopics()).filter((name) => !isInternal(name)).sort();
  if (!names.length) return [];

  const { topics } = await client.fetchTopicMetadata({ topics: names });
  return topics.map((topic) => ({
    name: topic.name,
    partitions: topic.partitions
      .map((p) => ({ id: p.partitionId, leader: p.leader, replicas: p.replicas.length }))
      .sort((a, b) => a.id - b.id),
  }));
}

async function createTopic(topic, numPartitions) {
  const client = await admin.get();
  const created = await client.createTopics({
    waitForLeaders: true,
    topics: [{ topic, numPartitions, replicationFactor: 1 }],
  });
  if (!created) throw new HttpError(409, `Topic "${topic}" already exists.`);
}

async function deleteTopics(topics) {
  if (topics.length) await (await admin.get()).deleteTopics({ topics });
}

module.exports = { listTopics, createTopic, deleteTopics, closeAdmin: admin.close };
