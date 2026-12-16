/** An error whose message is safe to show, with the HTTP status to send. */
class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

/** Maps Kafka's own errors to responses people can act on. */
function toHttpError(error) {
  if (error instanceof HttpError) return error;
  if (error.status === 400 || error.status === 413) return new HttpError(error.status, 'The request body is not valid.');

  const cause = error.cause || error;
  const types = [error.type, cause.type, ...(error.errors || []).map((e) => e.type)];
  if (types.includes('UNKNOWN_TOPIC_OR_PARTITION')) return new HttpError(404, 'That topic does not exist.');
  if (types.includes('TOPIC_ALREADY_EXISTS')) return new HttpError(409, 'That topic already exists.');
  if (types.includes('MESSAGE_TOO_LARGE')) return new HttpError(413, 'That message is too large for the broker.');

  const names = [error.name, cause.name];
  if (names.some((n) => /KafkaJS(Connection|NumberOfRetries|Broker|RequestTimeout|NonRetriable)/.test(n))) {
    return new HttpError(503, 'Kafka is not reachable. Is the broker running?');
  }
  return new HttpError(500, 'Something went wrong. Check the server log.');
}

module.exports = { HttpError, toHttpError };
