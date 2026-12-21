<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="frontend/src/assets/logo-dark.png">
    <img src="frontend/src/assets/logo.png" alt="Notemind" width="320">
  </picture>
</p>

# Notemind

A full-stack notes application: sign up, log in, and manage your own private
rich-text notes. Built for the Cohort 10 MERN assignment (Node.js + Express,
React + Vite, MySQL).

- **Backend** - Node 22 + Express 5, layered `route -> controller -> service -> repository -> model`
- **Database** - MySQL 8.4 through Sequelize
- **Frontend** - React 19 + Vite + TipTap, served by nginx on host port **9200**

The work is delivered as one stacked pull request per roadmap phase: see
`roadmap.md` for the phase list and `DECISIONS.md` for the choices taken along
the way.

## Branding

The original artwork is kept unchanged at `frontend/src/assets/logo-original.jpg`.
Derived PNGs (`logo.png`, `logo-dark.png`, `logo-icon.png`, `logo-icon-dark.png`)
power the reusable `frontend/src/components/Logo.jsx` component, which switches
to the cream-on-dark variant automatically via `prefers-color-scheme`. Favicons,
the Apple/Android icons, `og-image.png` and the email header logo
(`/email-logo.png`) live in `frontend/public/`; the app title, theme color and
Open Graph metadata are set in `frontend/index.html`.

## Status

Delivered as a stack of eight pull requests, one per roadmap phase: setup, backend
foundation, auth, notes CRUD, backend tests, frontend auth, dashboard + editor, and
this profile/navbar phase. Signup, login, logout, create/edit/delete notes with a
rich text editor, search and per-user privacy all work end to end.

Still open in `roadmap.md` (not part of this stack): phase 9 (frontend tests with
Jest), phase 10 (SonarQube), phase 11 (optional extras) and phase 12 (release).
Frontend testing today is a Vitest smoke suite (see `DECISIONS.md`, D-005).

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
docker compose up -d --build     # db + api + ui
docker compose ps                # all three healthy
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
- `frontend` -> `9200:80` (nginx, React build) - `notes-javeria-frontend`

The Compose project is `notes-javeria`. The `javeria` suffix is deliberate: the
sibling assignment copy on this host already owns the project name `notes-app`
with containers `notes-db` / `notes-backend` / `notes-frontend`.

Docker publishes on `0.0.0.0` and writes its own iptables rules ahead of ufw, so
these ports are internet-reachable without a ufw allow rule.

## API

