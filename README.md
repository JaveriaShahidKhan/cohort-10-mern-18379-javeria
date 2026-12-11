# Cohort 10 — MERN sample app (React + Node + MySQL)

A small, working three-tier application for the Cohort 10 assignment: a React
frontend, a Node/Express API and a MySQL database, all started by one Docker
Compose command. The UI is a task board with full CRUD.

- **Frontend** — React 19 + Vite, served by nginx on host port **9200**
- **Backend** — Node 22 + Express 5 on host port **9100**
- **Database** — MySQL 8.4 on host port **9300** (data in a named volume)

## Architecture

```
browser ──► :9200  nginx (static React build)
                     │  /api/*  ──► backend:5000 ──► db:3306 (MySQL)
                     └─ everything else → index.html (SPA fallback)
```

The browser only ever talks to the frontend origin: nginx proxies `/api/` to the
backend inside the Compose network. That keeps the app same-origin, so no absolute
host URL, no CORS and no `localhost` leak into the bundle. The backend port is
published too, so the API can be exercised directly from outside the host.

## Quickstart

```bash
docker compose up -d --build      # start db + backend + frontend
docker compose ps                 # all three services healthy
```

Open **http://169.58.108.61:9200/** from any machine. The API answers directly at
**http://169.58.108.61:9100/api/health**.

```bash
docker compose logs -f backend    # follow the API log
docker compose down               # stop, keep the database volume
docker compose down -v            # stop and wipe the database (re-runs seed SQL)
```

## Services and ports

- `frontend` → `9200:80` (nginx, React build) — `cohort10-javeria-frontend`
- `backend` → `9100:5000` (Express) — `cohort10-javeria-backend`
- `db` → `9300:3306` (MySQL 8.4) — `cohort10-javeria-db`

All three are on the bridge network `appnet`; only published ports are reachable
from outside the host. Docker publishes on `0.0.0.0` and writes its own iptables
rules ahead of ufw, so these ports are internet-reachable without a ufw allow rule.

## API

Base path `/api`.

- `GET /health` → `{"status":"ok","database":"up"}` (503 when MySQL is down)
- `GET /tasks` → `{"data":[…],"count":n}`
- `POST /tasks` — body `{"title":"…","completed":false}` → 201, 400 on invalid body
- `GET /tasks/:id` → 200 or 404
- `PUT /tasks/:id` — body `{"title"?:string,"completed"?:boolean}` → 200, 400, 404
- `DELETE /tasks/:id` → 204 or 404

Example:

```bash
curl -s http://169.58.108.61:9100/api/health
curl -s -X POST http://169.58.108.61:9100/api/tasks \
  -H 'Content-Type: application/json' -d '{"title":"Try the API"}'
curl -s http://169.58.108.61:9200/api/tasks | head -c 400
```

## Project layout

```
docker-compose.yml        three services, one network, one volume
.env.example              host ports and MySQL credentials, with comments
backend/
  src/config.js           reads and validates every env var, exits on a missing one
  src/db.js               mysql2 pool, boot retry, ping helper
  src/app.js              Express app: health, CRUD, JSON 404, error middleware
  src/server.js           listen, graceful SIGTERM/SIGINT shutdown
  src/repositories/       SQL for the tasks table
  db/init/01-schema.sql   schema + seed rows, runs on a fresh volume only
  test/                   node:test + supertest CRUD and validation tests
  Dockerfile              node:22-alpine, npm ci --omit=dev, non-root
frontend/
  src/App.jsx             task board UI
  src/api.js              same-origin /api client
  src/App.test.jsx        Vitest + Testing Library component tests
  nginx.conf              SPA fallback + /api proxy
  Dockerfile              Vite build → nginx:1.29-alpine
```

## Configuration

Compose reads `${VAR:-default}` values, so no `.env` is required. Copy
`.env.example` to `.env` to override them. `backend/.env.example` and
`frontend/.env.example` document running each service on the host without
Compose; `src/config.js` is the authoritative list of backend variables.

## Development without Compose

```bash
docker compose up -d db                     # datastore only
npm --prefix backend install && npm --prefix backend run dev    # :5000
npm --prefix frontend install && npm --prefix frontend run dev  # :5173, /api proxied
```

## Checks

```bash
npm --prefix backend test && npm --prefix backend run lint
npm --prefix frontend test && npm --prefix frontend run lint && npm --prefix frontend run build
```

Unit tests do not prove the flow; exercise the running stack (add, toggle, delete
a task in the browser) before calling a change done.

## Notes

- This checkout is local development only. Nothing here deploys; there is no
  release workflow and no production overlay.
- `db/init/*.sql` runs only on an empty data volume. After editing it, run
  `docker compose down -v` to re-seed.
- MySQL is published for inspection; it is not meant to be exposed beyond the host.
