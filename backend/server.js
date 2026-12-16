const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const express = require('express');
const cors = require('cors');
const { Server } = require('socket.io');

const config = require('./config');
const check = require('./validation');
const { HttpError, toHttpError } = require('./errors');
const { listTopics, createTopic, deleteTopics, closeAdmin } = require('./kafka/admin');
const { sendMessage, getMessageCount, closeProducer } = require('./kafka/producer');
const { startConsumer, stopConsumer, stopAllConsumers, listConsumers, groupsUsing } = require('./kafka/consumer');

const app = express();
app.use(cors({ origin: config.corsOrigins }));
app.use(express.json({ limit: '1mb' }));

const server = http.createServer(app);
const io = new Server(server, { cors: { origin: config.corsOrigins } });

const broadcastTopics = async () => io.emit('topic-update', await listTopics());

// Express 5 passes rejected promises to the error handler below.

// ── Topics ───────────────────────────────────────────────────────────────────
app.get('/api/topics', async (req, res) => {
  res.json({ success: true, topics: await listTopics() });
});

app.post('/api/topics', async (req, res) => {
  const topic = check.topicName(req.body?.topic);
  const partitions = check.partitionCount(req.body.partitions);
  await createTopic(topic, partitions);
  await broadcastTopics();
  res.status(201).json({ success: true, message: `Topic "${topic}" created with ${partitions} partition(s)` });
});

app.delete('/api/topics/:name', async (req, res) => {
  const topic = check.topicName(req.params.name);
  const users = groupsUsing(topic);
  if (users.length) throw new HttpError(409, `Stop these consumer groups first: ${users.join(', ')}.`);
  await deleteTopics([topic]);
  await broadcastTopics();
  res.json({ success: true, message: `Topic "${topic}" deleted` });
});

// ── Producer ─────────────────────────────────────────────────────────────────
app.post('/api/produce', async (req, res) => {
  const body = req.body ?? {};
  const result = await sendMessage({
    topic: check.topicName(body.topic),
    partition: check.partition(body.partition),
    key: check.messageKey(body.key),
    value: check.messageValue(body.message),
  });
  res.status(201).json({ success: true, message: 'Message sent', ...result });
});

// ── Consumers ────────────────────────────────────────────────────────────────
app.get('/api/consumers', (req, res) => {
  res.json({ success: true, consumers: listConsumers() });
});

app.post('/api/consumers/start', async (req, res) => {
  const groupId = check.groupId(req.body?.groupId);
  if (!Array.isArray(req.body.topics) || !req.body.topics.length) {
    throw new HttpError(400, 'Choose at least one topic.');
  }
  const topics = [...new Set(req.body.topics.map(check.topicName))];
  const known = new Set((await listTopics()).map((t) => t.name));
  const missing = topics.filter((t) => !known.has(t));
  if (missing.length) throw new HttpError(404, `Topic not found: ${missing.join(', ')}.`);

  await startConsumer(groupId, topics, io);
  res.status(201).json({ success: true, message: `Consumer group "${groupId}" started` });
});

app.post('/api/consumers/stop', async (req, res) => {
  const groupId = check.groupId(req.body?.groupId);
  await stopConsumer(groupId, io);
  res.json({ success: true, message: `Consumer group "${groupId}" stopped` });
});

// ── Stats and reset ──────────────────────────────────────────────────────────
app.get('/api/stats', async (req, res) => {
  const topics = await listTopics();
  res.json({
    success: true,
    topicCount: topics.length,
    consumerCount: listConsumers().length,
    totalMessagesSent: getMessageCount(),
  });
});

app.post('/api/reset', async (req, res) => {
  if (!config.allowReset) throw new HttpError(403, 'Reset is turned off for this broker.');
  await stopAllConsumers(io);
  const names = (await listTopics()).map((t) => t.name);
  await deleteTopics(names);
  io.emit('topic-update', []);
  res.json({ success: true, message: 'System reset', deletedTopics: names });
});

app.use('/api', () => {
  throw new HttpError(404, 'Not found.');
});

// Serves the built dashboard, so `npm start` is enough after `npm run build`.
const dist = path.join(__dirname, '../frontend/dist');
if (fs.existsSync(dist)) app.use(express.static(dist));

// eslint-disable-next-line no-unused-vars -- Express needs all four arguments
app.use((error, req, res, next) => {
  const { status, message } = toHttpError(error);
  if (status >= 500) console.error(`${req.method} ${req.path}:`, error.message);
  res.status(status).json({ success: false, error: message });
});

// ── WebSocket ────────────────────────────────────────────────────────────────
io.on('connection', (socket) => {
  socket.emit('consumer-update', listConsumers());
  listTopics()
    .then((topics) => socket.emit('topic-update', topics))
    .catch(() => {}); // the dashboard shows the broker as offline through /api/stats
});

// ── Start and stop ───────────────────────────────────────────────────────────
let stopping = false;
async function shutdown() {
  if (stopping) return;
  stopping = true;
  // Leaving the group on purpose lets Kafka reassign partitions at once, not after a timeout.
  setTimeout(() => process.exit(1), 10_000).unref();
  await stopAllConsumers(io).catch(() => {});
  await Promise.allSettled([closeProducer(), closeAdmin()]);
  await io.close();
}

if (require.main === module) {
  server.listen(config.port, config.host, () => {
    console.log(`Kafka Studio: http://${config.host}:${config.port} (brokers: ${config.brokers.join(', ')})`);
  });
  for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => shutdown().then(() => process.exit(0)));
}

module.exports = { server, shutdown };
