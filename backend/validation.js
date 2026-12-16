const { HttpError } = require('./errors');

const MAX_PARTITIONS = 12;
const NAME = /^[a-zA-Z0-9._-]{1,249}$/; // Kafka's own rule for topic names

function topicName(value) {
  const name = typeof value === 'string' ? value.trim() : '';
  if (!NAME.test(name) || name === '.' || name === '..') {
    throw new HttpError(400, 'Topic names may use letters, numbers, dots, hyphens and underscores (max 249).');
  }
  if (name.startsWith('__')) throw new HttpError(400, 'Topics starting with "__" are internal to Kafka.');
  return name;
}

function groupId(value) {
  const id = typeof value === 'string' ? value.trim() : '';
  if (!id || id.length > 100) throw new HttpError(400, 'A consumer group ID of 1-100 characters is required.');
  return id;
}

function partitionCount(value = 1) {
  const count = Number(value);
  if (!Number.isInteger(count) || count < 1 || count > MAX_PARTITIONS) {
    throw new HttpError(400, `Partitions must be a whole number from 1 to ${MAX_PARTITIONS}.`);
  }
  return count;
}

/** null means "let Kafka choose". */
function partition(value) {
  if (value === undefined || value === null || value === '') return null;
  const number = Number(value);
  if (!Number.isInteger(number) || number < 0) throw new HttpError(400, 'Partition must be 0 or higher.');
  return number;
}

function messageValue(value) {
  const text = typeof value === 'string' ? value : value == null ? '' : JSON.stringify(value);
  if (!text.trim()) throw new HttpError(400, 'A message is required.');
  return text;
}

function messageKey(value) {
  if (value === undefined || value === null || value === '') return null;
  if (typeof value !== 'string') throw new HttpError(400, 'The message key must be text.');
  return value.trim() || null;
}

module.exports = { topicName, groupId, partitionCount, partition, messageValue, messageKey };
