# Notes App: Detailed Project Roadmap
**Stack:** Node.js + Express, React (Vite), MySQL, Pino, Mocha/Chai, Jest, SonarQube, Git

---

## 0. Instructions for the AI Agent (READ FIRST)

1. Work **one phase at a time**, in order. Never skip ahead.
2. Before starting a phase: write a short plan (what files you will create or change).
3. After finishing a phase:
   - Run the tests and the app, fix all errors.
   - Tick the checkboxes in this file (`[ ]` -> `[x]`).
   - Make a Git commit using the message format in Section 9.
   - Write a short summary: what is done, what is left, any problem faced.
4. Keep code simple, clean, and readable. No over-engineering.
5. Never hardcode secrets. Use `.env` and keep `.env.example` updated.
6. If something is unclear, pick a reasonable option, write it in `DECISIONS.md`, and continue.
7. Never log passwords, tokens, or secrets.
8. Follow the layered pattern: **route -> controller -> service -> repository -> model**.
9. Every phase has "Done when" criteria. Do not move on until they are true.
10. Use `async/await` everywhere. Use an async wrapper so errors reach the global error middleware.

---

## 1. Project Overview

A full-stack Notes web app. Users can sign up, log in, and manage their own private notes (create, edit, delete) with a rich text editor. The project also needs logging, global exception handling, unit tests, SonarQube code analysis, and clean Git workflow.

### Core features
- User authentication and authorization (signup, login, logout)
- Notes belong to one user only (privacy)
- Create, edit, delete notes with rich text
- Pino logging (requests, responses, errors, user activities)
- Global exception handling middleware
- MySQL database with proper schema
- Unit tests: Mocha/Chai (backend), Jest (frontend)
- SonarQube integration
- React dashboard, note editor, profile
- Git with branching and merging

### Optional features
- Real-time updates with Socket.IO
- Export and import notes
- Search and filter

---

## 2. Tech Stack

| Part | Tool | Purpose |
|---|---|---|
| Runtime | Node.js (LTS, v18+) | Backend |
| Framework | Express | REST API |
| Database | MySQL 8 | Data storage |
| ORM | Sequelize + mysql2 | Models and queries |
| Auth | jsonwebtoken + bcrypt | JWT and password hashing |
| Validation | express-validator | Input validation |
| Security | helmet, cors, express-rate-limit | Basic protection |
| Sanitizing | sanitize-html | Stop XSS in rich text |
| Logging | pino, pino-http, pino-pretty | App and HTTP logs |
| Backend tests | mocha, chai, sinon, supertest, nyc | Unit and API tests |
| Frontend | React + Vite | UI |
| Routing | react-router-dom | Pages |
| HTTP client | axios | API calls |
| Rich text | react-quill (or TipTap) | Note editor |
| Frontend tests | jest, @testing-library/react, jest-environment-jsdom | UI tests |
| Code quality | SonarQube (Docker) + sonar-scanner | Static analysis |
| Version control | Git + GitHub | Branching and PRs |

---

## 3. Folder Structure

```
notes-app/
├── roadmap.md
├── DECISIONS.md
├── README.md
├── docker-compose.yml            (MySQL + SonarQube)
├── sonar-project.properties
├── .gitignore
├── backend/
│   ├── src/
│   │   ├── config/
│   │   │   ├── env.js
│   │   │   ├── db.js
│   │   │   └── logger.js
│   │   ├── models/
│   │   │   ├── index.js
│   │   │   ├── user.model.js
│   │   │   └── note.model.js
│   │   ├── repositories/
│   │   │   ├── user.repository.js
│   │   │   └── note.repository.js
│   │   ├── services/
│   │   │   ├── auth.service.js
│   │   │   └── note.service.js
│   │   ├── controllers/
│   │   │   ├── auth.controller.js
│   │   │   └── note.controller.js
│   │   ├── routes/
│   │   │   ├── index.js
│   │   │   ├── auth.routes.js
│   │   │   └── note.routes.js
│   │   ├── middleware/
│   │   │   ├── auth.middleware.js
│   │   │   ├── error.middleware.js
│   │   │   ├── notFound.middleware.js
│   │   │   └── validate.middleware.js
│   │   ├── utils/
│   │   │   ├── AppError.js
│   │   │   └── asyncHandler.js
│   │   ├── app.js
│   │   └── server.js
│   ├── tests/
│   │   ├── services/
│   │   ├── controllers/
│   │   ├── repositories/
│   │   └── middleware/
│   ├── .mocharc.json
│   ├── .env.example
│   └── package.json
└── frontend/
    ├── src/
    │   ├── api/            (axiosInstance.js, auth.api.js, notes.api.js)
    │   ├── components/     (Navbar, NoteCard, NoteEditor, ProtectedRoute, ConfirmDialog, Loader)
    │   ├── context/        (AuthContext.jsx)
    │   ├── pages/          (Login, Signup, Dashboard, NoteEditorPage, Profile, NotFound)
    │   ├── utils/          (formatDate.js, stripHtml.js)
    │   ├── __tests__/
    │   ├── App.jsx
    │   └── main.jsx
    ├── jest.config.js
    ├── .env.example
    └── package.json
```

