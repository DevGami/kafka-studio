const { Kafka, Partitioners, logLevel } = require('kafkajs');
const { brokers } = require('../config');

const kafka = new Kafka({
  clientId: 'kafka-studio',
  brokers,
  connectionTimeout: 3000,
  logLevel: logLevel.NOTHING, // failures reach the API response and our own log instead
  retry: { initialRetryTime: 200, retries: 3 },
});

/**
 * Shares one connected client between callers. Concurrent first calls wait for the
 * same connection, and a failed or dropped one is replaced on the next call.
 */
function sharedClient(create) {
  let pending = null;
  return {
    get() {
      pending ??= (async () => {
        const client = create();
        client.on(client.events.DISCONNECT, () => (pending = null));
        await client.connect();
        return client;
      })().catch((error) => {
        pending = null;
        throw error;
      });
      return pending;
    },
    async close() {
      const client = await pending?.catch(() => null);
      pending = null;
      await client?.disconnect();
    },
  };
}

module.exports = { kafka, Partitioners, sharedClient };