Base path `/api`. Every response is `{ "success": true, "data": ... }` on
success and `{ "success": false, "message": "..." }` on error.

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| GET | `/health` | no | `{"success":true,"message":"OK"}` |
| POST | `/auth/signup` | no | register, 201, 409 on duplicate email |
| POST | `/auth/login` | no | `{ token, user }`, 401 on bad credentials |
| GET | `/auth/me` | yes | current user, including `aiSuggestionsEnabled` |
| PATCH | `/auth/me` | yes | update `{ name, email }`; email normalised, 409 on duplicate; returns safe user |
| PATCH | `/auth/preferences` | yes | update `{ aiSuggestionsEnabled: boolean }`; stored for the user, default false |
| PATCH | `/auth/password` | yes | `{ currentPassword, newPassword }`; verifies current, hashes new (min 8 chars, letter + number); never returns hashes |
| DELETE | `/auth/me` | yes | `{ password }` confirmation; deletes the account and cascades notes/tags/favorites/preferences; existing tokens fail with 401 |
| GET | `/notes` | yes | my active notes (excludes Archive and Trash), `?search=` / `?category=` / `?tagIds=1,2` (comma-separated, any selected tag, unique results); each note carries `isFavorite` and `tags` |
| GET | `/tags` | yes | my tags with active note counts, sorted by name; supports `?search=` |
| POST | `/tags` | yes | create `{ name }`, 201; names normalized (trimmed, inner spaces collapsed); 409 on a case/spacing duplicate |
| PATCH | `/tags/:id` | yes | rename `{ name }`; 409 on duplicate, 404 for another user's tag |
| DELETE | `/tags/:id` | yes | delete a tag; removes its note assignments only, never the notes |
| GET | `/notes/stats` | yes | `{ total, pinned, thisWeek }` for the signed-in user's active notes |
| GET | `/notes/favorites` | yes | my active favorite notes, newest favorite first; supports `?search=` / `?category=` |
| GET | `/notes/recent` | yes | my recently viewed active notes, newest view first, with `lastViewedAt`; supports `?search=` / `?category=` |
| GET | `/notes/archive` | yes | my archived notes, newest archived first; supports `?search=` / `?category=` |
| GET | `/notes/trash` | yes | my trashed notes, newest trashed first; supports `?search=` / `?category=` |
| GET | `/notes/:id` | yes | one note (any state owned by me, so the editor can show archive/trash actions) |
| POST | `/notes` | yes | create, 201; requires a non-blank `title` and meaningful `content` (whitespace/empty HTML rejected with 400 `content is required`); `category` is optional (`null`, omitted or `""` stores no category; other values must be one of `Personal`, `Work`, `Study`, `Ideas`); optional `tagIds: []` (owned tags only) |
| PUT | `/notes/:id` | yes | update title, content, category and/or `tagIds` (active notes only; 409 when archived or trashed). Blank titles or visually empty content are rejected with 400; resulting note must still have both. `category: null` or `""` clears the category; omitting it keeps the existing one. Omitting `tagIds` keeps existing tags; `[]` clears them; another user's tag id is a 404 |
| PATCH | `/notes/:id/pin` | yes | `{ pinned: true \| false }`, active notes only, returns updated note |
| PATCH | `/notes/:id/favorite` | yes | `{ favorite: true \| false }`, active notes only, idempotent, returns updated note |
| POST | `/notes/:id/view` | yes | record that I opened an active note; updates `lastViewedAt` for that note only |
| PATCH | `/notes/:id/archive` | yes | `{ archived: true \| false }`, archive or unarchive; 409 when trashed |
| PATCH | `/notes/:id/trash` | yes | move a note to Trash (clears archive), returns updated note |
| PATCH | `/notes/:id/restore` | yes | restore a note from Trash to active notes; 409 when not trashed |
| DELETE | `/notes/:id` | yes | move a note to Trash (soft delete; legacy delete contract, recoverable) |
| DELETE | `/notes/:id/permanent` | yes | permanently delete a note in Trash; 409 for active or archived notes |
| DELETE | `/notes/trash` | yes | empty my Trash; returns `{ deletedCount }` |
| POST | `/notes/bulk` | yes | `{ action, ids }` with action `archive`, `unarchive`, `trash`, `restore` or `delete`; one atomic transaction, max 100 unique ids |
| GET | `/notes/export` | yes | downloadable JSON attachment of the signed-in user's own notes (all states) + tag names; no ids, ownership or secrets |
| POST | `/notes/import` | yes | JSON `{ notes: [...] }` (or array), max 500 notes / 2 MB; per-note validation, HTML sanitisation, tags recreated for the current user; returns `importedCount`, `failedCount`, `totalCount`, `errors` |

