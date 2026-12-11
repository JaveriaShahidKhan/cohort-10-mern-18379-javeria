# Notes App

A full-stack notes application: sign up, log in, and manage your own private
rich-text notes. Built for the Cohort 10 MERN assignment (Node.js + Express,
React + Vite, MySQL).

- **Backend** - Node 22 + Express 5, layered `route -> controller -> service -> repository -> model`
- **Database** - MySQL 8.4 through Sequelize
- **Frontend** - React 19 + Vite, served by nginx (phase 6)

The work is delivered as one stacked pull request per roadmap phase: see
`roadmap.md` for the phase list and `DECISIONS.md` for the choices taken along
the way.

## Architecture

```
browser --► :9200  nginx (static React build)
                     |  /api/*  --► backend:5000 --► db:3306 (MySQL)
                     +- everything else -> index.html (SPA fallback)
```

The browser only ever talks to the frontend origin: nginx proxies `/api/` to the
API inside the Compose network, so the bundle carries no absolute host URL and
no CORS is needed. The API port is published too, so endpoints can be exercised
directly from outside the host.

## Quickstart

```bash
cp .env.example .env             # optional: override ports and credentials
docker compose up -d --build     # db + api
docker compose ps                # both healthy
curl -s http://169.58.108.61:9100/api/health
```

Each app can also run on the host without Compose:

```bash
docker compose up -d db                      # datastore only, on :9300
npm --prefix backend install && npm --prefix backend run dev    # API on :5000
npm --prefix frontend install && npm --prefix frontend run dev  # UI on :5173
```

## Services and host ports

- `backend` -> `9100:5000` (Express) - `notes-javeria-backend`
- `db` -> `9300:3306` (MySQL 8.4) - `notes-javeria-db`
- `frontend` -> `9200:80` (nginx, React build) - `notes-javeria-frontend`, phase 6

The Compose project is `notes-javeria`. The `javeria` suffix is deliberate: the
sibling assignment copy on this host already owns the project name `notes-app`
with containers `notes-db` / `notes-backend` / `notes-frontend`.

Docker publishes on `0.0.0.0` and writes its own iptables rules ahead of ufw, so
these ports are internet-reachable without a ufw allow rule.

## API

Base path `/api`. Every response is `{ "success": true, "data": ... }` on
success and `{ "success": false, "message": "..." }` on error.

- `GET /health` -> `{"success":true,"message":"OK"}`

Auth and notes endpoints arrive in phases 3 and 4.

## Logging and errors

- Pino logs every request and response (method, url, status, duration) through
  `pino-http`, pretty-printed in development and JSON elsewhere.
- `req.headers.authorization`, password fields and tokens are redacted.
- One global error middleware maps `AppError`, Sequelize validation/unique
  errors and JWT errors to status codes; stack traces stay in the logs.

## Project layout

```
roadmap.md                the phased plan this repo follows
DECISIONS.md              choices taken where the roadmap was silent
docker-compose.yml        base file: db + api today, ui from phase 6
backend/
  src/config/env.js       reads and validates every env var, exits on a missing one
  src/config/logger.js    Pino with redaction, pretty in development
  src/config/db.js        Sequelize connection, dialect options, boot retry
  src/models/             User, Note, relations, hash hidden from toJSON
  src/middleware/         notFound + global error handler
  src/utils/              AppError, asyncHandler
  src/routes/             /api router (health today)
  src/app.js              Express app: logging, helmet, cors, routes, 404, errors
  src/server.js           connect, sync, listen, graceful shutdown
  tests/                  Mocha + Chai + Supertest, Sinon-stubbed (no real database)
  Dockerfile              node:22-slim, npm ci --omit=dev, non-root
frontend/                 React + Vite UI (placeholder until phase 6)
```

## Checks

```bash
npm --prefix backend test && npm --prefix backend run lint
npm --prefix frontend test && npm --prefix frontend run lint && npm --prefix frontend run build
```

Unit tests do not prove the flow: exercise the running stack before calling a
change done.

## Configuration

`docker-compose.yml` reads `${VAR:-default}` values, so no `.env` is required.
`backend/.env.example` and `frontend/.env.example` document running each service
on the host, and `backend/src/config/env.js` is the authoritative list of
backend variables.

## Notes

- This checkout is local development only. Nothing here deploys.
- `.env` is gitignored; every new variable goes into `.env.example` with a comment.
- Nothing may point at `localhost`: the UI is opened from another machine, so
  `localhost` would resolve on the visitor's computer. See `DECISIONS.md`.