---

## 4. Environment Variables

**backend/.env.example**
```
NODE_ENV=development
PORT=5000
DB_HOST=localhost
DB_PORT=3306
DB_NAME=notes_app
DB_USER=root
DB_PASSWORD=change_me
JWT_SECRET=change_me_to_a_long_random_string
JWT_EXPIRES_IN=1d
BCRYPT_SALT_ROUNDS=10
LOG_LEVEL=info
CLIENT_URL=http://localhost:5173
```

**frontend/.env.example**
```
VITE_API_URL=http://localhost:5000/api
```

---

## 5. Database Design (MySQL)

### Table: users
| Column | Type | Rules |
|---|---|---|
| id | INT | PK, auto increment |
| name | VARCHAR(100) | required |
| email | VARCHAR(150) | required, unique |
| password_hash | VARCHAR(255) | required |
| created_at | DATETIME | auto |
| updated_at | DATETIME | auto |

### Table: notes
| Column | Type | Rules |
|---|---|---|
| id | INT | PK, auto increment |
| user_id | INT | FK -> users.id, ON DELETE CASCADE, indexed |
| title | VARCHAR(200) | required |
| content | LONGTEXT | rich text (sanitized HTML) |
| created_at | DATETIME | auto |
| updated_at | DATETIME | auto |

**Relation:** One User has many Notes.

**Golden rule:** Every note query MUST include `user_id = req.user.id`. A user must never read, edit, or delete another user's note.

---

## 6. API Design

Base URL: `/api`

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| GET | /health | No | Health check |
| POST | /auth/signup | No | Register |
| POST | /auth/login | No | Login, returns token |
| GET | /auth/me | Yes | Current user |
| GET | /notes | Yes | List my notes (`?search=`) |
| GET | /notes/:id | Yes | One note |
| POST | /notes | Yes | Create note |
| PUT | /notes/:id | Yes | Update note |
| DELETE | /notes/:id | Yes | Delete note |

### Example requests and responses

**POST /auth/signup**
```json
// request
{ "name": "Ali Khan", "email": "ali@example.com", "password": "Pass@1234" }
// 201 response
{ "success": true, "data": { "user": { "id": 1, "name": "Ali Khan", "email": "ali@example.com" } } }
```

**POST /auth/login**
```json
// request
{ "email": "ali@example.com", "password": "Pass@1234" }
// 200 response
{ "success": true, "data": { "token": "<jwt>", "user": { "id": 1, "name": "Ali Khan", "email": "ali@example.com" } } }
```

**POST /notes**
```json
// request
{ "title": "My first note", "content": "<p>Hello <b>world</b></p>" }
// 201 response
{ "success": true, "data": { "note": { "id": 5, "title": "My first note", "content": "<p>Hello <b>world</b></p>", "createdAt": "...", "updatedAt": "..." } } }
```

**Standard error response (all errors)**
```json
{ "success": false, "message": "Readable error message" }
```

### Status codes to use
| Code | When |
|---|---|
| 200 | OK |
| 201 | Created |
| 400 | Validation error |
| 401 | Missing or invalid token, wrong credentials |
| 403 | Forbidden |
| 404 | Not found (note or route) |
| 409 | Email already exists |
| 500 | Unexpected server error |

### Validation rules
- **name:** required, 2 to 100 chars
- **email:** required, valid email format
- **password:** required, min 8 chars, at least 1 letter and 1 number
- **title:** required, 1 to 200 chars
- **content:** string, can be empty, sanitized before saving

---

## 7. Phases (Step by Step)

---

### PHASE 1: Project Setup and Git
**Branch:** `chore/project-setup`
**Goal:** A clean repo where both apps run.

