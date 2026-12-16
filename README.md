# TaskFlow: Project Management Platform

A lightweight, Jira/Trello-style project management application. Users register, create projects, invite members, and track tasks with search, filtering, and pagination.

The main engineering focus is **Policy-Based Access Control (PBAC)**. Every authorization decision goes through one centralized engine, `authorize(user, action, resource)`, driven by a YAML policy file. There are no roles anywhere in the code or schema.

- **Backend:** FastAPI, SQLAlchemy 2, Alembic, MySQL 8
- **Frontend:** React (Vite, plain JavaScript), React Router, TanStack Query, Tailwind CSS
- **Auth:** JWT stored in an `httpOnly` cookie, with a server-side revocation list for logout
- **Run everything:** `docker compose up --build`

---

## Table of contents

1. [Features](#features)
2. [Quick start (Docker)](#quick-start-docker)
3. [Architecture](#architecture)
4. [Technology choices](#technology-choices)
5. [Policy-Based Access Control](#policy-based-access-control)
6. [Authentication and session security](#authentication-and-session-security)
7. [Database design](#database-design)
8. [API documentation](#api-documentation)
9. [Local development without Docker](#local-development-without-docker)
10. [Environment variables](#environment-variables)
11. [Testing](#testing)
12. [Assumptions](#assumptions)
13. [Trade-offs considered](#trade-offs-considered)
14. [Future improvements](#future-improvements)

---

## Features

**Authentication:** registration, login, logout, protected APIs, bcrypt password hashing, JWT validation, token revocation on logout.

**Projects:** create, view, update, delete; add and remove members by email. A user only ever sees projects they belong to.

**Tasks:** create, view, update, delete; search by title and description; filter by status, priority, and assignee; paginated listings. Fields: title, description, assignee, priority (`low`/`medium`/`high`), status (`todo`/`in_progress`/`completed`), due date, and timestamps.

**Dashboard:** total, active, and pending projects and tasks, plus completed tasks and an overall completion bar.

**UX:** form validation, loading indicators, empty states, error states, toast feedback, and a responsive layout.

**Bonus items implemented:** configurable PBAC engine (YAML policies), audit-friendly structured request logging, token revocation, health and readiness probes, Swagger/OpenAPI documentation.

---

## Quick start (Docker)

Requirements: Docker with Docker Compose v2.

```bash
git clone <your-repo-url>
cd <repo>
docker compose up --build
```

No `.env` file is needed: every variable has a safe development default.

| Service | URL |
|---|---|
| Web app | http://localhost:3000 |
| API docs (Swagger UI) | http://localhost:8000/docs |
| API docs (ReDoc) | http://localhost:8000/redoc |
| OpenAPI JSON | http://localhost:8000/api/v1/openapi.json |
| Liveness / readiness | http://localhost:8000/health, http://localhost:8000/health/ready |
| MySQL (host access) | `localhost:3307` |

On first start the backend waits for MySQL, applies the Alembic migrations, and then starts the API. The frontend container serves the built app with nginx and proxies `/api` to the backend, so the browser only talks to one origin.

Useful commands:

```bash
docker compose logs -f backend     # follow API logs
docker compose down                # stop, keep the database
docker compose down -v             # stop and delete the database volume
```

To override defaults, copy `.env.example` to `.env` in the repo root. In particular, set a real `SECRET_KEY` for anything beyond local use.

### Trying the access rules

1. Register two users (use a private window for the second one).
2. As user A, create a project and add user B by email.
3. As user B, notice: no Edit or Delete on the project, no member management, and status dropdowns only on tasks B created or is assigned to.
4. As user A, remove user B. The project disappears for B, and a direct link returns "Not found".

---

## Architecture

```
 Browser
    │  same origin (cookie is first-party)
    ▼
 nginx :3000 ── serves the React build (SPA fallback)
    │  /api/*  (reverse proxy)
    ▼
 FastAPI :8000
    │
    ├── api/            routers + dependencies: parse request, call one service, wrap response
    ├── services/       business logic, transactions, calls authorize()
    ├── authorization/  PBAC engine, YAML policies, context builders (no DB, no HTTP)
    ├── repositories/   all SQL lives here, never commits
    ├── models/         SQLAlchemy 2.0 declarative models
    ├── schemas/        Pydantic request/response models
    └── core/           config, security (JWT, hashing), exceptions, logging
    │
    ▼
 MySQL 8 (utf8mb4)
```

### Request flow

`Router → Service → (authorize + Repository) → Database`

- **Routers** contain no SQL and no permission logic. They validate input through Pydantic schemas and hand over to a service.
- **Services** load the data a decision needs, call `authorize(user, action, resource)`, apply the change, and commit **once** per use case, so multi-step operations are atomic.
- **Repositories** do database access only. They flush but never commit.
- **The authorization package** is a pure function of plain dictionaries: no database, no FastAPI. That keeps it trivially unit-testable.
- **Exceptions** are domain exceptions (`NotFoundError`, `ForbiddenError`, ...) raised anywhere and translated into one consistent JSON error shape by centralized handlers. Services never import HTTP types.

### Backend structure

```
backend/
├── app/
│   ├── main.py                  # App factory, CORS, request-ID logging, health checks
│   ├── core/                    # config.py, security.py, exceptions.py, logging.py
│   ├── db/                      # base.py (Base + naming convention), session.py
│   ├── models/                  # user, project (+ membership), task, token_blocklist, enums
│   ├── schemas/                 # common (envelopes, pagination), auth, user, project, task, dashboard
│   ├── repositories/            # user, project, task, token
│   ├── services/                # auth, project, task, dashboard, project_access
│   ├── authorization/           # actions.py, policies.py, policies.yaml, engine.py, context.py
│   └── api/                     # deps.py, cookies.py, responses.py, v1/{auth,projects,tasks,dashboard,router}.py
├── alembic/                     # env.py and versions/0001_initial_schema.py
├── tests/
├── Dockerfile
├── entrypoint.sh                # applies migrations (with retry), then starts uvicorn
└── requirements.txt
```

### Frontend structure

```
frontend/src/
├── api/             # Axios client (envelope unwrapping, ApiError) + one module per resource
├── context/         # Auth (session restore), Toast
├── hooks/           # TanStack Query hooks per resource, useDebounce, useAuth, useToast
├── lib/             # Zod schemas, date and label formatting, class helpers
├── components/
│   ├── ui/          # Button, Input, Select, Modal, ConfirmDialog, Badge, Pagination, EmptyState, ErrorState, ...
│   ├── layout/      # AppLayout, Navbar, ProtectedRoute
│   ├── projects/    # ProjectCard, ProjectFormModal, MembersPanel
│   └── tasks/       # TasksSection (search/filter/paginate), TaskList, TaskFormModal, StatusSelect
└── pages/           # Login, Register, Dashboard, Projects, ProjectDetail, TaskDetail, NotFound
```

Pages compose components, components call hooks, hooks call the API modules. Nothing outside `api/` talks to Axios directly. Every list screen handles loading, error, empty, and "no matching results" states the same way.

---

## Technology choices

| Choice | Why |
|---|---|
| **FastAPI** | Typed request validation, automatic OpenAPI/Swagger, simple dependency injection for auth and services. |
| **SQLAlchemy 2.0 + Alembic** | Explicit, reviewable migrations; the schema is created only by migrations, never by `create_all()`. |
| **MySQL 8** | Approved option. Run as `utf8mb4` with InnoDB, `CHECK` constraints, and named foreign keys. |
| **bcrypt (passlib)** | Salted, deliberately slow password hashing. Algorithm isolated in one module. |
| **python-jose (HS256)** | Signed JWTs with `sub`, `jti`, `exp`, and `type` claims. |
| **YAML policy file** | Authorization rules are data, not code, and are validated at startup. |
| **React + Vite (JavaScript)** | Fast SPA with no server-rendering complexity needed for an authenticated app. |
| **TanStack Query** | Server-state caching, loading/error states, and cache invalidation after mutations. |
| **React Hook Form + Zod** | Fast forms with schema validation that mirrors backend rules. |
| **Tailwind CSS** | Responsive, consistent styling without hand-maintained CSS files. |
| **nginx** | Serves the static build and reverse-proxies `/api`, giving a single origin. |

---

## Policy-Based Access Control

Authorization is **attribute-based and centralized**, and **no roles are stored anywhere**. "Owner", "creator", and "assignee" are relationships derived from the data. The same user can be an owner in one project and a plain member in another.

```python
authorize(user, Action.TASK_DELETE, task_resource(task_attrs, project, member_ids))
```

### How the engine decides

1. The default is **deny**.
2. Any matching **deny** policy wins immediately (deny overrides allow).
3. Otherwise the request is allowed if at least one **allow** policy matches.

Policies live in `backend/app/authorization/policies.yaml`. Conditions compare attributes (`$user.id`, `$project.owner_id`, `$project.member_ids`, `$task.status`, ...) with operators (`eq`, `ne`, `in`, `not_in`, `is_null`, `not_null`, `truthy`, `falsy`) and can be combined with `all` / `any`. The file is validated when the app starts, so a typo stops the container instead of failing at request time.

```yaml
- id: task-delete-owner-only
  action: "task:delete"
  effect: allow
  message: Only the project owner can delete tasks
  condition: { left: "$user.id", op: eq, right: "$project.owner_id" }

- id: task-delete-only-when-todo
  action: "task:delete"
  effect: deny
  message: Only tasks with status Todo can be deleted
  condition: { left: "$task.status", op: ne, right: todo }
```

### Required policies and where they are enforced

| Requirement | Policy ids | Result when denied |
|---|---|---|
| A user can only view projects they are a member of | `project-view-members-only` | 404 (the project's existence is not revealed) |
| Only the owner may update a project | `project-update-owner-only` | 403 |
| Only the owner may delete a project | `project-delete-owner-only` | 403 |
| Only members may create tasks | `task-create-members-only` | 403 |
| Task update: creator **or** assignee | `task-update-creator-or-assignee` | 403 |
| Task delete: status is Todo **and** requester is owner | `task-delete-owner-only`, `task-delete-only-when-todo` | 403 |
| Task completion: needs an assignee and all required info | `task-complete-requires-assignee`, `task-complete-requires-details` | 422 |

Additional policies: only the owner manages members, members-only task viewing, and a global deny for inactive accounts.

Two details worth knowing:

- **Completion is evaluated against the task's state after the change.** "Assign and complete" in one request works, and "unassign while completing" is rejected.
- **Lists are filtered in SQL, not per row.** Listing projects uses the same membership rule as `project:view` as a query filter, so it scales. `authorize()` guards single-resource access.

---

## Authentication and session security

- **Token transport:** the API sets the JWT in an **`httpOnly`, `SameSite=Lax` cookie** scoped to `/api/v1`, so JavaScript can never read it and a script injected by XSS cannot steal it. `Secure` is enforced in production.
- **Header fallback:** `Authorization: Bearer <token>` also works (used by Swagger, Postman, and tests).
- **CSRF protection:** `SameSite=Lax` plus an **origin check**. State-changing requests authenticated by cookie must come from an allowed origin (`CORS_ORIGINS`) or the API's own origin. Header-authenticated requests skip this check because they don't rely on ambient credentials.
- **Logout:** the token's `jti` is stored in `token_blocklist` until it would have expired, and the cookie is cleared. Every protected request checks the blocklist.
- **Login hardening:** identical error for unknown email and wrong password, and a dummy hash verification keeps response times similar.
- **Passwords:** 8 to 72 characters, with at least one letter and one number (72 is bcrypt's byte limit, enforced explicitly).
- **Startup guard:** in `APP_ENV=production` the app refuses to boot with a placeholder or short `SECRET_KEY`, or with `COOKIE_SECURE=false`.
- The login response also includes the token in its body, for non-browser API clients. The web app discards it and never stores it.

---

## Database design

```
users ──────────────┐
  id PK             │ 1
  email UNIQUE      │
  full_name         ▼ N                           N ┌──────────────────┐
  hashed_password   projects ─────────────────────► │ project_members  │ (PK: project_id + user_id)
  is_active           id PK            1          N │  project_id FK   │
  timestamps          name                          │  user_id    FK   │
                      description                   │  joined_at       │
                      status (active|archived)      └──────────────────┘
                      owner_id FK → users (RESTRICT)
                      timestamps
                           │ 1
                           ▼ N
                      tasks
                        id PK
                        project_id FK → projects (CASCADE)
                        title, description
                        status (todo|in_progress|completed)
                        priority (low|medium|high)
                        due_date
                        assignee_id   FK → users (SET NULL)
                        created_by_id FK → users (RESTRICT)
                        timestamps

token_blocklist: id, jti UNIQUE, expires_at (indexed), created_at
```

Design decisions:

- **The owner is also a row in `project_members`.** "Projects visible to me" is then a single indexed membership lookup, while ownership is checked separately through `projects.owner_id`.
- **Enums are `VARCHAR` plus `CHECK` constraints,** not native MySQL `ENUM` columns, which are painful to alter in migrations. The database still rejects invalid values.
- **Deliberate foreign key rules:** deleting a project cascades to its members and tasks. Deleting a user is *restricted* while they own projects or created tasks, and *nulls* `assignee_id` on tasks assigned to them.
- **Composite indexes** on `(project_id, status)` and `(project_id, priority)` serve the filtered task listing. Foreign key columns are indexed.
- **Explicit constraint names** (SQLAlchemy naming convention) make migrations predictable and constraints droppable.
- **Migrations:** `backend/alembic/versions/`. They apply with `alembic upgrade head` (automatic in Docker), and `alembic check` verifies the models and migrations agree.

---

## API documentation

Interactive documentation is generated from the code: **Swagger UI at `/docs`**, and the OpenAPI document at `/api/v1/openapi.json`. To use Postman, choose **Import → Link** and paste the OpenAPI URL. In Swagger, log in via `POST /auth/login` (the cookie is then sent automatically) or use the **Authorize** button with a Bearer token.

### Endpoints (all under `/api/v1`)

| Method | Path | Description | Success |
|---|---|---|---|
| POST | `/auth/register` | Create account (also signs in) | 201 |
| POST | `/auth/login` | Sign in | 200 |
| POST | `/auth/logout` | Revoke the current token | 200 |
| GET | `/auth/me` | Current user | 200 |
| GET | `/dashboard/stats` | Counts for the current user's projects and tasks | 200 |
| GET | `/projects` | List my projects (`page`, `page_size`, `status`, `search`) | 200 |
| POST | `/projects` | Create a project (caller becomes owner) | 201 |
| GET | `/projects/{id}` | Project details with members | 200 |
| PATCH | `/projects/{id}` | Update (owner only) | 200 |
| DELETE | `/projects/{id}` | Delete (owner only) | 204 |
| GET | `/projects/{id}/members` | List members | 200 |
| POST | `/projects/{id}/members` | Add member by email (owner only) | 201 |
| DELETE | `/projects/{id}/members/{user_id}` | Remove member (owner only) | 200 |
| GET | `/projects/{id}/tasks` | List tasks (`page`, `page_size`, `search`, `status`, `priority`, `assignee_id`) | 200 |
| POST | `/projects/{id}/tasks` | Create task | 201 |
| GET | `/projects/{id}/tasks/{task_id}` | Task details | 200 |
| PATCH | `/projects/{id}/tasks/{task_id}` | Partial update | 200 |
| DELETE | `/projects/{id}/tasks/{task_id}` | Delete (owner, status Todo) | 204 |
| GET | `/health`, `/health/ready` | Liveness / readiness (outside `/api/v1`) | 200 / 503 |

### Response formats

```jsonc
// Success
{ "success": true, "data": { ... }, "message": "Task created" }

// Paginated list: page_size defaults to 10 (max 100)
{ "success": true, "data": [ ... ],
  "meta": { "page": 1, "page_size": 10, "total": 42, "total_pages": 5 } }

// Error
{ "success": false,
  "error": { "code": "forbidden", "message": "Only the project owner can update this project",
             "details": { "policy": "project-update-owner-only", "action": "project:update" } } }
```

### Status codes

| Code | Meaning |
|---|---|
| 200 / 201 / 204 | OK / created / deleted with no body |
| 400 | Bad request |
| 401 | Missing, invalid, expired, or revoked credentials |
| 403 | Authenticated, but a policy denied the action (or the request origin is not allowed) |
| 404 | Not found, **including projects the caller is not a member of** |
| 409 | Conflict (duplicate email, already a member) |
| 422 | Validation error, or a business rule failed (e.g. completion rules, assignee not a member) |
| 500 | Unexpected error (details are logged, never returned) |

A `PATCH` distinguishes an **omitted** field from an explicit `null`. For example, `{"assignee_id": null}` unassigns the task, and leaving the field out leaves it untouched. An empty `PATCH` body is rejected with 422.

Every response carries an `X-Request-ID` header that also appears in the server log line for that request.

---

## Local development without Docker

### Backend

Requires Python 3.11+ and a running MySQL 8.

```bash
# MySQL for local development
docker run -d --name pm-mysql -p 3306:3306 \
  -e MYSQL_ROOT_PASSWORD=root -e MYSQL_DATABASE=pm_platform \
  mysql:8.0 --character-set-server=utf8mb4 --collation-server=utf8mb4_unicode_ci

cd backend
python3 -m venv venv
source venv/bin/activate            # Windows: venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env                # then adjust values
alembic upgrade head
uvicorn app.main:app --reload       # http://localhost:8000/docs
```

### Frontend

Requires Node 20+.

```bash
cd frontend
cp .env.example .env                # VITE_API_URL=/api/v1
npm install
npm run dev                         # http://localhost:3000
```

The Vite dev server proxies `/api` to `http://localhost:8000`, so the cookie stays first-party. To point it elsewhere, set `VITE_PROXY_TARGET`.

Note: if the frontend is served from an origin other than `http://localhost:3000` or `http://localhost:5173`, add it to `CORS_ORIGINS` in the backend configuration, because the CSRF origin check uses that list.

---

## Environment variables

### Backend (`backend/.env.example`)

| Variable | Default | Description |
|---|---|---|
| `APP_NAME` | Project Management Platform | Shown in the API docs |
| `APP_ENV` | `development` | `development`, `testing`, or `production` (enables startup safety checks) |
| `DEBUG` | `false` | Logs SQL statements when true |
| `LOG_LEVEL` | `INFO` | Python log level |
| `DATABASE_URL` | `mysql+pymysql://root:root@localhost:3306/pm_platform?charset=utf8mb4` | SQLAlchemy connection URL |
| `SECRET_KEY` | placeholder | JWT signing key. Must be random and 32+ characters in production. Generate with `python -c "import secrets; print(secrets.token_hex(32))"` |
| `JWT_ALGORITHM` | `HS256` | JWT signing algorithm |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | `30` | Session lifetime |
| `CORS_ORIGINS` | `http://localhost:3000` | Comma-separated allowed origins (also used for the CSRF origin check) |
| `COOKIE_NAME` | `access_token` | Session cookie name |
| `COOKIE_SECURE` | `false` | Send the cookie over HTTPS only. **Required** in production |
| `COOKIE_SAMESITE` | `lax` | `lax`, `strict`, or `none` (`none` requires `COOKIE_SECURE=true`) |
| `POLICY_FILE` | `app/authorization/policies.yaml` | Path to the PBAC policy file |

### Docker Compose (root `.env.example`, all optional)

`MYSQL_ROOT_PASSWORD`, `MYSQL_DATABASE`, `MYSQL_USER`, `MYSQL_PASSWORD`, `SECRET_KEY`, `ACCESS_TOKEN_EXPIRE_MINUTES`, `CORS_ORIGINS`, `COOKIE_SECURE`, `APP_ENV`, `DEBUG`, `LOG_LEVEL`. Compose assembles `DATABASE_URL` from the MySQL values, so avoid `@ : / ? #` in `MYSQL_PASSWORD`.

### Frontend (`frontend/.env.example`)

| Variable | Default | Description |
|---|---|---|
| `VITE_API_URL` | `/api/v1` | API base path (relative, so the proxy and nginx both work) |
| `VITE_PROXY_TARGET` | `http://localhost:8000` | Dev-server proxy target (dev only) |

---

## Testing

```bash
cd backend
source venv/bin/activate
pytest -v
```

The suite is organized as:

- `tests/unit/test_policies.py`: the PBAC engine, one test per policy including the deny-overrides-allow and default-deny behaviour.
- `tests/api/`: HTTP-level tests for authentication, projects, and tasks, checking status codes and every access rule end to end.

Frontend quality gates: `npm run lint` and `npm run build`.

---

## Assumptions

The assignment leaves some points open. These are the choices made:

1. **Ownership:** the user who creates a project is its owner. There is a single owner per project, ownership cannot be transferred, and the owner cannot be removed.
2. **"All required task information" for completion** means the task has an assignee, a description, and a due date.
3. **Viewing tasks** requires project membership. Members can see all tasks in the project.
4. **Task update** requires being the creator or the assignee, and still being a project member (so a removed member cannot keep editing).
5. **The assignee must be a project member.** Otherwise tasks could be assigned to people who cannot see them.
6. **Project visibility returns 404 for non-members**, not 403, so project ids cannot be probed.
7. **Members are added by email** and must already have an account (there is no invitation flow).
8. **Removing a member** unassigns their non-completed tasks. Completed tasks keep their assignee as history.
9. **Completion rules apply to the resulting state,** so they also guard later edits that would break a completed task (for example, clearing its due date).
10. **Status changes are a normal update:** the task creator or assignee may change status. Archived projects remain editable.
11. **There is no user-deletion or account-management API,** which is why user foreign keys use `RESTRICT` and `SET NULL`.

---

## Trade-offs considered

| Decision | Benefit | Cost |
|---|---|---|
| **httpOnly cookie instead of a header token in `localStorage`** | The token is unreachable by injected scripts. | Introduces CSRF concerns, handled with `SameSite=Lax` plus an origin check, and prefers a single-origin deployment (nginx proxy). |
| **Stateless JWT plus a blocklist** | Real logout and revocation. | One indexed database lookup per authenticated request; expired rows need periodic cleanup (`TokenRepository.purge_expired`). |
| **No refresh tokens** | Simpler session model. | Users must log in again after 30 minutes. |
| **Custom PBAC engine over Casbin or OPA** | Small, readable, fully explainable, no extra dependency or service. | Fewer features than a mature policy language. |
| **Authorization via `authorize()` per resource, SQL filters for lists** | Lists stay fast. | The list filter and the policy for the same rule must be kept consistent. |
| **Offset pagination** | Simple, supports page numbers. | Gets slower on very deep pages; keyset pagination is the scaling path. |
| **`LIKE` search** | Works anywhere, case-insensitive under `utf8mb4_unicode_ci`, wildcard-safe. | Cannot use a normal index; a `FULLTEXT` index would be the next step. |
| **`VARCHAR` + `CHECK` instead of `ENUM`** | Easy migrations. | Allowed values are duplicated in code and constraints (kept in sync by the initial migration). |
| **Migrations run on container start** | Zero-step setup. | With several replicas starting at once they would race; production should run migrations as a one-off job. |
| **Synchronous SQLAlchemy** | Simpler, fewer pitfalls; FastAPI runs sync handlers in a threadpool. | Less concurrency headroom than a fully async stack. |
| **No rate limiting on login** | Less infrastructure. | Brute-force protection belongs at the gateway or via a limiter in production. |
| **Plain JavaScript frontend** | Lower setup overhead. | No compile-time type checking; mitigated by Zod schemas for forms and the backend re-validating everything. |
| **Members added only if the user exists** | Simple invite flow. | Reveals whether an email is registered, which is acceptable for an owner-only action. |

---

## Future improvements

- Refresh tokens and login rate limiting
- Email notifications and an activity timeline (audit log)
- Drag-and-drop Kanban board for status changes
- WebSocket live updates for task changes
- Redis caching for dashboard statistics and background jobs for token cleanup
- `FULLTEXT` search and keyset pagination
- Ownership transfer and an invitation flow for users without accounts
