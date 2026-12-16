const { kafka, Partitioners, sharedClient } = require('./client');
const { HttpError } = require('../errors');
const { listTopics } = require('./admin');

// DefaultPartitioner hashes keys the same way as the Java client (murmur2).
const producer = sharedClient(() =>
  kafka.producer({ createPartitioner: Partitioners.DefaultPartitioner, allowAutoTopicCreation: false })
);

let totalMessagesSent = 0;

async function sendMessage({ topic, partition, key, value }) {
  const known = (await listTopics()).find((t) => t.name === topic);
  if (!known) throw new HttpError(404, `Topic "${topic}" does not exist.`);
  if (partition !== null && partition >= known.partitions.length) {
    throw new HttpError(400, `Topic "${topic}" only has partitions 0 to ${known.partitions.length - 1}.`);
  }

  const send = async () => {
    const client = await producer.get();
    return client.send({
      topic,
      acks: -1, // wait for all in-sync replicas
      messages: [{ key, value, ...(partition !== null && { partition }) }],
    });
  };

  let result;
  try {
    [result] = await send();
  } catch (error) {
    // A KafkaJS producer remembers every topic it has used. Once one of them is deleted,
    // it fails for new topics too, so start over with a fresh producer.
    if ((error.cause || error).type !== 'UNKNOWN_TOPIC_OR_PARTITION') throw error;
    await producer.close();
    [result] = await send();
  }
  totalMessagesSent += 1;
  return { topic: result.topicName, partition: result.partition, offset: result.baseOffset };
}

module.exports = { sendMessage, getMessageCount: () => totalMessagesSent, closeProducer: producer.close };
