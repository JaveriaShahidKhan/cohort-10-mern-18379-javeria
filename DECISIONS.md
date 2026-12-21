# Decisions

Choices made while following `roadmap.md`, recorded wherever the roadmap was
silent, ambiguous, or where this checkout's workspace rules override a roadmap
default. One entry per decision, newest last.

## D-001 - Git flow: `main` <- `develop` <- `feature/*`

The roadmap asks for `main` (stable), `develop` (integration) and one
`feature/*` branch per phase. `develop` did not exist, so it was created from
`origin/main` before the stack started. Nothing is committed to `main` or
`develop` directly, and no PR is merged by the agent.

The eight requested PRs are delivered as a **stack**: each phase branch is cut
from the previous phase branch, and each PR targets the previous phase branch.
Only the bottom PR targets `develop`.

## D-002 - Backend is CommonJS, frontend is ESM

The roadmap's backend samples use `require` / `module.exports`, and its coverage
tool is `nyc`, which instruments CommonJS reliably. The backend therefore stays
CommonJS (no `"type": "module"`); the React app is ESM as Vite requires. Mixing
`nyc` with ESM is the reason the two sides deliberately differ.

## D-003 - Ports: 9100 API, 9200 UI, 9300 MySQL on the host

`roadmap.md` assumes `localhost:5000` for the API and `3306` for MySQL. This host
already has 3306 taken by another project, and the UI is opened from a different
machine, so `localhost` would resolve on the visitor's computer. The app follows
the workspace rule instead:

- host 9100 -> backend container 5000 (`PORT` stays 5000, as in the roadmap)
- host 9200 -> frontend container 80
- host 9300 -> MySQL container 3306

`backend/.env.example` documents `DB_PORT=9300` for running the API on the host.

## D-004 - The browser talks to one origin only

nginx serves the React build and proxies `/api/` to `backend:5000` inside the
Compose network, so the bundle never contains an absolute host URL and CORS is
not needed for normal use. `VITE_API_URL` stays unset by default; it exists for
a standalone build or the Vite dev server. `CLIENT_URL` is set to
`http://169.58.108.61:9200` (never `localhost`) so the CORS allowlist matches the
origin a browser actually uses.

## D-005 - Frontend tests run on Vitest, not Jest

The roadmap specifies Jest in phase 9. This repo already standardises on Vitest
for the React/JSX pipeline (no Babel config, same Vite plugin, jsdom
environment). Phases before phase 9 only need a working `npm test`, so Vitest is
used until phase 9, where switching to Jest is a decision to take deliberately
rather than a hidden default.

## D-006 - Sequelize `sync()` instead of SQL migrations

The roadmap asks for `sequelize.sync()` in development and a schema section rather
than migration files. Models are therefore the single source of truth and the API
syncs on boot when `DB_SYNC` is true (set in Compose as well, since the assignment
has no migration step). `db/init` SQL is not used - two sources of schema truth
would drift apart.

## D-007 - Password hash never leaves the model

`User.prototype.toJSON` deletes `passwordHash`, so a controller that returns a
user model cannot leak the hash by accident. Services that need the hash compare
it on the instance instead of serialising it.

## D-008 - Tests never need a database

`tests/setup.js` provides the environment the API validates at require time and
Mocha loads it before every spec, while repositories are stubbed with Sinon. That
keeps unit tests fast and lets them run in CI without MySQL.

## D-009 - Compose project and containers are namespaced `notes-javeria`

Compose identifies a project by name, and the sibling assignment copy on this host
(`cohort-10-mern-18272-muhammad`) already uses the project name `notes-app`. With
the same name here, `docker compose up` matched *its* `db` and `backend` services
and recreated its containers with this repo's images. The project is therefore
`notes-javeria` with containers `notes-javeria-{db,backend,frontend}`, and the
`docker compose` command in this checkout never touches another project's stack.

## D-010 - Signup returns the user, not a token

Roadmap §6 documents `POST /auth/signup` returning `{ user }` and `POST /auth/login`
returning `{ token, user }`, so signup does not mint a session. The signup page
calls login straight after a successful registration and then lands on the
dashboard, which keeps the documented response shape and still gives the "redirect
to / after signup" behaviour the roadmap asks for in phase 6.

## D-011 - Login answers the same message for both failure modes

