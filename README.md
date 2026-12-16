# Kafka Studio

A dashboard for watching Apache Kafka work: create topics, start consumer groups, send messages and see which
partition and group each one reaches, live.

![Apache Kafka](https://img.shields.io/badge/Apache_Kafka_3.9-231f20?logo=apachekafka)
![Node.js](https://img.shields.io/badge/Node.js-22.9+-339933?logo=nodedotjs&logoColor=white)
![Express](https://img.shields.io/badge/Express_5-000?logo=express)
![Socket.IO](https://img.shields.io/badge/Socket.IO-010101?logo=socketdotio)
![React](https://img.shields.io/badge/React_19-149eca?logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-3178c6?logo=typescript&logoColor=white)

![Two consumer groups each receiving every message](assets/dashboard.jpg)

## How it works

```mermaid
flowchart LR
    UI[React dashboard] -- REST --> API[Express API]
    API -- admin client --> K[(Kafka broker)]
    API -- producer --> K
    K -- eachMessage --> C1[Group: analytics]
    K -- eachMessage --> C2[Group: billing]
    C1 -- Socket.IO --> UI
    C2 -- Socket.IO --> UI
```

The broker runs in KRaft mode, so there is no ZooKeeper. The backend holds one shared admin client, one shared
producer, and one consumer per group you start.

## Run locally

You need Docker and Node.js 22.9+.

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

1. **Publish and subscribe.** Create `orders` with 3 partitions, start the groups `analytics` and `billing` on it,
   then publish once. The message appears twice, because every group gets its own copy.
2. **Keys keep their order.** Publish several messages with the key `user-99`. They all land in the same partition
   with rising offsets, which is how Kafka keeps one user's events in order.
3. **No key spreads the load.** Clear the key and publish again. The messages rotate through the partitions.
4. **Break it.** Run `docker compose restart` while groups are active and publish once Kafka is back. The groups
   rejoin by themselves and continue from their last committed offset.

## When things fail

| Situation | What happens |
|---|---|
| Broker is down | Requests get `503` in about 1-2 seconds, and the dashboard shows "Disconnected" |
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
backend/server.js       Routes, Socket.IO, shutdown
backend/kafka/          Admin, producer and consumer groups
backend/validation.js   Input rules
backend/errors.js       Turns Kafka errors into HTTP responses
frontend/src/App.tsx    Dashboard
```
