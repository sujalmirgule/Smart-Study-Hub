# Smart Study Hub — Backend

Production-grade Node.js + Express + PostgreSQL + Prisma REST API backend for Smart Study Hub.

---

## 🏗️ Stack

| Layer | Technology |
|---|---|
| Runtime | Node.js 20 LTS |
| Framework | Express.js 4.x |
| ORM | Prisma 5.x |
| Database | PostgreSQL 14+ |
| Auth | JWT (access 15m + refresh 7d) |
| Password | bcryptjs (cost 12) |
| Validation | Zod |
| Security | helmet, cors, express-rate-limit |
| Real-time | Socket.io |
| Jobs | node-cron |

---

## 📁 Folder Structure

```
backend/
├── prisma/
│   ├── schema.prisma      # All models & relationships
│   └── seed.js            # Achievements + quests seed
│
├── src/
│   ├── config/
│   │   ├── db.js          # Prisma client config
│   │   └── env.js         # Zod-validated env vars
│   │
│   ├── lib/
│   │   └── prisma.js      # Prisma singleton
│   │
│   ├── middlewares/
│   │   ├── auth.middleware.js       # JWT verify → req.user
│   │   ├── error.middleware.js      # Global error handler
│   │   ├── rateLimiter.middleware.js
│   │   └── validate.middleware.js   # Zod schema validation
│   │
│   ├── validators/        # Zod schemas per module
│   ├── routes/            # Express routers (thin)
│   ├── controllers/       # HTTP in/out layer
│   ├── services/          # ALL business logic
│   ├── utils/             # Helpers
│   ├── socket/            # Socket.io setup
│   ├── app.js             # Express app config
│   └── server.js          # HTTP entry point
```

---

## 🚀 Setup

### 1. Prerequisites

- **Node.js 20+** — https://nodejs.org
- **PostgreSQL 14+** — https://www.postgresql.org/download/

### 2. Create PostgreSQL database

```sql
-- In psql or pgAdmin:
CREATE DATABASE smart_study_hub;
```

### 3. Configure environment

```bash
cp .env.example .env
```

Edit `.env` and fill in:
- `DATABASE_URL` — your PostgreSQL connection string
- `JWT_ACCESS_SECRET` — generate with: `node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"`
- `JWT_REFRESH_SECRET` — different random string

### 4. Install dependencies

```bash
npm install
```

### 5. Run database migration

```bash
npm run db:migrate
# Enter a migration name when prompted, e.g. "init"
```

Or for a quick push (no migration history):
```bash
npm run db:push
```

### 6. Seed achievements and quests

```bash
npm run db:seed
```

### 7. Start development server

```bash
npm run dev
# → http://localhost:5000
# → Health check: http://localhost:5000/health
```

---

## 📡 API Endpoints

All authenticated routes require: `Authorization: Bearer <accessToken>`

### Auth `/api/auth`
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| POST | `/register` | — | Register new user |
| POST | `/login` | — | Login, get tokens |
| POST | `/logout` | — | Clear refresh token |
| POST | `/refresh` | — | Rotate refresh token |
| POST | `/forgot-password` | — | Password reset (stubbed) |

### User `/api/user`
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/me` | ✅ | Get profile |
| PATCH | `/me` | ✅ | Update profile |
| PATCH | `/me/password` | ✅ | Change password |

### Subjects `/api/subjects`
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/` | ✅ | List subjects |
| POST | `/` | ✅ | Create subject |
| PATCH | `/:id` | ✅ | Update subject |
| DELETE | `/:id` | ✅ | Delete subject |

### Tasks `/api/tasks`
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/` | ✅ | List tasks (filter: `?done=&priority=&subject=`) |
| POST | `/` | ✅ | Create task |
| GET | `/:id` | ✅ | Get task |
| PATCH | `/:id` | ✅ | Update task |
| DELETE | `/:id` | ✅ | Delete task |
| POST | `/:id/toggle` | ✅ | Toggle done state |

### Assignments `/api/assignments`
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/` | ✅ | List (filter: `?status=&subject=`) |
| POST | `/` | ✅ | Create |
| GET | `/:id` | ✅ | Get |
| PATCH | `/:id` | ✅ | Update |
| DELETE | `/:id` | ✅ | Delete |

### Exams `/api/exams`
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/` | ✅ | List exams |
| POST | `/` | ✅ | Create exam |
| GET | `/:id` | ✅ | Get exam |
| PATCH | `/:id` | ✅ | Update |
| DELETE | `/:id` | ✅ | Delete |

### Focus Sessions `/api/focus-sessions`
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/` | ✅ | List history |
| POST | `/` | ✅ | Log completed session directly |
| POST | `/start` | ✅ | Start a new session |
| POST | `/:id/stop` | ✅ | Stop — computes actual time server-side |
| POST | `/:id/complete` | ✅ | Mark as completed |
| GET | `/stats` | ✅ | Today + week totals |
| GET | `/weekly` | ✅ | 7-day breakdown |
| DELETE | `/:id` | ✅ | Delete session |