An unknown email and a wrong password both return `401 Invalid email or password`,
and the attempt is logged at `warn` with the email and the reason - never the
password. The JWT carries only `{ id }`; the user is reloaded on every protected
request so a deleted account cannot keep using its token.

## D-012 - Another user's note is a 404, not a 403

The roadmap's golden rule is "every note query includes `user_id`". The repository
filters by owner on read, so a note that exists but belongs to somebody else is
indistinguishable from a note that does not exist, and the service answers 404.
403 would confirm the id exists and let a caller enumerate other users' notes.

## D-013 - Sanitising happens in the service, on write

Rich text is sanitised with `sanitize-html` when it is created or updated, so
whatever is stored is already safe. The editor sends HTML; the allow-list keeps
formatting tags (p, b, i, u, strong, em, ul, ol, li, h1-h3, a, br, blockquote,
code, pre) and strips scripts, styles, event handlers and `javascript:` URLs.

## D-014 - Unit tests stub the repositories, and the slices stay honest

The roadmap asks for tests that need no database, so `Sinon` stubs the repository
and model methods and asserts the arguments they are called with - which is also
where the "every note query is scoped by user_id" rule is actually checked. The
consequence is that these tests never prove a real query works; the running stack
is exercised with curl for that, phase by phase. `tests/helpers/mocks.js` supplies
`req`/`res` doubles, and `validate.middleware` is tested through a miniature
Express app with the real error handler so a validation failure is asserted as a
`400` body, not just as a thrown error.

## D-015 - The session lives in localStorage, validated on load

The token and a cached copy of the user sit in `localStorage` under `notes.token` /
`notes.user` so a refresh keeps the session. A stored token is never trusted on its
own: `AuthContext` calls `GET /auth/me` before rendering a protected page, and any
`401` from any request clears the session and fires an `auth:logout` event that the
context listens for. Login and signup 401s are excluded, because there a 401 means
"wrong password", not "dead session".

## D-016 - The editor is TipTap, not react-quill

`roadmap.md` allows "react-quill (or TipTap)". react-quill 2.0 relies on
`ReactDOM.findDOMNode`, which React 19 removed, so it cannot run on this stack.
TipTap (ProseMirror) is used instead: `@tiptap/react` + `starter-kit` +
`underline` + `link`. The toolbar offers exactly what the roadmap lists (bold,
italic, underline, headings, bullet and numbered lists, link) and the server-side
allow-list in `note.service` still decides what a note may contain.

The editor route is lazy-loaded, so the 409 kB TipTap chunk is only downloaded when
a note is opened and the dashboard stays at ~331 kB.

## D-017 - Updates show only the fields that were sent

`PUT /notes/:id` accepts `title`, `content`, or both, and the service builds the
patch from the keys that are present. The editor sends both, but the API stays
honest about partial updates (and the route rejects an empty body with 400).

## D-018 - One layout route guards the signed-in pages

`ProtectedLayout` renders `ProtectedRoute` once and then the navbar plus an
`<Outlet />`, so `/`, `/profile`, `/notes/new` and `/notes/:id` are all guarded by
the same check instead of four copies of a wrapper. Auth pages (`/login`,
`/signup`) sit outside it, which is also why the navbar never flashes for a
signed-out visitor.

## D-019 - Pinned notes sort first, and pinning is not an edit

`notes.pinned` is a `BOOLEAN NOT NULL DEFAULT false`. `GET /notes` (with or without
`search`) orders by `pinned DESC, updated_at DESC, id DESC` (updated_at has second precision,
so id breaks ties), so pinned notes float to the top
of both the full list and search results; the dashboard applies the same comparator
locally (`frontend/src/utils/sortNotes.js`) so a toggle re-sorts without a refetch.

`PATCH /notes/:id/pin` takes `{ "pinned": true | false }` (validated as boolean) and
returns the updated note; ownership goes through the same `findOneByUser` lookup as
every other action, so another user's note is a 404. The repository writes the flag
with `{ silent: true }` so `updated_at` is untouched - pinning is a view preference,
not an edit, and must not reshuffle notes inside their group or rewrite the
"Updated" label.

Because `sequelize.sync()` never adds columns to an existing table, `ensureSchema()`
(`backend/src/config/schema.js`) runs on boot after `sync()` and adds `pinned` with
`queryInterface.addColumn` only when the column is missing. That upgrades an existing
database without data loss and without `sync({ alter: true })`, which rebuilds tables.

