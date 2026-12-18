# Language API

NestJS backend for the Language learning platform. It manages learner registration, PostgreSQL-backed sessions, password recovery and the administrator directory. The API runs and tests independently of the CMS.

[Change history and current progress](CHANGELOG.md) · [Developer guide](CONTRIBUTING.md)

## First-time setup

Run commands from this repository root. The tested environment uses Node.js 24, npm 11 and PostgreSQL 18. Put `psql` on PATH or set `PSQL` to its executable path.

```bash
npm ci
```

### New local databases

For a fresh installation, create a temporary `.env` with the following keys. Fill in the last two values locally using a PostgreSQL login that can create databases and roles.

```dotenv
DB_HOST=localhost
DB_PORT=5432
DB_USERNAME=
DB_PASSWORD=
```

Run `npm run db:setup` once. It connects to the local `postgres` database, creates `language` and `language_test`, and generates separate runtime and migration logins. It refuses to replace existing databases, roles or configuration. The checked-in `.env.example` illustrates the resulting runtime configuration and cannot be used as bootstrap input.

### Existing databases

If setup has already run, keep the existing private files. For a new checkout against existing databases, restore these files securely or configure matching connection URLs with the database owner.

| File | Purpose |
| --- | --- |
| `.env` | Runtime `DATABASE_URL`, port and development mail settings |
| `.env.migrate` | Owner URL for development migrations and admin promotion |
| `.env.test` | Restricted test URL for `language_test_app` |
| `.env.test.migrate` | Test owner URL for `language_test_owner` |

Each file uses the variable `DATABASE_URL`. Keep credentials and previews private. The setup script also preserves the original privileged credentials in `.env.bootstrap`. Remove that copy after storing the credentials securely.

### Generate, migrate and run

Unset any inherited `DATABASE_URL` so each command reads the intended file. Run these steps in order, continuing only when each succeeds.

```bash
unset DATABASE_URL
npm run db:generate
npm run db:test
npm run check
npm run db:migrate
npm run start:dev
```

Check [GET /health](http://localhost:3000/health). The default port is 3000. For subsequent starts, run `npm run start:dev`.

## Development workflow

- `npm run db:generate` regenerates the Prisma client after [schema](prisma/schema.prisma) changes.
- `npm run db:test` applies [migrations](prisma/migrations) to the test database. It does not run tests.
- `npm run check` type-checks, builds and runs integration tests using the local test database.
- `npm run db:migrate` applies reviewed migrations to the development database.

## Administrator access

Public registration creates learners. To promote an existing account you control, replace the sample email and run the following from the API checkout.

```bash
unset DATABASE_URL
npm run admin -- you@example.com
```

Refresh the account page to see the admin link. The restricted runtime login cannot change roles.

## Local password recovery

Set `NODE_ENV=development` and `LOCAL_EMAIL_PREVIEW=true` in `.env`. Request a reset from the CMS and open the complete link in `.mail-preview/`, including the fragment after `#`. It expires after 15 minutes. Set `CMS_ORIGIN` if the CMS runs somewhere other than `http://localhost:5173`.

## HTTP contract

Send JSON for POST requests. Successful responses wrap data with statusCode and message. Validation failures return 400. Missing or expired sessions return 401. Signed-in learners receive 403 for admin routes. Rate limiting is per endpoint and connecting IP in this local setup.

| Route | Request and behavior |
| --- | --- |
| POST /auth/signup | username (2–60), email and password (12–128). Creates a learner. Duplicate email returns 409. |
| POST /auth/login | email and password. Sets a seven-day HttpOnly language_sid cookie. |
| GET /auth/me | Current id, email, username, role and createdAt. |
| POST /auth/logout | Empty JSON object. Revokes the session and clears the cookie. |
| POST /auth/forgot | email. Generic response with local preview enabled. |
| POST /auth/reset | token and new password. Consumes the link and revokes all sessions. |
| GET /user?q=lee&page=1 | ADMIN only. Returns items, total, page and pageSize (20). |

Passwords use salted scrypt. Only token digests are persisted in PostgreSQL. The account role is read on every authenticated request.

## Before public deployment

Replace development mail preview with SMTP. Recovery returns 503 outside preview mode until delivery is configured. Set NODE_ENV=production for Secure cookies and use HTTPS. Configure per-client throttling behind the CMS proxy before scaling beyond local development. Schedule cleanup of expired sessions and local previews. No Redis dependency is required for Phase 1.