**Tasks**
- [x] Create GitHub repo `notes-app` and clone it
- [x] Create `main` and `develop` branches
- [x] Create folders `backend` and `frontend`
- [x] Add `.gitignore` (node_modules, .env, coverage, dist, .scannerwork, logs)
- [x] `backend`: run `npm init -y`, then install:
  - dependencies: `express sequelize mysql2 dotenv cors helmet bcrypt jsonwebtoken pino pino-http express-validator sanitize-html express-rate-limit`
  - dev dependencies: `pino-pretty nodemon mocha chai sinon supertest nyc`
- [x] Add backend scripts: `start`, `dev` (nodemon), `test`, `coverage`
- [x] `frontend`: run `npm create vite@latest frontend -- --template react`
- [x] Add `.env.example` in both apps
- [x] Add `docker-compose.yml` with a MySQL service (and a SonarQube service for later)
- [x] Create `README.md` (basic) and `DECISIONS.md` (empty with a title)

**Done when:** `npm run dev` works in both folders without errors.
**Commit:** `chore: initial project setup`

---

### PHASE 2: Backend Foundation (Logger, DB, Errors)
**Branch:** `feature/backend-foundation`
**Goal:** Server runs, DB connects, every request is logged, errors are handled globally.

**Tasks**
- [x] `config/env.js`: load and export env values, crash early if a required value is missing
- [x] `config/logger.js`: Pino logger
  - pretty output in development, JSON in production
  - log level from `LOG_LEVEL`
  - redact sensitive fields: `req.headers.authorization`, `password`, `token`
- [x] `config/db.js`: Sequelize connection, log success or failure with Pino
- [x] `models/user.model.js` and `models/note.model.js` (as per Section 5)
- [x] `models/index.js`: set relations (`User.hasMany(Note)`, `Note.belongsTo(User)`) and export
- [x] `utils/AppError.js`: custom error class with `message`, `statusCode`, `isOperational`
- [x] `utils/asyncHandler.js`: wrapper that passes async errors to `next`
- [x] `app.js`:
  - helmet, cors (allow `CLIENT_URL`), `express.json()`
  - `pino-http` for request and response logging (method, url, status code, response time)
  - mount routes under `/api`
  - 404 handler, then global error handler (always last)
- [x] `middleware/notFound.middleware.js`: create an `AppError` 404 for unknown routes
- [x] `middleware/error.middleware.js`:
  - log the error with Pino (include stack in logs only)
  - Sequelize validation and unique errors -> map to 400/409
  - JWT errors -> 401
  - return `{ success: false, message }`
  - hide stack trace and internal messages in production
- [x] `server.js`: connect DB, `sequelize.sync()` in dev, start server; handle `unhandledRejection` and `uncaughtException` (log, then exit safely)
- [x] `GET /api/health` returns `{ success: true, message: "OK" }`

**Reference: logger idea**
```js
const pino = require('pino');
const { NODE_ENV, LOG_LEVEL } = require('./env');

const logger = pino({
  level: LOG_LEVEL || 'info',
  redact: ['req.headers.authorization', 'password', 'token'],
  transport: NODE_ENV !== 'production'
    ? { target: 'pino-pretty', options: { colorize: true } }
    : undefined,
});

module.exports = logger;
```

**Reference: error middleware idea**
```js
module.exports = (err, req, res, next) => {
  const statusCode = err.statusCode || 500;
  req.log ? req.log.error({ err }) : logger.error({ err });
  const message = statusCode === 500 && process.env.NODE_ENV === 'production'
    ? 'Something went wrong'
    : err.message;
  res.status(statusCode).json({ success: false, message });
};
```

**Done when:**
- Server starts and connects to MySQL, tables are created
- `GET /api/health` works
- Each request shows in logs
- Hitting an unknown route returns a clean 404 JSON

**Commit:** `feat: add logger, db connection, models and global error handling`

---

### PHASE 3: Authentication (Backend)
**Branch:** `feature/auth-backend`
**Goal:** Secure signup and login.

**Tasks**
- [x] `user.repository.js`: `findByEmail`, `findById`, `create`
- [x] `auth.service.js`:
  - `signup`: check duplicate email (409), hash password with bcrypt, create user
  - `login`: find user, compare password, same error message for wrong email or wrong password (401, "Invalid email or password")
  - generate JWT with `id` in payload and expiry from env
- [x] `auth.controller.js`: thin controllers that call services
- [x] `validate.middleware.js` + validation rules for signup and login
- [x] `auth.routes.js`: `POST /signup`, `POST /login`, `GET /me`
- [x] `auth.middleware.js` (`protect`):
  - read `Authorization: Bearer <token>`
  - verify token, load user, attach to `req.user`
  - 401 if missing, invalid, or expired
