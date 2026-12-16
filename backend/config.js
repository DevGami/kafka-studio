const OWN_BROKER = 'localhost:9094'; // the one in docker-compose.yml
const brokers = (process.env.KAFKA_BROKERS || OWN_BROKER).split(',').map((b) => b.trim()).filter(Boolean);

module.exports = {
  brokers,
  port: Number(process.env.PORT) || 3000,
  // The API has no login, so it only listens on this machine unless told otherwise.
  host: process.env.HOST || '127.0.0.1',
  corsOrigins: (process.env.CORS_ORIGINS || 'http://localhost:5173').split(',').map((o) => o.trim()),
  // Reset deletes every topic on the broker, including other projects' topics on a shared one,
  // so it only works on this project's own broker unless it is allowed explicitly.
  allowReset: process.env.ALLOW_RESET === 'true' || brokers.join() === OWN_BROKER,
};
