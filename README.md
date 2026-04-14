# IoBios WorkTime — Backend

REST API built with **NestJS + TypeORM + PostgreSQL**. Manages authentication, employees, schedules, time tracking, vacations, and holidays.

---

## Requirements

- Node.js 20+
- PostgreSQL 15+ (or Docker)
- npm 10+

---

## Local Development

```bash
# 1. Start the database
docker compose up -d

# 2. Install dependencies
npm install

# 3. Configure environment variables
cp .env.example .env

# 4. Start the dev server
npm run start:dev
```

API available at `http://localhost:3000/api`.  
Swagger UI at `http://localhost:3000/api/docs` (development only).

---

## Tests

```bash
npm run test        # Unit tests
npm run test:cov    # Coverage
npm run test:e2e    # E2E tests
```

---

## Environment Variables

Copy `.env.example` to `.env` and adjust the values. Variables marked with ⚠️ **must be changed before deploying to production**.

| Variable | Description | Dev example |
|---|---|---|
| `DB_HOST` | PostgreSQL host | `localhost` |
| `DB_PORT` | PostgreSQL port | `5433` |
| `DB_USERNAME` | Database user | `postgres` |
| `DB_PASSWORD` ⚠️ | Database password | `postgres` |
| `DB_NAME` | Database name | `iobios_db` |
| `DB_LOGGING` | Log SQL queries (`true`/`false`) | `false` |
| `JWT_SECRET` ⚠️ | Secret key for signing JWT tokens | see below |
| `JWT_EXPIRES_IN` | Token expiration time | `1d` |
| `PORT` | Server port | `3000` |
| `NODE_ENV` | Environment (`development`/`production`) | `development` |
| `FRONTEND_URL` | Frontend URL (for CORS) | `http://localhost:5173` |
| `ADMIN_EMAIL` | Initial admin user email | `admin@yourcompany.com` |
| `ADMIN_PASSWORD` ⚠️ | Initial admin password (optional if using Google SSO) | — |
| `GOOGLE_CLIENT_ID` | Google OAuth Client ID | from Google Cloud Console |
| `GOOGLE_CLIENT_SECRET` ⚠️ | Google OAuth Client Secret | from Google Cloud Console |
| `GOOGLE_CALLBACK_URL` | OAuth callback URL (must match Google Cloud) | `http://localhost:3000/api/auth/google/callback` |

**Generate a secure `JWT_SECRET`:**

```bash
node -e "console.log(require('crypto').randomBytes(64).toString('base64'))"
```

---

## Production Deployment

Never commit the production `.env` to the repository. Use server environment variables, a secret manager (AWS Secrets Manager, GCP Secret Manager, Vault), or CI/CD secrets instead.

**Production checklist:**

- [ ] `NODE_ENV=production`
- [ ] `JWT_SECRET` randomly generated (minimum 64 bytes)
- [ ] `DB_PASSWORD` strong and different from development
- [ ] `FRONTEND_URL` points to the real domain
- [ ] `GOOGLE_CALLBACK_URL` points to the real domain (registered in Google Cloud Console)
- [ ] Production `.env` is **not** in git
- [ ] `SeedService` stripped down to only `seedAdmin()` (see note below)

When running with `NODE_ENV=production`, the server only runs `seedAdmin()` — it creates the admin user if it doesn't exist and skips all demo data.

> **TODO before going to production:** Remove all demo-data methods from `SeedService` (employees, projects, vacations, schedules, etc.) and keep only `seedAdmin()`. Once real users are in place, `SeedModule` and `SeedService` can be deleted entirely.

---

## Google OAuth Setup

1. Go to [console.cloud.google.com](https://console.cloud.google.com) and create a project.
2. **APIs & Services → OAuth consent screen** → set type to *Internal* (Google Workspace) or *External*.
3. **APIs & Services → Credentials → Create Credentials → OAuth 2.0 Client ID**
   - Application type: **Web application**
   - Authorized redirect URIs:
     - Dev: `http://localhost:3000/api/auth/google/callback`
     - Prod: `https://yourdomain.com/api/auth/google/callback`
4. Copy the **Client ID** and **Client Secret** to your environment variables.

Only employees whose corporate email is **pre-registered** by an admin can sign in with Google. There is no open registration.

---

## Architecture

The project follows **Domain-Driven Design with Ports & Adapters** (Hexagonal):

```
src/
├── boundedContexts/
│   ├── auth/           # Authentication (password + Google SSO)
│   ├── employees/      # Employee management
│   ├── projects/       # Projects and time imputation
│   ├── schedules/      # Work schedules
│   ├── time-entries/   # Time tracking
│   ├── vacations/      # Vacations and absences
│   ├── holidays/       # Holidays and change requests
│   └── notifications/  # Real-time notifications
├── shared/             # Cross-cutting modules (DB)
└── seed/               # Dev data (skipped when NODE_ENV=production)
```

Each bounded context exposes its logic through **Use Cases** and communicates with infrastructure only via **interfaces (Ports)**.