- [x] Never return `password_hash` in any response (use `toJSON` override or select only safe fields)
- [x] Add rate limiting on `/auth/login` and `/auth/signup`
- [x] Log user activities (use `info` level): signup success, login success, login failed (do not log the password)

**Done when:**
- Signup and login work in Postman
- Duplicate email gives 409
- `/auth/me` works with a token and gives 401 without it
- No password hash appears anywhere in responses

**Commit:** `feat: add signup, login and jwt auth middleware`

---

### PHASE 4: Notes CRUD (Backend)
**Branch:** `feature/notes-api`
**Goal:** Private notes API.

**Tasks**
- [x] `note.repository.js`: `findAllByUser(userId, search)`, `findOneByUser(id, userId)`, `create`, `update`, `delete`
- [x] `note.service.js`:
  - sanitize `content` with `sanitize-html` (allow safe tags: p, b, i, u, strong, em, ul, ol, li, h1-h3, a, br, blockquote, code, pre)
  - throw 404 `AppError` if the note is not found or belongs to someone else
- [x] `note.controller.js` and `note.routes.js` (all routes use `protect`)
- [x] Validation for create and update
- [x] `GET /notes` sorted by `updated_at` DESC; support `?search=` on title and content
- [x] Log activities: note created, updated, deleted (include `userId` and `noteId`)

**Done when:**
- All 5 endpoints work in Postman
- User A cannot see, edit, or delete User B's note (gets 404)
- Script tags in content are removed

**Commit:** `feat: add notes crud api with ownership checks`

---

### PHASE 5: Backend Unit Tests (Mocha + Chai)
**Branch:** `feature/backend-tests`
**Goal:** Reliable tests for critical backend code.

**Setup**
- [x] `.mocharc.json` with spec path `tests/**/*.test.js`
- [x] Scripts: `"test": "mocha"`, `"coverage": "nyc --reporter=lcov --reporter=text mocha"`
- [x] Use Sinon to stub repositories and models. Tests must NOT need a real DB.

**Test cases to write**

*auth.service*
- signup: success, duplicate email throws 409, password is hashed (not stored as plain text)
- login: success returns token, wrong email throws 401, wrong password throws 401

*note.service*
- create note (content is sanitized)
- get all notes only for that user
- get one: found, not found throws 404
- update: success, not found throws 404
- delete: success, not found throws 404

*controllers*
- auth and note controllers call the service and send the correct status code and JSON (mock `req`, `res`, `next`)
- on service error, `next(err)` is called

*repositories*
- each method calls the right Sequelize method with the right `where` (including `user_id`)

*middleware*
- auth: no header -> 401, bad token -> 401, good token -> `req.user` set
- error handler: AppError gives the correct status, unknown error gives 500, no stack in production

*utils*
- AppError sets `statusCode` and `isOperational`

**Done when:** all tests pass and coverage is at least 80% on services, controllers, and middleware. Save the `lcov.info` report (needed for SonarQube).

**Commit:** `test: add backend unit tests with mocha and chai`

---

### PHASE 6: Frontend Foundation and Auth UI
**Branch:** `feature/frontend-auth`
**Goal:** Users can sign up and log in from the UI.

**Tasks**
- [x] Install: `react-router-dom axios react-quill` (and a CSS choice: plain CSS or Tailwind)
- [x] `api/axiosInstance.js`: base URL from `VITE_API_URL`; request interceptor adds `Authorization: Bearer <token>`; response interceptor logs the user out on 401
- [x] `context/AuthContext.jsx`: `user`, `token`, `login`, `signup`, `logout`, `loading`; save token in localStorage; on app load call `/auth/me` to restore the session
- [x] `components/ProtectedRoute.jsx`: redirect to `/login` if not logged in
- [x] `pages/Signup.jsx` and `pages/Login.jsx`:
  - controlled forms
  - client-side validation (same rules as backend)
  - show server error messages
  - disable the button while loading
  - redirect to `/` (dashboard) after success
- [x] Routes in `App.jsx`: `/login`, `/signup`, `/` (protected), `/notes/new`, `/notes/:id`, `/profile`, `*` (NotFound)
- [x] Basic responsive layout (works on mobile and desktop)

**Done when:** signup, login, and redirect work; opening `/` without login sends you to `/login`; refreshing the page keeps you logged in.