## D-020 - Password reset: hashed single-use tokens over SMTP

`POST /auth/forgot-password` and `POST /auth/reset-password` replace a forgotten
password without revealing whether an email is registered:

- The emailed token is 32 random bytes (64 hex chars); only its SHA-256 is kept,
  in `password_reset_tokens`, together with `expires_at` (default 30 minutes,
  `RESET_TOKEN_TTL_MINUTES`) and `consumed_at`.
- Requesting a new link invalidates every earlier unused token for that user, and
  a successful reset consumes the token and clears the rest.
- The response is always `200` with "If an account exists for that email, a reset
  link is on its way." - unknown emails, mail failures and known emails look the
  same to the caller (delivery errors go to the log).
- Delivery is SMTP through `nodemailer` (`src/services/mail.service.js`), configured
  by `SMTP_HOST/PORT/SECURE/FROM/USER/PASS`. A production boot without `SMTP_HOST`
  fails loudly in `config/env.js`; locally Compose adds a Mailpit container
  (`notes-javeria-mailpit`, inbox on 9400, SMTP on 9402) so the flow is testable
  end to end. Tests stub the mail service and need no SMTP server. Any SMTP
  relay works by changing those variables; Resend is documented in
  `.env.example` (`smtp.resend.com:465`, `SMTP_USER=resend`, `SMTP_PASS` = API key).
- The reset link points at `${CLIENT_URL}/reset-password?token=...`; the React
  pages `ForgotPassword` and `ResetPassword` are public routes, and the login page
  links to `/forgot-password`.

## D-021 - Favorites and recent activity are separate, per-user tables

Phase 5 adds `favorites` and `recent_notes` rather than more columns on `notes`:

- `favorites` has `(user_id, note_id)` unique, both foreign keys cascading on
  delete, and indexes on each side. `PATCH /notes/:id/favorite` takes
  `{ "favorite": true | false }` (same shape as the pin endpoint), is idempotent,
  and goes through the same user-scoped note lookup so another user's note is a
  404. Repeating a favorite is a no-op (`findOrCreate` plus the unique index also
  covers concurrent requests).
- `recent_notes` has `(user_id, note_id)` unique and a `viewed_at DATETIME(6)`
  timestamp. `POST /notes/:id/view` verifies ownership, then inserts or updates
  the single row for that pair, so reopening moves the note to the top instead
  of adding a duplicate. Retention is bounded at 90 days and 100 entries per
  user; history is pruned on each view and old rows are excluded from reads.
  Favorites and recent-note reads join only active notes (`archived_at` and
  `trashed_at` NULL), so archiving or trashing a note removes it from both
  normal views while keeping its favorite/activity rows intact for a later
  restore. Deleting a note or user cascades the activity rows, and the read
  query joins the note with the same user id, so deleted or inaccessible notes
  never show.
- Note payloads now include a computed `isFavorite` boolean for the caller.
  It is loaded with a user-filtered include on list/detail queries (no N+1
  query), and `Note.prototype.toJSON` strips the join object before responding.
  All existing note fields and endpoint contracts are unchanged.
- The frontend fetches each collection once and filters/sorts locally, reusing
  `NoteCard`, `FiltersPanel`, `filterNotes`, `sortNotesBy` and the view-preference
  helpers. Favorites uses an optimistic remove with rollback on failure; recent
  notes are recorded once per editor load through a 1.5-second in-flight
  dedupe so StrictMode remounts and retries do not double-post.

## D-022 - Schema changes run as versioned SQL migrations

Trying to add two tables through boot-time `sequelize.sync()` would leave no
record of what ran and could eventually tempt `sync({ alter: true })`. Instead
`backend/migrations/*.sql` are applied in filename order by `config/migrate.js`
and recorded in `schema_migrations`; the baseline and Phase 5 migrations use
`IF NOT EXISTS`, Phase 6's `ALTER TABLE` runs once and is recorded so a failed
migration is retried on the next boot while an applied one is skipped. The
Dockerfile and `.dockerignore` now include `migrations/`. The baseline
migration creates the pre-Phase-5 tables for a fresh database; existing
databases no-op on `IF NOT EXISTS` and keep their data. `ensureSchema()` stays
after migrations only as the legacy guard for old `notes` tables missing
`pinned`/`category`. `DB_SYNC=true` now means "apply pending migrations on
boot" (kept for existing env files).

