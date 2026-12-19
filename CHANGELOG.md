# Language API change history

The API stores learner accounts and decides who can access protected information. This history summarizes the effect of changes for reviewers and developers. Dates below mark local milestones. No production release has been recorded.

## Unreleased

### 2026-12-18 · Phase 2 · Reading pilot ready for local review

**What changed.** Editors and admins can publish immutable Reading revisions. Learners can resume saved answers, submit and retrieve their own scored reviews. The server releases solutions only after submission.

**Impact.** Apply the [Reading migration and seed](README.md#ielts-reading-pilot) before starting the matching CMS. The local development and test databases have been migrated.

**Evidence.** Local API checks covered ownership, invalid content, concurrent submissions, stale writes, hidden solutions and earlier scores after republication. Production load testing remains open.

### 2026-12-18 · First repository snapshot

The initial checkout includes source, lockfile, tests and setup documentation. Local credentials, dependency folders, generated output and editor settings stay outside version control.

### 2026-12-17 · Phase 1 · Accounts ready for local review

**What changed.** Learners can register, sign in, sign out and recover access. Accounts survive restarts. Administrators can search users by name or email and page through results. Learners cannot open the directory.

**Impact on clients.** The sample API key and role header flow was retired. Use `POST /auth/signup` for registration and `POST /auth/login` for a session cookie. The admin-only `GET /user` now returns a paginated result. The former sample creation and lookup-by-index endpoints were removed. See the [HTTP contract](README.md#http-contract).

**Setup.** Apply the [accounts migration](prisma/migrations/202612170001_accounts/migration.sql) using the [database instructions](README.md#first-time-setup). Use an explicit admin promotion for staff access. Password reset links go to a private local preview. SMTP delivery is pending.

**Evidence.** Local tests passed for signup, duplicate email, restart persistence, role checks, session expiry and password reset. The CMS account flow also passed against the built API. Prisma reported no difference between the development schema and the model.

### 2026-12-17 · Phase 0 · Development baseline

Established a health endpoint, environment loading and automated checks. Removed password fields from sample responses. Clean installation, type checking, build and smoke tests passed. Phase 1 replaced the temporary in-memory account behavior.

## Next milestone

Expand Reading question formats, timed practice and targeted review. See the [contribution guide](CONTRIBUTING.md) for how to record future changes.
