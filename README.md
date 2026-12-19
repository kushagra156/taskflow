# TaskFlow

A real-time Kanban collaboration platform. Teams create boards, invite members with roles, and move cards between lists while everyone else sees the changes instantly.

**Live demo:** _add your deployed link here_

<!-- Add a screenshot or GIF of drag-and-drop: docs/demo.gif -->

## Features

- Register, login and logout with short-lived JWT access tokens and **rotating refresh tokens** (each refresh token works once)
- Boards with **role-based access control**: Owner, Admin, Member
- Lists and cards with drag-and-drop reordering, labels, due dates, assignees and comments
- **Real-time sync** over Socket.io: a change on one screen refreshes every other viewer of that board
- Per-board activity log, plus search and filter
- Input validation (Zod), rate limiting on auth routes, Helmet, centralized error handling
- Integration tests (Jest and Supertest), unit tests (Vitest), Docker setup, GitHub Actions CI

## Tech stack

| Layer | Tools |
|---|---|
| Frontend | React 18, Vite, React Router, TanStack Query, dnd-kit, Socket.io client |
| Backend | Node.js, Express 5, Socket.io, Zod |
| Database | PostgreSQL 16 with Prisma ORM |
| Auth | JWT access tokens, hashed refresh tokens, bcrypt |
| Testing | Jest, Supertest, Vitest |
| DevOps | Docker, docker-compose, GitHub Actions |

## Architecture

```mermaid
flowchart LR
  Browser[React client] -- REST + JWT --> API[Express API]
  Browser <-- WebSocket --> IO[Socket.io]
  API --> DB[(PostgreSQL)]
  API -- board:changed --> IO
```

Every mutating endpoint writes to the database, records an activity row, and emits `board:changed` to the board's room. Clients receive it and refetch the board with TanStack Query. Drag-and-drop updates the UI optimistically, then the server confirms.

## Data model

```mermaid
erDiagram
  USER ||--o{ BOARD_MEMBER : joins
  BOARD ||--o{ BOARD_MEMBER : has
  BOARD ||--o{ LIST : contains
  LIST ||--o{ CARD : contains
  CARD ||--o{ COMMENT : has
  USER ||--o{ COMMENT : writes
  USER ||--o{ CARD : "assigned to"
  BOARD ||--o{ ACTIVITY : logs
  USER ||--o{ REFRESH_TOKEN : owns
```

## Getting started

### Option A: Docker (everything)

```bash
docker compose up --build
```

Open http://localhost:5173. The API runs on http://localhost:4000.

### Option B: local development

Requires Node 20+ and a PostgreSQL database.

```bash
# database only
docker compose up -d db

# backend
cd server
cp .env.example .env
npm install
npx prisma generate
npx prisma db push
npm run dev

# frontend (new terminal)
cd client
cp .env.example .env
npm install
npm run dev
```

## Tests

```bash
cd server && npm test     # needs DATABASE_URL pointing at a disposable database
cd client && npm test
```

The server tests wipe all tables, so never point `DATABASE_URL` at data you care about.

## Roles

| Action | Member | Admin | Owner |
|---|:-:|:-:|:-:|
| View board, create and edit cards, comment | yes | yes | yes |
| Add, rename and delete lists | | yes | yes |
| Invite and remove members | | yes | yes |
| Add admins | | | yes |
| Delete board | | | yes |

## API

All routes except `/api/auth/*` and `/api/health` need `Authorization: Bearer <accessToken>`.

| Method | Route | Description |
|---|---|---|
| POST | `/api/auth/register` | Create an account |
| POST | `/api/auth/login` | Sign in |
| POST | `/api/auth/refresh` | Swap a refresh token for a new pair |
| POST | `/api/auth/logout` | Revoke a refresh token |
| GET | `/api/auth/me` | Current user |
| GET / POST | `/api/boards` | List or create boards |
| GET / DELETE | `/api/boards/:id` | Full board with lists, cards, members / delete (owner) |
| POST | `/api/boards/:id/members` | Invite by email (admin+) |
| DELETE | `/api/boards/:id/members/:userId` | Remove a member (admin+) |
| POST | `/api/boards/:id/lists` | Add a list (admin+) |
| GET | `/api/boards/:id/activity` | Latest 50 actions |
| GET | `/api/boards/:id/search?q=&label=` | Search cards |
| PATCH / DELETE | `/api/lists/:id` | Rename / delete list (admin+) |
| POST | `/api/lists/:id/cards` | Add a card |
| GET / PATCH / DELETE | `/api/cards/:id` | Read, edit, delete a card |
| PATCH | `/api/cards/:id/move` | Body `{ listId, position }` |
| POST | `/api/cards/:id/comments` | Comment on a card |

Socket.io: connect with `auth: { token }`, emit `board:join` with a board id, listen for `board:changed`.

## Deployment

- **Database:** create a free PostgreSQL on Neon or Supabase and copy its connection string.
- **Backend (Render):** root directory `server`, build command `npm ci && npx prisma generate`, start command `npm start`. Set `DATABASE_URL`, `JWT_SECRET` (long random string) and `CLIENT_URL` (your frontend URL).
- **Frontend (Vercel):** root directory `client`, set `VITE_API_URL` to your backend URL.

## Design decisions and trade-offs

- Card positions are plain integers, renumbered in a transaction on every move. This is simple and correct for boards of normal size; fractional indexing would scale better.
- Realtime sends a lightweight "changed" event and clients refetch, which keeps server and client state from drifting.
- The schema is applied with `prisma db push`. Move to `prisma migrate` for production.
- Tokens are stored in `localStorage`. HttpOnly cookies would be safer against XSS but need extra CORS and CSRF handling.

## Ideas for next steps

- Prisma migrations, email invites for users who have not registered yet
- Fractional positions, card attachments, notifications
- End-to-end tests with Playwright