| GET | `/reminders` | yes | my reminders; `?scope=all\|upcoming\|overdue\|completed`, `?search=`, `?start=`/`?end=` ISO range; includes linked `note { id, title }` |
| POST | `/reminders` | yes | create `{ title, description?, remindAt, timezone?, recurrence?, recurrenceInterval?, noteId? }`, 201; `recurrence` is `none`, `daily`, `weekly`, `monthly` or `custom` (every N days) |
| GET | `/reminders/overview` | yes | productivity counts and lists for a range (`?from=`, `?to=`, defaults to the current UTC day) calculated from my reminders |
| GET | `/reminders/:id` | yes | one owned reminder (another user's is 404) |
| PUT | `/reminders/:id` | yes | update title, description, time, timezone, recurrence, interval or linked note |
| PATCH | `/reminders/:id/complete` | yes | `{ completed: true \| false }`; completing a recurring reminder creates exactly the next future occurrence in the same transaction |
| PATCH | `/reminders/:id/snooze` | yes | `{ minutes }` between 1 and 10080; moves `remindAt` to now + minutes and clears unread alerts for the old occurrence |
| DELETE | `/reminders/:id` | yes | delete an owned reminder and its notifications |
| GET | `/notifications` | yes | my notifications newest first with `unreadCount`; `?unread=true`, `?limit=1..100` |
| PATCH | `/notifications/:id/read` | yes | mark one owned notification read |
| POST | `/notifications/read-all` | yes | mark all my unread notifications read |
| GET | `/notifications/preferences` | yes | `{ notificationsEnabled, notifyUpcoming }` |
| PATCH | `/notifications/preferences` | yes | update either boolean preference |

**Reminders and notifications.** Reminders store UTC instants (`DATETIME(6)`) and
the submitter's IANA timezone; the UI renders every instant in the viewer's local
timezone. A reminder may link to an owned note (another user's note id is a 404).
Recurring reminders (`daily`, `weekly`, `monthly` or custom every N days) keep a
`series_id`; completing one closes it and inserts the next future occurrence in a
single transaction, and the unique `(series_id, remind_at)` key prevents duplicate
occurrences. The API process runs a reminder scheduler every
`REMINDER_SCHEDULER_INTERVAL_MS` (default 60000): it persists in-app `reminder_due`
notifications for due/missed reminders and `reminder_upcoming` notifications 15
minutes before an upcoming one, honouring the user's notification preferences.
The unique `(reminder_id, kind, scheduled_for)` key makes repeated ticks idempotent,
a failed pass is logged and retried on the next tick, and notifications expose
`deliveryStatus: "delivered"` plus `missed`. There is **no closed-app push
channel**: browser Notification permission is only requested by an explicit button
and alerts are shown only while the app is open in a tab.

Signup and login are rate limited to 20 requests per 15 minutes per IP. Note
content is sanitised on the server (allow-list: `p b i u strong em ul ol li h1-h3
a br blockquote code pre`); scripts and event handlers are stripped. Every note
write requires a non-blank title and meaningful content: whitespace-only,
empty HTML (`<p><br></p>`, `&nbsp;`) and invisible characters are treated as
empty and rejected with 400 on create, update and import. The editor mirrors this
rule and shows a small in-page toast naming what is missing instead of opening a
dialog. Every note query is scoped to `user_id`, so another user's note is a 404,
never a 403.

```bash
TOKEN=$(curl -s -X POST http://169.58.108.61:9100/api/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"you@example.com","password":"Passw0rd123"}' | jq -r .data.token)

curl -s http://169.58.108.61:9100/api/notes -H "Authorization: Bearer $TOKEN"
```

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
docker-compose.yml        base file: db + api + ui (Compose project notes-javeria)
backend/
  src/config/env.js       reads and validates every env var, exits on a missing one
  src/config/logger.js    Pino with redaction, pretty in development
  src/config/db.js        Sequelize connection, dialect options, boot retry
  src/config/migrate.js   versioned SQL migration runner (records schema_migrations)
  migrations/             001 baseline + 002 favorites/recent_notes + 003 archive/trash + 004 tags/note_tags + 005 reminders/notifications + 006 profile preferences + 007 optional note category
  src/models/             User, Note, Favorite, RecentNote, Tag, NoteTag, PasswordResetToken, Reminder, Notification, relations
  src/middleware/         auth + validation + notFound + global error handler
  src/utils/              AppError, asyncHandler, sanitizeHtml
  src/routes/             /api router: health, auth, tags, reminders, notifications, notes (favorites/recent/archive/trash/bulk included)
  src/repositories/       user, note, favorite, recent-note, tag, reminder and notification SQL, scoped by user_id
  src/services/           auth, notes, tags, favorites/recent activity, mail, reminders, notifications, reminder scheduler
  src/controllers/        thin request/response handlers
  src/app.js              Express app: logging, helmet, cors, routes, 404, errors
  src/server.js           connect, run migrations, listen, graceful shutdown
  tests/                  Mocha + Chai + Sinon + Supertest, no real database needed
                          (services, controllers, repositories, migrations, middleware, utils)
  Dockerfile              node:22-slim, npm ci --omit=dev, non-root; copies src + migrations
frontend/
  src/api/                axios instance (token, 401 handling) + auth/notes/tags clients (export/import in notes client)
  src/context/            AuthContext: session, login, signup, logout, updateUser
  src/components/         Sidebar, ProtectedLayout, AppHeader, HeaderActions, ThemeToggle, ProfileDialogs, NoteCard, NoteCollectionPage, ManagedNotesPage, FiltersPanel, TagSelector, TagDialog, NoteEditor, dialogs
  src/pages/              Login, Signup, Dashboard, AllNotes, Favorites, Recent, Tags, Archive, Trash, NoteEditorPage, Profile (Account & Preferences), NotFound
  src/utils/              stripHtml, formatDate, noteFilters, sortNotes, sortRecentNotes, viewPreference, tagTone, theme

  src/api/                axios instance (token, 401 handling) + auth/notes/tags/reminders/notifications clients
  src/context/            AuthContext (session), NotificationsContext (shared bell, 60s poll, explicit browser alerts)
  src/components/         Sidebar, ProtectedLayout, NoteCard, NoteCollectionPage, ManagedNotesPage, FiltersPanel, TagSelector, TagDialog, NoteEditor, NotificationBell, ReminderDialog, ReminderDetail, dialogs
  src/pages/              Login, Signup, Dashboard, AllNotes, Favorites, Recent, Tags, Archive, Trash, Calendar, Reminders, Productivity, NoteEditorPage, Profile, NotFound
  src/utils/              stripHtml, formatDate, noteFilters, sortNotes, sortRecentNotes, viewPreference, tagTone, reminderDates
  reminders.css           Task 1 reminders/calendar/productivity styles built on the existing tokens
  nginx.conf              SPA fallback + /api proxy
  Dockerfile              Vite build -> nginx:1.29-alpine
```

## Checks

```bash
npm --prefix backend test          # Mocha specs, no database needed
npm --prefix backend run coverage  # nyc: lcov.info + text summary
npm --prefix backend run lint
npm --prefix frontend test && npm --prefix frontend run lint && npm --prefix frontend run build
```

Coverage today: 92.03% statements across the backend (controllers and middleware
100%, services 93.26%, repositories 95.32%) — measured at the end of Phase 6.
The repositories and Sequelize models are stubbed with Sinon for unit tests, so
the unit suite runs without MySQL; route tests use Supertest with stubbed
services and a signed JWT. Live API and Playwright checks exercise the real
stack separately.

Phase 7 (Tags & Advanced Organization) followed the fast-phase workflow: new
focused tests (`backend/tests/services/tag.service.test.js`,
`frontend/src/utils/noteFilters.test.js`) plus targeted Sidebar tests, lint,
build, live API checks and Playwright flows were run. The complete backend and
frontend suites and coverage were intentionally not re-run; run them in the
comprehensive testing phase.

Task 1 (Reminders, Calendar & Productivity) followed the same fast-phase
workflow: `backend/tests/services/reminder.service.test.js` (11 specs),
`backend/tests/config/migrate.test.js`, and `frontend/src/components/Sidebar.test.jsx`
were run (15 backend + 20 frontend passing), both lints and the frontend build
passed, and live checks covered 45 API assertions (including the real 60s
scheduler delivery, ownership, recurrence and preference persistence) and 41
Playwright UI assertions with zero console/page errors. The complete suites were
intentionally not re-run.

Unit tests do not prove the flow: exercise the running stack before calling a
change done.

Profile, Settings & Global Header (Task 2) also used the fast-phase workflow:
targeted backend tests (`tests/services/profile.service.test.js` + migration list),
targeted frontend tests (`HeaderActions.test.jsx`, `theme.test.js`, existing
Sidebar/ProtectedLayout tests), lint, build, live API checks (43) and Playwright
account/export/import/header flows (68). The complete suites were not re-run.

## Configuration

`docker-compose.yml` reads `${VAR:-default}` values, so no `.env` is required.
`backend/.env.example` and `frontend/.env.example` document running each service
on the host, and `backend/src/config/env.js` is the authoritative list of
backend variables.

## Local development notes

- This checkout is local development only. Nothing here deploys.
- `.env` is gitignored; every new variable goes into `.env.example` with a comment.
- Nothing may point at `localhost`: the UI is opened from another machine, so
  `localhost` would resolve on the visitor's computer. See `DECISIONS.md`.
