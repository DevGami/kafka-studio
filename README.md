# Kafka Studio

Apache Kafka drawn as a railway yard. A topic is a yard, each partition is a track, and every message is a wagon that
joins the end of its track at the next offset. Markers under the tracks show how far each consumer group has read, live.

![Apache Kafka](https://img.shields.io/badge/Apache_Kafka_4.4-231f20?logo=apachekafka)
![Node.js](https://img.shields.io/badge/Node.js-22.12+-339933?logo=nodedotjs&logoColor=white)
![Express](https://img.shields.io/badge/Express_5-000?logo=express)
![Socket.IO](https://img.shields.io/badge/Socket.IO-010101?logo=socketdotio)
![React](https://img.shields.io/badge/React_19-149eca?logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-3178c6?logo=typescript&logoColor=white)

![Three partitions of the orders topic as tracks of numbered wagons, with one group up to date and a stopped group falling behind](assets/dashboard.jpg)

## How it works

```mermaid
flowchart LR
    UI[React track diagram] -- REST --> API[Express API]
    API -- admin client --> K[(Kafka broker)]
    API -- producer --> K
    K -- eachMessage --> C1[Group: analytics]
    K -- eachMessage --> C2[Group: billing]
    C1 -- Socket.IO --> UI
    C2 -- Socket.IO --> UI
```

The broker runs in KRaft mode, so there is no ZooKeeper. The backend holds one shared admin client, one shared
producer, and one consumer per group you start.

## Reading the diagram

| On screen | In Kafka |
|---|---|
| Track | A partition |
| Wagon with a number | A message and its offset. Click it for the key, payload, times and which groups have read it |
| Painted van | A message with a key. The same key always has the same colour and the same track |
| White open wagon | A message without a key |
| Solid line and marker | What a consumer group has read, and where it is now |
| Red and white tape | Messages the group has not read yet, which is its lag |
| Lever on the desk | A consumer group. Pull it to start, push it back to stop |
| Tunnel | Offsets the page cannot show |

The page draws only what it knows: the partition and offset returned for each message it sends, and the messages that
running groups read while it is open. It does not ask the broker how long a partition is, so earlier messages appear as
a tunnel, and the lag counts up to the highest offset it has seen.

## Run locally

You need Docker and Node.js 22.12+.

```bash
git clone https://github.com/DevGami/projects.git
cd projects/03-backend-systems/kafka-studio

docker compose up -d --wait                          # Kafka on port 9094

cd frontend && npm install && npm run build && cd ..
cd backend && npm install && npm start
```

Open <http://localhost:3000>. To work on the frontend with live reload, leave the backend running and use
`npm run dev` in `frontend/`.

## Things to try

1. **Publish and subscribe.** Choose "Set up the example" to create `orders` with 3 partitions and start the groups
   `analytics` and `billing`. Send one message: both markers move, because every group gets its own copy.
2. **Keys keep their order.** Choose "Send 10, random keys". Wagons with the same key share a colour and all join the
   same track with rising offsets, which is how Kafka keeps one customer's events in order.
3. **No key spreads the load.** Choose "Send 10, no key". The wagons take turns over the tracks.
4. **Build up lag.** Push the `billing` lever back, send 10 more, and the tape grows. Pull the lever again and the
   group continues from its last committed offset.
5. **Break it.** Run `docker compose restart` while groups are active and send again once Kafka is back. The groups
   rejoin by themselves and catch up.

## When things fail

| Situation | What happens |
|---|---|
| Broker is down | Requests get `503` in about 1-2 seconds, and the page shows "Disconnected" with the signal at stop |
| Broker comes back | The shared clients reconnect on the next request. In testing, groups caught up on every message within about 30 seconds |
| KafkaJS gives up on a consumer | The group is rebuilt under the same ID, with growing delays, up to 10 times |
| A group is started twice at once | One request succeeds, the other gets `409` |
| A topic still has active groups | Deleting it is refused with `409` |
| The server stops | Consumers leave their groups first, so Kafka can reassign partitions immediately |

**Reset deletes every topic on the broker.** It therefore only works on this project's own broker at
`localhost:9094`, unless you set `ALLOW_RESET=true`.

## API

| Method | Endpoint | Body |
|---|---|---|
| `GET` | `/api/topics` | |
| `POST` | `/api/topics` | `{ "topic", "partitions" }`, 1 to 12 partitions |
| `DELETE` | `/api/topics/:name` | |
| `POST` | `/api/produce` | `{ "topic", "message", "key"?, "partition"? }` |
| `GET` | `/api/consumers` | |
| `POST` | `/api/consumers/start` | `{ "groupId", "topics": [] }` |
| `POST` | `/api/consumers/stop` | `{ "groupId" }` |
| `GET` | `/api/stats` | |
| `POST` | `/api/reset` | |

Errors look like `{ "success": false, "error": "..." }`. Socket.IO events: `topic-update`, `consumer-update`,
`kafka-message` and `consumer-crash`.

There is no login, so the server only listens on your own machine by default. Settings such as `KAFKA_BROKERS`,
`PORT` and `HOST` are listed in [backend/.env.example](backend/.env.example).

## Tests

```bash
cd backend && npm test
```

The API tests run against the real broker and are skipped if it is not running.

## Project structure

```
backend/server.js         Routes, Socket.IO, shutdown
backend/kafka/            Admin, producer and consumer groups
backend/validation.js     Input rules
backend/errors.js         Turns Kafka errors into HTTP responses
frontend/src/lib/         What the page knows about the log, and where each wagon goes
frontend/src/hooks/       Socket.IO, API calls and notices
frontend/src/components/  Diagram, message details and the desk
```