**Commit:** `feat: add frontend auth pages and protected routes`

---

### PHASE 7: Dashboard and Note Editor (Frontend)
**Branch:** `feature/frontend-notes`
**Goal:** Full notes management from the UI.

**Tasks**
- [x] `api/notes.api.js`: `getNotes`, `getNote`, `createNote`, `updateNote`, `deleteNote`
- [x] `pages/Dashboard.jsx`:
  - fetch my notes on load
  - show as cards (title, short text preview with HTML stripped, last updated date)
  - "Create New Note" button
  - click a card to open the editor
  - delete button on each card
  - loading state, empty state ("No notes yet. Create your first note"), error message
- [x] `components/NoteEditor.jsx` (rich text):
  - title input
  - editor toolbar: bold, italic, underline, headings, bullet list, numbered list, link
  - Save and Cancel buttons
- [x] `pages/NoteEditorPage.jsx`:
  - `/notes/new` creates a note; `/notes/:id` loads and edits a note
  - after Save or Cancel, go back to the dashboard
  - warn if title is empty
- [x] `components/ConfirmDialog.jsx` for delete confirmation
- [x] Show success and error messages (simple toast or inline message)
- [x] Optional: search bar on the dashboard (debounced, calls `?search=`)

**Done when:** create, edit, and delete all work from the UI and the list updates correctly.

**Commit:** `feat: add dashboard and rich text note editor`

---

### PHASE 8: User Profile (Optional but Recommended)
**Branch:** `feature/profile`

**Tasks**
- [x] `pages/Profile.jsx`: show name, email, and joined date
- [x] Logout button: clears token and user, redirects to `/login`
- [x] `components/Navbar.jsx`: links to Dashboard and Profile, plus Logout

**Done when:** profile shows correct data and logout works from both the navbar and the profile page.

**Commit:** `feat: add profile page and navbar`

---

### PHASE 9: Frontend Unit Tests (Jest)
**Branch:** `feature/frontend-tests`
**Goal:** Tests for important UI parts.

**Setup**
- [ ] Install `jest @testing-library/react @testing-library/jest-dom @testing-library/user-event jest-environment-jsdom babel-jest identity-obj-proxy`
- [ ] `jest.config.js` with `testEnvironment: 'jsdom'` and coverage output as `lcov`
- [ ] Mock axios and the API files. No real network calls in tests.

**Test cases to write**
- **Login:** renders fields, shows validation errors, calls login on submit, shows server error
- **Signup:** same checks as Login
- **ProtectedRoute:** redirects when not logged in, renders the page when logged in
- **Dashboard:** shows loader, renders notes, shows empty state, delete flow calls the API
- **NoteEditor:** Save calls the handler with title and content, Cancel navigates back, empty title shows an error
- **AuthContext:** login stores the token, logout clears it
- **Utils:** `stripHtml` and `formatDate`

**Done when:** all tests pass and coverage is generated (`npm test -- --coverage`).

**Commit:** `test: add frontend unit tests with jest`

---

### PHASE 10: SonarQube Integration
**Branch:** `chore/sonarqube`
**Goal:** Code quality analysis with a passing Quality Gate.

**Tasks**
- [ ] Start SonarQube: `docker run -d --name sonarqube -p 9000:9000 sonarqube:community`
- [ ] Open `http://localhost:9000` (default login `admin/admin`, change the password)
- [ ] Create a project and a token
- [ ] Add `sonar-project.properties` in the root:

```
sonar.projectKey=notes-app
sonar.projectName=Notes App
sonar.sources=backend/src,frontend/src
sonar.tests=backend/tests,frontend/src/__tests__
sonar.exclusions=**/node_modules/**,**/coverage/**,**/dist/**
sonar.javascript.lcov.reportPaths=backend/coverage/lcov.info,frontend/coverage/lcov.info
sonar.host.url=http://localhost:9000
```

- [ ] Run the scanner: `npx sonar-scanner -Dsonar.token=<YOUR_TOKEN>` (never commit the token)
- [ ] Review the report: Bugs, Vulnerabilities, Security Hotspots, Code Smells, Duplications, Coverage
- [ ] Fix all Bugs and Vulnerabilities; reduce Code Smells and duplicated code
- [ ] Configure JavaScript rules in the Quality Profile if needed
- [ ] Re-run until the **Quality Gate = Passed**
- [ ] Take a screenshot of the passed dashboard for the README

**Done when:** the Quality Gate shows Passed on the SonarQube dashboard.

**Commit:** `chore: integrate sonarqube and fix reported issues`

