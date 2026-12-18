# Developing the Language API

Start with [local setup](README.md#first-time-setup) and skim the [history](CHANGELOG.md). Run commands from the API repository root. The API owns persistence, permissions and the fields returned to clients.

## Trace your first request

Follow an administrator searching for a learner through `GET /user?q=lee&page=1`.

1. [Startup](src/main.ts) loads the environment. [Application wiring](src/app/app.module.ts) registers features and [shared configuration](src/app/configure-app.ts) installs validation and response handling.
2. [Session and admin guards](src/guards/session.guard.ts) resolve the session and check the current database role. Missing credentials give 401. A signed-in learner gets 403.
3. The [controller](src/modules/user/user.controller.ts) validates search and page values. The [service](src/modules/user/user.service.ts) queries PostgreSQL through [Prisma](src/core/database/database.module.ts) and selects public fields.
4. The [interceptor](src/utils/transform.interceptor.ts) wraps successful results once. Check the [HTTP contract](README.md#http-contract) before changing the response.

## Make a feature change

- Put feature code in `src/modules/<feature>/`. Use kebab-case filenames, small modules, thin controllers and DTOs in `dto/`. Keep business rules and queries in the owning feature. Use English comments to explain non-obvious decisions.
- Put environment validation in `src/core/config/`. Reserve `src/common/` for shared constants and utilities. Use guards for access checks and pipes for validation.
- Select public fields explicitly. For future attempts, verify ownership in the API and keep unpublished content and solutions out of learner responses before submission.
- For data changes, edit the [schema](prisma/schema.prisma), author a new migration in a separate development database, review its SQL and permissions, then run `npm run db:generate` and `npm run db:test`. Preserve applied migrations. Keep owner credentials separate from the runtime login.
- Place specs next to the code. The `src/modules/tests/` directory is for exam content. Use the [account integration suite](src/app/app.spec.ts) as an example of isolated test fixtures.

## Before review

Run `npm run check`. For a new endpoint cover success, invalid input, missing credentials, forbidden access and private-field exclusion where applicable. For contract changes, update the README and coordinate a CMS account test against the matching API build. Document any required migration and recovery steps.

## Record a change

For a change that affects users, deployment or another developer, add a dated entry at the top of [Unreleased](CHANGELOG.md#unreleased). Group related commits into one outcome. Use this template and omit irrelevant lines.

```markdown
### YYYY-MM-DD · Milestone · Short outcome

**What changed.** Who can do what now? Mention any removed behavior.
**Impact.** Required configuration, migration or matching repository change.
**Evidence.** Checks run, observed result and remaining limitations.
**Reference.** Link the issue, pull request or paired revision when available.
```

Keep planned work under Next milestone. When a deployment is confirmed, move its entries under a dated release heading with the environment and actual tag or revision. Leave outstanding entries under Unreleased. Keep older history intact.

Use `<branch> (<type>) <subject>` for commits. Use the actual branch and an imperative English subject without filenames. Limit the subject to 72 characters and the full header to 120. Types are `feat`, `fix`, `refactor`, `perf`, `style`, `chore`, `docs`, `test`, `ci` and `revert`.

In the review notes, describe the user outcome, checks run, any untested behavior and the rollout order for paired changes. Keep secrets, reset links and personal data out of commits and screenshots.