### Analytics `/api/analytics`
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/weekly` | ✅ | 7-day study hours chart |
| GET | `/subjects` | ✅ | Per-subject study time |
| GET | `/streak` | ✅ | Current + longest streak |
| GET | `/heatmap` | ✅ | 90-day activity heatmap |
| GET | `/completion` | ✅ | Task completion rate |

### Planner `/api/planner`
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/` | ✅ | Get all planner blocks |
| POST | `/` | ✅ | Create block |
| PATCH | `/:id` | ✅ | Update block |
| DELETE | `/:id` | ✅ | Delete block |

### Revision `/api/revision`
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/` | ✅ | List revision plans |
| POST | `/generate` | ✅ | Generate plan from exam topics |
| GET | `/:id` | ✅ | Get plan |
| PATCH | `/:id` | ✅ | Update plan |
| DELETE | `/:id` | ✅ | Delete plan |

### Gamification `/api/gamification`
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/summary` | ✅ | Full gamification summary |
| GET | `/stats` | ✅ | XP, level, coins, streak |
| GET | `/achievements` | ✅ | All achievements + earned status |
| GET | `/quests/daily` | ✅ | Today's quests |
| GET | `/quests/weekly` | ✅ | This week's quests |
| POST | `/quests/:questId/claim` | ✅ | Claim quest reward |

### Friends `/api/friends`
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/` | ✅ | List friends |
| POST | `/request` | ✅ | Send request `{ email }` |
| GET | `/requests` | ✅ | Pending requests |
| PATCH | `/requests/:id/accept` | ✅ | Accept |
| DELETE | `/requests/:id` | ✅ | Reject |
| DELETE | `/:friendId` | ✅ | Remove friend |

### Resources `/api/resources`
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/` | ✅ | Saved resources |
| POST | `/` | ✅ | Save resource |
| DELETE | `/:id` | ✅ | Remove |

### Notifications `/api/notifications`
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/` | ✅ | List notifications |
| PATCH | `/:id/read` | ✅ | Mark read |
| POST | `/read-all` | ✅ | Mark all read |
| DELETE | `/:id` | ✅ | Delete |

### Notes `/api/notes`
### AI `/api/ai`
### Timetable `/api/timetable`
### Quiz `/api/quiz`
### Groups `/api/groups`
### Rooms `/api/rooms`

---

## 🔐 Authentication Flow

```
Register → POST /api/auth/register
  Body: { name, email, password }
  Returns: { accessToken, refreshToken, user }

Login → POST /api/auth/login
  Body: { email, password }
  Returns: { accessToken, refreshToken, user }

Use accessToken in all requests:
  Authorization: Bearer <accessToken>

Refresh → POST /api/auth/refresh
  Cookie: refreshToken (httpOnly) OR Body: { refreshToken }
  Returns: { accessToken, refreshToken }
```

---

## 🎮 Focus Session Accurate Tracking

```
1. Start:   POST /api/focus-sessions/start  → { id, startedAt }
2. Stop:    POST /api/focus-sessions/:id/stop
            Body: { pausedSeconds: 120 }    ← frontend tracks pause time
            Server computes: actual = floor((now - startedAt - pausedSeconds) / 60)
            If actual < 1 min → session is discarded
            If daily total would exceed 24h → clamped
3. Stats:   GET /api/focus-sessions/stats   ← always backend-computed totals
```

---

## 🗄️ Key Business Logic

- **prep_percent** on exams: always `floor(done/chapters * 100)` — client value ignored
- **streak**: increments when `lastActiveDate` was yesterday; resets if gap > 1 day
- **XP awards**: task complete (+30 XP), focus per-minute (+2), focus complete (+50)
- **Friends**: requires real user accounts — never returns mock data
- **Assignments**: stored separately from tasks, different status enum
- **Planner entries**: per-date instances, never reset old dates

---

## 🔧 Useful Commands

```bash
npm run dev          # Start dev server with hot-reload
npm run db:migrate   # Apply schema migrations
npm run db:seed      # Seed achievements + quests
npm run db:studio    # Open Prisma Studio (visual DB browser)
npm run db:reset     # DANGER: reset and re-migrate
```

---

## 🌐 Frontend Integration (Phase 2)

When ready to connect the React frontend:

1. Create `src/services/api.js` — Axios instance with `baseURL=http://localhost:5000/api`
2. Add JWT interceptor — auto-attach `Authorization: Bearer <token>`
3. Migrate auth first (login/register), store only the token in `localStorage`
4. Gradually replace AppContext state module-by-module with `useQuery` from React Query
5. Dashboard becomes a single `GET /api/analytics/...` call

The frontend's existing localStorage data is not migrated automatically — users start fresh on the backend.