---

### PHASE 11: Optional Extras (Only if time remains)
**Branch:** `feature/extras`

- [ ] **Search and filter:** search by title/content, filter by date, sort by newest/oldest
- [ ] **Pagination:** `?page=1&limit=10` on `GET /notes`
- [ ] **Export:** download all notes as a JSON file
- [ ] **Import:** upload a JSON file, validate each item, create notes in bulk
- [ ] **Socket.IO:** real-time updates so a second browser tab updates when a note changes (use a room per user ID, authenticate the socket with JWT)
- [ ] Add tests for any new feature

**Commit:** `feat: add search, pagination and export/import`

---

### PHASE 12: Final Polish and Delivery
**Branch:** `release/v1.0`

- [ ] Test every screen and API manually (use the checklist in Section 8)
- [ ] Remove unused code, `console.log`, and commented code
- [ ] Update `README.md` with:
  - project description and features
  - tech stack
  - setup steps (clone, install, env, DB, run)
  - how to run tests and coverage
  - how to run SonarQube
  - API list
  - screenshots (signup, login, dashboard, editor, profile, SonarQube report)
- [ ] Make sure `.env.example` files are up to date and no secrets are committed
- [ ] Merge `release/v1.0` into `main` and tag `v1.0`
- [ ] Final run: install from scratch, start both apps, run all tests

**Commit:** `chore: prepare v1.0 release`

---

## 8. Final Manual Test Checklist

**Auth**
- [ ] Signup with valid data works
- [ ] Signup with an existing email shows an error
- [ ] Weak password and invalid email show errors
- [ ] Login with wrong password shows an error
- [ ] Logout works and protected pages are blocked after it
- [ ] Refresh keeps the session

**Notes**
- [ ] Create a note with formatted text
- [ ] Edit it, and changes are saved
- [ ] Delete it, with a confirmation first
- [ ] Cancel returns to the dashboard without saving
- [ ] Two different users cannot see each other's notes
- [ ] Empty state shows for a new user

**Logging and errors**
- [ ] Requests and responses appear in logs
- [ ] Errors are logged with Pino
- [ ] User activities are logged (signup, login, note create/update/delete)
- [ ] API errors return clean JSON messages, not stack traces

**Quality**
- [ ] Backend tests pass
- [ ] Frontend tests pass
- [ ] SonarQube Quality Gate passes

---

## 9. Git Workflow

**Branches**
- `main`: stable, final code only
- `develop`: integration branch
- `feature/*`: one per phase
- `chore/*`, `release/*`: setup and release work

**Flow**
1. `git checkout develop`
2. `git checkout -b feature/<name>`
3. Work, then commit in small steps
4. Push and open a Pull Request into `develop`
5. Merge, then pull the latest `develop` before the next phase

**Commit message format** (Conventional Commits)
- `feat: ...` new feature
- `fix: ...` bug fix
- `test: ...` tests
- `chore: ...` setup or tooling
- `docs: ...` documentation
- `refactor: ...` code cleanup

---

## 10. Security and Quality Rules

- Hash passwords with bcrypt (salt rounds from env)
- Use short-lived JWT and a strong secret from env
- Validate all input on both frontend and backend
- Sanitize rich text HTML on the backend
- Always filter notes by `user_id`
- Use helmet, CORS (only the frontend URL), and rate limiting on auth routes
- Use parameterized queries (Sequelize does this by default)
- Never log passwords, tokens, or the Authorization header
- Keep controllers thin and put logic in services
- Use consistent naming (camelCase in code, snake_case in DB)
- Write small functions and add comments only where the logic is not obvious

---

## 11. Progress Tracker

| Phase | Name | Status |
|---|---|---|
| 1 | Setup and Git | [x] |
| 2 | Backend foundation | [x] |
| 3 | Auth backend | [x] |
| 4 | Notes CRUD backend | [x] |
| 5 | Backend tests | [x] |
| 6 | Frontend auth | [x] |
| 7 | Dashboard and editor | [x] |
| 8 | Profile | [x] |
| 9 | Frontend tests | [ ] |
| 10 | SonarQube | [ ] |
| 11 | Optional extras | [ ] |
| 12 | Final polish | [ ] |

---

## 12. How to Start

Give the agent this prompt:

> Read `roadmap.md` fully. Start with **Phase 1** only. Follow all rules in Section 0. When the phase is done, tick the checkboxes, commit, give me a short summary, and wait for me to say "continue" before starting the next phase.
