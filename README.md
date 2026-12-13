# TeamFlow

TeamFlow is a full-stack team task-management and collaboration application. Teams create
projects, assign and track tasks, discuss work in comments, and stay informed through
in-application notifications — with role-based access throughout.

## Features

- **Authentication** — register/login with bcrypt-hashed passwords, `httpOnly` JWT cookie
  sessions, and token-version invalidation on password change (other sessions are signed out)
- **Teams** — create teams, invite members by email, change roles (owner / manager / member),
  transfer ownership, remove members
- **Projects** — scoped to teams; status workflow (planning → active / on hold → completed),
  deadlines with overdue detection, task-progress statistics; managers-only edits, cascade delete
- **Tasks** — status workflow (todo → in progress → in review → completed), priorities,
  assignees (team members can only assign to themselves), due dates, comment counts
- **Collaboration** — task comments with edit history, and a per-task activity timeline
  (creation, assignment, status changes, comments)
- **Notifications** — assignment/comment/status/project/team events with unread badge in the
  app shell, All/Unread views, mark read / mark all read / delete, and deep links back into the app
- **Dashboard** — personal stats, task overview by status and priority, upcoming deadlines,
  project progress, and recent activity across your teams
- **Profile & settings** — name, bio, avatar color, password change, and per-category
  notification preferences (enforced server-side when notifications are created)

Access control is consistent everywhere: non-members cannot see team-scoped resources
(inaccessible IDs return `404`, not `403`), and writes are limited to the roles allowed per resource.

## Tech stack

| Layer | Technologies |
| --- | --- |
| Client | React 19, Vite 8, React Router 7, Axios, Lucide icons, plain CSS (design tokens) |
| Server | Node.js ≥ 20, Express 5, Mongoose 9 / MongoDB, JWT, bcryptjs, helmet, cors, express-rate-limit, express-validator |
| Tests | Vitest + Supertest (server, against a dedicated `*_test` database) |

## Getting started

Prerequisites: Node.js ≥ 20 and a running MongoDB instance.

### 1. Configure the server

```bash
cd server
cp .env.example .env   # then edit the values below
```

| Variable | Purpose |
| --- | --- |
| `NODE_ENV` | `development` / `test` / `production` |
| `PORT` | API port (default `5000`) |
| `CLIENT_URL` | Comma-separated allowed frontend origins (required in production) |
| `MONGODB_URI` | Development/production database URI |
| `MONGODB_URI_TEST` | Test database URI — **must end with `_test`**; tests refuse to run otherwise |
| `JWT_SECRET` | At least 32 characters; generate with `node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"` |
| `JWT_EXPIRES_IN` | Token lifetime, e.g. `7d` |

### 2. Install and run

Terminal 1 — API (http://127.0.0.1:5000):

```bash
cd server
npm install
npm run dev        # nodemon; or: npm start
```

Terminal 2 — client (http://localhost:5173, proxies `/api` to the server):

```bash
cd client
npm install
npm run dev
```

Open http://localhost:5173, register an account, create a team, invite a second user,
then add a project and tasks.

Production: build the client with `npm run build` in `client/`, serve `dist/` from any
static host, and set `CLIENT_URL` on the server to that origin. The API trusts proxy
headers only in production mode.

## Scripts

Client (`client/package.json`): `npm run dev`, `npm run build`, `npm run preview`, `npm run lint`

Server (`server/package.json`): `npm run dev`, `npm start`, `npm test` (Vitest, 69 tests),
`npm run test:watch`

## API overview

All endpoints except registration/login live under `/api` and require authentication.

| Area | Endpoints |
| --- | --- |
| Auth | `POST /auth/register`, `POST /auth/login`, `POST /auth/logout`, `GET /auth/me` |
| Users | `GET /users/me`, `PATCH /users/me`, `PATCH /users/me/password`, `GET /users/lookup?email=` |
| Teams | `GET/POST /teams`, `GET/PATCH /teams/:teamId`, `POST /teams/:teamId/members`, `PATCH/DELETE /teams/:teamId/members/:userId`, `PATCH /teams/:teamId/owner` |
| Projects | `GET/POST /projects` (`?q, team, status, page, limit`), `GET/PATCH/DELETE /projects/:projectId` |
| Tasks | `GET/POST /tasks` (`?q, project, team, assignee, status, priority, page, limit`), `GET/PATCH/DELETE /tasks/:taskId` |
| Comments | `GET/POST /tasks/:taskId/comments`, `PATCH/DELETE /comments/:commentId` |
| Activity | `GET /activities` (`?team, project, task, page, limit`) |
| Notifications | `GET /notifications` (`?unread=true, page, limit`), `GET /notifications/unread-count`, `PATCH /notifications/read-all`, `PATCH /notifications/:id/read`, `DELETE /notifications/:id` |
| Dashboard | `GET /dashboard` |

Health check: `GET /api/health` (reports environment and database connectivity).

## Security notes

- Passwords: bcrypt (cost 12), strength/length rules enforced server-side
- Sessions: `httpOnly` cookie with `SameSite` handling plus bearer-token support;
  origin verification middleware and an allow-listed CORS policy (credentials enabled)
- Hardening: `helmet`, rate limiting on `/api`, 1 MB JSON body limit, `x-powered-by` disabled
- Authorization: every read is team-membership scoped; mutations check the caller's role
  (`server/services/*AccessService.js`); notification preferences filter recipients at creation time

## Project structure

```text
TeamFlow/
├── client/                  # React + Vite SPA
│   └── src/
│       ├── api/             # Axios layer (auth, dashboard, teams, projects, tasks, comments, activities, notifications, users)
│       ├── components/      # Shell, forms, dashboard/, teams/, projects/, tasks/, notifications/
│       ├── context/         # Auth provider
│       ├── hooks/           # useDebouncedValue, useDocumentTitle
│       ├── pages/           # Login, Register, Dashboard, Teams, TeamDetail, Projects, ProjectDetail,
│       │                    # Tasks, TaskDetail, Notifications, Profile
│       ├── routes/          # ProtectedRoute, GuestRoute, RootRedirect
│       ├── styles/          # tokens, base, components, layout, auth, dashboard, teams, projects,
│       │                    # tasks, collaboration, notifications, profile
│       └── utils/           # errors, format, validation
└── server/                  # Express + Mongoose API
    ├── config/              # env validation, database connection
    ├── controllers/         # auth, user, team, project, task, comment, activity, notification, dashboard
    ├── middleware/          # auth, validation, errors, rate limiting, origin verification
    ├── models/              # User, Team, Project, Task, Comment, Notification, Activity
    ├── routes/validators/   # Route wiring + express-validator rules
    ├── services/            # Access checks, activities, notifications, cascades, dashboard stats
    ├── tests/               # Vitest suites (auth, models, teams, projects, tasks, comments, collaboration, dashboard)
    └── utils/               # AppError, pagination, tokens, cookies, constants, password policy
```

## Development journey

The project was built in phases: API foundation, models, auth, then teams → projects →
tasks → comments/activity/notifications → dashboard on the server; followed by the React
frontend in the same order (auth/shell, dashboard, teams, projects, tasks, comments &
activity, notifications, profile) and this final documentation/QA pass.