## D-023 - Archive and Trash are mutually exclusive timestamps on `notes`

Archiving and trashing are soft states on the existing note row, not a separate
table or a status string. Migration `003_phase6_archive_and_trash.sql` adds
nullable `archived_at` and `trashed_at` `DATETIME(6)` columns and a composite
`(user_id, trashed_at, archived_at)` index. A note is active when both are NULL,
archived when only `archived_at` is set, and in Trash when `trashed_at` is set
(trashing clears `archived_at`, so Trash is always a single flat list).
Restoring clears `trashed_at` and returns the note to active notes. `GET /notes`,
stats, Favorites and Recent read active rows only; `GET /notes/archive` and
`GET /notes/trash` read their own state; `GET /notes/:id` still returns an owned
note in any state so the editor can show state actions. Archived and trashed
notes are read-only for now: `PUT`, pin, favorite and view tracking return 409
until the note is active again (ownership failures stay 404 everywhere).

Deletion never destroys a note by accident. The legacy `DELETE /notes/:id`
contract now moves the note to Trash; permanent deletion is a separate,
explicit `DELETE /notes/:id/permanent` that only accepts trashed notes (409
otherwise), and `DELETE /notes/trash` empties only the caller's Trash and
returns `{ deletedCount }`. Bulk actions use `POST /notes/bulk` with
`{ action, ids }` (archive, unarchive, trash, restore, delete; 1–100 unique
positive ids). The service runs the bulk lookup (`SELECT ... FOR UPDATE`),
state validation and update inside one transaction, so a missing/foreign id
returns 404 and a mixed-state request returns 409 without applying any partial
change. All queries stay scoped by `user_id` in the repository.

On the frontend, `Archive` and `Trash` are real sidebar routes backed by a
shared `ManagedNotesPage` component (search, filter, sort, grid/list, selection,
bulk actions, loading/error/empty states). `NoteCard` gained `archive` and
`trash` variants: archived cards offer Unarchive / Move to Trash, trashed cards
offer Restore / Delete permanently (danger styled), and active cards gained
Archive while their delete action now says Move to Trash. Confirmation dialogs
cover single/bulk moves to Trash, permanent deletes and Empty Trash; successful
actions show a flash message and pending ids prevent duplicate requests.
`NoteEditorPage` shows read-only state banners with the matching actions and
hides Save for archived/trashed notes.

## D-024 - Tags are per-user with normalized names and note_tags joins

Tags are a first-class, per-user resource: `tags(id, user_id, name,
normalized_name, created_at, updated_at)` with a unique key on
`(user_id, normalized_name)` and `note_tags(note_id, tag_id, created_at)` as a
composite-key join table with cascading foreign keys (migration
`004_phase7_tags_and_note_tags.sql`). Display names keep the user's casing with
runs of whitespace collapsed; `normalized_name` is the trimmed, space-collapsed
lowercase uniqueness key, so "Work  Urgent" and "work urgent" cannot both exist
for one user. Renaming a tag checks the same normalized key excluding itself
(so capitalization-only renames work). Deleting a tag cascades only its
`note_tags` rows; notes are never deleted with a tag.

Every tag query is scoped by `user_id`; another user's tag is a 404 on rename,
delete, filtering or note assignment, never a 403. `GET /tags` returns
`{ id, name, noteCount }` sorted by name; `noteCount` counts active notes only
(archived and trashed notes keep their assignments but are excluded from the
count, matching tag browsing in All Notes). Tag IDs on note writes are optional:
omitted means no tags on create and "leave existing tags unchanged" on update;
an explicit `[]` clears them; the service validates ownership and replaces
`note_tags` inside one transaction with the title/content/category update, so a
foreign or missing tag rolls the whole update back. Routes reject duplicate or
non-integer `tagIds` and caps a note at 50 tags.

`GET /notes?tagIds=1,2` filters active notes with OR (any selected tag) using an
IN subquery on `note_tags` joined to owned `tags`, so a note with several
matching tags is returned once; it combines with `search` and `category`.
Filtering by another user's tag id is a 404. Favorites and Recent still exclude
archived/trashed notes; note payloads everywhere include a sorted `tags` array
(empty for untagged notes). On the frontend, the Tags page (`/tags`) manages
tags with create/rename dialogs, delete confirmation, search and active-note
counts; the editor's compact `TagSelector` multi-selects or creates tags inline;
`NoteCard` shows up to three tag chips; and the existing compact Filter popup
gained multi-select tag pills plus active tag chips that remove individually or
clear all. The popup remains the existing anchored popover, not a side panel.
URL `?tagIds=` keeps tag browsing from the Tags page and All Notes in sync
without refetching the note list.

