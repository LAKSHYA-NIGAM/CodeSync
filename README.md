# CodeSync — Real-Time Collaborative Code Editor ⚡💻

[![CI](https://github.com/LAKSHYA-NIGAM/CodeSync/actions/workflows/ci.yml/badge.svg)](https://github.com/LAKSHYA-NIGAM/CodeSync/actions/workflows/ci.yml)
[![Node Version](https://img.shields.io/badge/node-%3E%3D20.19.0-brightgreen.svg)](https://nodejs.org/)
[![Docker Compose](https://img.shields.io/badge/docker--compose-v3.8-blue.svg)](https://docs.docker.com/compose/)
[![WebSockets](https://img.shields.io/badge/realtime-Socket.io-orange.svg)](https://socket.io/)
[![License: ISC](https://img.shields.io/badge/License-ISC-blue.svg)](LICENSE)

CodeSync is a full-stack real-time collaborative code editor. Multiple developers can join shared virtual coding rooms, broadcast live code changes simultaneously, chat in real time, and manage room membership, powered by **Socket.io**, **Redis**, **MongoDB**, and **Docker**.

---

## 🏗️ Architecture & Real-Time Data Flow

```
[ React 19 Frontend ] (Vite + Tailwind CSS)
         │
         ├─── REST API Requests (JWT Auth, Room CRUD)
         │           ▼
         │   [ Express 5 Gateway ]
         │           ├── Rate Limiter (Redis IP window)
         │           ├── JWT Authentication Middleware
         │           └── MongoDB (Users & Room State)
         │
         └─── WebSocket Connection (ws://)
                     ▼
             [ Socket.io Server ]
                     ├── Handshake Auth Guard (JWT Verification)
                     ├── Membership Check, then socket.join(roomId)
                     ├── Real-time Code Broadcast (socket.to(roomId).emit("code-change"))
                     └── Live Room Chat (socket.to(roomId).emit("receive-message"))
```

---

## 🌟 Key Features

- **Real-Time Editing:** Sends the full editor content to everyone else in the room on each change. The last change received wins: simultaneous edits are not merged, and code is not saved yet.
- **WebSocket Auth Handshake:** Enforces cryptographically signed JWT tokens on initial WebSocket connection before allowing room join events. Only members can listen or send in a room.
- **Fixed-Window Rate Limiting:** Redis `INCR` and `EXPIRE` limit login attempts and room lookups per IP address.
- **Room Lifecycle Management:** Create passwordless UUID-based rooms, track active members, populate user profiles, and gracefully handle disconnects.
- **Multi-Container Dockerization:** One-command full-stack containerization encompassing MongoDB, Redis, Express Backend, and React Frontend.

---

## 🔌 API Reference

### Authentication
| Method | Endpoint | Description | Protected |
| :--- | :--- | :--- | :---: |
| `POST` | `/api/auth/register` | Register new user account & set HTTP cookie | No |
| `POST` | `/api/auth/login` | Authenticate user & return signed JWT | No |

### Room Management
| Method | Endpoint | Description | Protected |
| :--- | :--- | :--- | :---: |
| `POST` | `/api/room/create` | Create a new collaborative room with random UUID | Yes |
| `POST` | `/api/room/join` | Join an existing room by `roomId` | Yes |
| `GET` | `/api/room/:roomId` | Fetch room details, language, and members list | Members only (Rate Limited) |
| `POST` | `/api/room/leave` | Gracefully leave a room and update member list | Yes |

### System & Health
| Method | Endpoint | Description | Protected |
| :--- | :--- | :--- | :---: |
| `GET` | `/api/health` | Service health status and uptime timestamp | No |

---

## ⚡ WebSocket Events

| Event Name | Direction | Payload | Description |
| :--- | :---: | :--- | :--- |
| `join-room` | Client ➔ Server | `roomId` | Subscribes a member's connection to the room |
| `code-change` | Bidirectional | `{ roomId, code }` | Broadcasts new editor state to all peers in room |
| `send-message` | Client ➔ Server | `{ roomId, message }` | Emits chat message to room participants |
| `receive-message` | Server ➔ Client | `{ username, message }` | Delivers received message payload |

Clients can pass an acknowledgement callback. It receives `{ ok: true }` or `{ ok: false, error }`.

---

## 🚀 Getting Started with Docker (Recommended)

Run everything (MongoDB, Redis, Backend, Frontend) with a single command:

```bash
git clone https://github.com/LAKSHYA-NIGAM/CodeSync.git
cd CodeSync
echo "JWT_SECRET=$(openssl rand -hex 32)" > .env
docker compose up --build
```

- Frontend: `http://localhost:5174`
- Backend API: `http://localhost:3000`
- Redis: `localhost:6380`
- MongoDB: `localhost:27017`

---

## 🛠️ Manual Local Development Setup

### 1. Backend Setup
```bash
cd Backend
npm install
cp .env.example .env   # then fill in the values
# Ensure local Redis (5 or newer) and MongoDB are running
npm run dev
```

### 2. Frontend Setup
```bash
cd ../Frontend
npm install
npm run dev
```

---

## 🧪 Automated Testing

- **API tests** run the real Express app against MongoDB and Redis: accounts, login limit, cookies, room membership.
- **Socket tests** connect real Socket.IO clients: authentication, membership, leaving, malformed events.
- **Unit tests** cover validators and utilities. The reconnect buffer and role utilities are tested but not used by the application yet.

Simultaneous edits are not merged yet. The plan is in [docs/collaborative-editing.md](docs/collaborative-editing.md).

MongoDB is downloaded and started by the tests. Redis must be running on port 6380, or set `TEST_REDIS_URL`.

```bash
cd Backend
npm test
```

---

## 📄 License
This project is licensed under the ISC License.
