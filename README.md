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

## IELTS Reading pilot

Run `npm run db:generate`, `npm run db:test` and `npm run db:migrate` after installing dependencies. Migration 202612180001_reading adds the content and attempt tables alongside existing accounts. Run `npm run build` then `npm run db:reading` once to publish [The station garden](prisma/reading.json) locally. Repeating the seed preserves subsequent edits. Start the matching API before the CMS. Back up the database before deployment. On rollback, restore the previous apps together and leave these additive tables intact to retain work.

| Route | Contract |
| --- | --- |
| GET /tests | Public latest published lessons with id, title and lesson. |
| GET /tests/drafts and /tests/drafts/:id | Editors and admins only. List draft metadata or retrieve id, version and draft. |
| POST /tests/drafts | Create a draft using the [sample payload](prisma/reading.json). Question order follows array order. Each choice index starts at zero. Use -1 for a missing key in a draft. |
| POST /tests/drafts/:id | Replace the draft with {version, draft}. A stale version returns 409. |
| POST /tests/drafts/:id/publish | Send {version}. Validate the lesson, passage, questions, options, keys, explanations and exact quotes. Return a revision id. Repeating this version returns the same id. |
| POST /attempts | Send {testId}. Start or resume the signed-in user's open attempt on the latest published revision. Returns {id}. |
| GET /attempts and /attempts/:id | Own history or a single attempt with version, timestamps, passages, questions and choices. Only submitted attempts include keys, explanations and evidence. Another user's attempt returns 404. |
| POST /attempts/:id/answers | Send {questionId, choice, version}. Save one answer in PostgreSQL and return the incremented version. A stale or finalized write returns 409. |
| POST /attempts/:id/submit | Send {version}. Finalize atomically and return id, score and submittedAt. Repeating a submission returns its stored result. |

Scoring policy 1 awards one mark per correct answer. Incorrect and omitted answers earn zero. Attempts retain the revision they started on. Published records are insert-only for the app role. Resume older revisions from My progress. No Redis process is required.

## Before public deployment

Replace development mail preview with SMTP. Recovery returns 503 outside preview mode until delivery is configured. Set NODE_ENV=production for Secure cookies and use HTTPS. Configure per-client throttling behind the CMS proxy before scaling beyond local development. Schedule cleanup of expired sessions and local previews. No Redis dependency is required for Phase 1.