## D-025: Notemind branding uses derived logo variants with dark-mode art direction

The attached logo is kept untouched at `frontend/src/assets/logo-original.jpg`.
Because it arrived as a JPEG (no alpha channel), optimized PNG variants were
derived from it without redrawing: `logo.png` / `logo-dark.png` (full icon +
wordmark, 653x200) and `logo-icon.png` / `logo-icon-dark.png` (symbol only,
210x256), with the dark versions using cream artwork for `#121212`. A single
`Logo` component renders a `<picture>` with a
`(prefers-color-scheme: dark)` source, so theme switching needs no JavaScript;
its intrinsic `width`/`height` plus an explicit height prevent layout shift.
The favicon/Apple/Android icons and Open Graph card are generated from the
icon-only variant so the mark stays legible at 16px; `public/` assets are
copied by the frontend Docker build and served by nginx. The password-reset
email header points at `${CLIENT_URL}/email-logo.png` (backed by the text part
and `alt="Notemind"` for clients that block images). No API or app logic was
changed; only visible naming, package metadata, docs and tests were updated
from the old app name to Notemind (feature labels such as "All Notes" and
localStorage keys are intentionally unchanged).

## D-027 - Profile account APIs, preference storage and export/import

`PATCH /api/auth/me` updates only name (2-100 chars) and email (trimmed,
lowercased, duplicate checked, 409 on collision) and always returns the safe
`User.toJSON()` (never the hash). `PATCH /api/auth/preferences` stores the
boolean `aiSuggestionsEnabled` (migration `006_profile_preferences.sql`, default
0/false); it is a preference only - no AI analysis is triggered. `PATCH
/api/auth/password` requires the current password, enforces 8+ chars with a
letter and a number, re-hashes with bcrypt and invalidates outstanding reset
links without returning hashes. `DELETE /api/auth/me` requires the account
password and deletes the user row, relying on the existing `ON DELETE CASCADE`
foreign keys to remove notes, tags, note_tags, favorites, recent_notes and reset
tokens; because `protect` loads the user on every request, any token for the
deleted account immediately gets 401. Existing JWTs are not versioned on
password change (no session-management feature yet).

`GET /api/notes/export` returns an attachment named
`notemind-notes-YYYY-MM-DD.json` with `{ app: "Notemind", schemaVersion,
exportedAt, noteCount, notes }`. Notes include title, content, category, pinned,
tag names, timestamps and archive/trash timestamps, and deliberately omit ids,
`userId`, email and secrets. All states owned by the user are exported; import
creates active copies. `POST /api/notes/import` accepts `{ notes: [...] }` or a
plain array, caps at 500 notes and relies on the global 2 MB JSON body limit
(413 handled explicitly). Every note is validated individually (title, category
against the existing allow-list, boolean pinned, up to 50 tag names <= 40 chars);
content is passed through the same HTML sanitiser as note writes; supplied
ids/userIds are ignored and ownership is always the authenticated user. Valid
notes are created with their tags inside one transaction; invalid items are
skipped and reported as `{ importedCount, failedCount, totalCount, errors:
[{ index, message }] }`, so partial failures are accurate and never overwrite
existing notes.

The Profile page (`/profile`, "Account & Preferences.") sits under the single
global `AppHeader`/`HeaderActions` rendered by `ProtectedLayout`; auth pages do
not use that layout. `HeaderActions` renders CTA, Notifications (label exactly
`Notifications`) and the account link (`Account and preferences` -> `/profile`).
Because Task 1 is not merged on this branch there is no task/reminder creation
flow yet, so the CTA is honestly labelled "New note" and opens `/notes/new`;
the notifications popover uses the Task 1 `/api/notifications` contract and
shows an honest unavailable state while that API is absent. The light/dark
toggle writes an explicit `data-theme` on `<html>` (persisted in
`notemind.theme`), with `settings.css` mirroring the existing palette tokens;
with no stored value the app still follows the OS preference.

## D-026 - Reminders, in-app notifications and recurring occurrence spawning

Reminders are stored in `reminders` with UTC `DATETIME(6)` instants, the
submitter's IANA `timezone`, an optional `note_id` (`ON DELETE SET NULL`), a
`recurrence` (`none`, `daily`, `weekly`, `monthly`, `custom` = every N days) and
a nullable `series_id` (migration `005_reminders_notifications.sql`). Every read
and write is scoped by `user_id`; a foreign reminder or foreign linked note is a
404. `PATCH /reminders/:id/complete` locks the row in a transaction, sets
`completed_at`, and when the reminder repeats inserts the next future occurrence
with the same `series_id`, skipping missed occurrences. The unique
`(series_id, remind_at)` key plus the transaction is what guarantees a recurring
series never produces duplicate occurrences; completing an already-completed
reminder is idempotent. Snoozing moves `remindAt` to now + minutes (1..10080)
and marks notifications for the old occurrence read.

Notifications are a separate `notifications` table with `kind` (`reminder_due` /
`reminder_upcoming`), `scheduled_for`, `delivered_at`, `read_at`,
`delivery_status` (`delivered`), `missed` and `error_message`. A 60-second
in-process scheduler (`reminderScheduler.service.js`, started after migrations
and stopped on SIGTERM/SIGINT) persists one row per reminder occurrence using the
unique `(reminder_id, kind, scheduled_for)` key; repeated or concurrent ticks are
therefore idempotent. Due reminders that are already late are delivered once and
flagged `missed`; upcoming reminders inside 15 minutes produce one
`reminder_upcoming` alert. Each reminder checks the user's
`notificationsEnabled` / `notifyUpcoming` flags before delivery; a failed pass is
logged and retried next tick, so a missed reminder is recovered when the API
comes back. There is no closed-app push service in this build: the frontend polls
`/notifications` every 60 seconds and, only after the user clicks "Enable browser
notifications", shows a desktop `Notification` for new unread rows while the tab
is open. Denied permission is displayed as blocked and never re-prompted.

The UI adds `/reminders` (Upcoming/Overdue/Completed tabs, create/edit dialog,
complete/reopen, snooze popover, linked-note links, delete confirmation and
notification preferences), `/calendar` (month/week/day views, prev/next/Today,
keyboard arrows/Home/End/PageUp/PageDown on the month grid, selected-day agenda,
event details and create-from-date; a compact weekly agenda at <=760px),
`/productivity` (real counts and lists from `/reminders/overview` and notes
stats) and a shared notification bell in the sidebar and mobile header backed by
one `NotificationsContext`. Existing Sidebar sections and Notes/Favorites/
Recent/Archive/Trash/Tags remain unchanged; "AI Assistant" stays marked Soon.

## D-028 - Notes require a title and meaningful content on every save

Both the editor and the API reject a note whose title is blank or whose content
has no visible text. `backend/src/utils/noteContent.js` sanitises HTML down to
text and strips whitespace, non-breaking spaces, zero-width characters and
empty markup before deciding whether content exists; the frontend
`utils/noteValidation.js` mirrors the rule with `DOMParser` so whitespace,
`<p><br></p>` and `&nbsp;` are empty on both sides. The rule applies to `POST
/notes`, `PUT /notes/:id` (a partial update is checked against the note's
resulting title and content, so it cannot leave an empty legacy note behind) and
note import. Route validators return 400 `title is required` / `content is
required` before the controller runs, and the service repeats the check so
direct callers cannot bypass it. `NoteEditorPage` validates before the request
and shows a small fixed `Toast` (role `status`, auto-dismiss, dismiss button) on
the same screen naming the missing field(s); no modal or navigation is used.
Tests cover whitespace/empty-HTML inputs, frontend toast behaviour, route
rejection, service validation and partial/import paths.

## D-029 - Note category is optional ("No Category" = NULL)

The editor's category dropdown starts at **No Category** (`value=""`) instead of
forcing `Personal`, and shows **No Category** for a saved note whose category is
`NULL` in both create and edit modes. The frontend sends `category: null` for
that choice; the API accepts `null`, `""` or an omitted field on create as "no
category", and on update `category: null`/`""` clears it while omitting the key
keeps the existing category. Migration `007_optional_note_category.sql` changes
`notes.category` to `NULL DEFAULT NULL` without touching existing rows, and the
Sequelize model/schema guard match it. Existing categories, filters, dashboard
chips and old exports/imports keep working; import defaults a missing category
to `NULL`, and `NoteCard` labels an uncategorised note "No Category".
