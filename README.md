# Blog API — Onion Architecture (Posts module reference)

A runnable TypeScript/Express API demonstrating a **complete Posts module** using Onion Architecture and a modular-monolith boundary.

This repository intentionally implements Posts only. Authentication is a boundary to an existing Auth API: this service verifies RS256 access tokens but does not implement registration, login, refresh tokens, users, comments, tags, likes, or notifications.

## Technology

- Node.js 24 LTS (Node 22.12+ is accepted by the package engine range)
- Express 5
- TypeScript (strict mode, ESM / NodeNext)
- PostgreSQL 17
- Prisma ORM 7.10.1 with the PostgreSQL driver adapter
- Joi request validation
- `jose` for RS256 access-token verification
- Pino / pino-http structured logging
- Vitest for unit tests
- Docker Compose for local PostgreSQL

> Prisma 7 uses a driver adapter and ESM-style generated client output. This project uses `@prisma/adapter-pg` and a single process-wide Prisma Client. See the official Prisma 7 client setup documentation: https://www.prisma.io/docs/orm/v7/prisma-client/setup-and-configuration/introduction

## 1. Project structure

```text
blog-onion-posts/
├── .github/workflows/ci.yml
├── docs/
│   ├── architecture.md
│   └── openapi.yaml
├── prisma/
│   ├── migrations/
│   │   ├── 20261129000000_create_posts/migration.sql
│   │   └── migration_lock.toml
│   └── schema.prisma
├── src/
│   ├── app.ts
│   ├── server.ts
│   ├── modules/
│   │   └── posts/
│   │       ├── domain/
│   │       │   ├── entities/
│   │       │   ├── enums/
│   │       │   ├── repositories/
│   │       │   └── value-objects/
│   │       ├── application/
│   │       │   ├── dtos/
│   │       │   ├── errors/
│   │       │   ├── services/
│   │       │   └── use-cases/
│   │       ├── infrastructure/
│   │       │   └── persistence/prisma/
│   │       ├── presentation/
│   │       │   └── http/
│   │       │       ├── controllers/
│   │       │       ├── validators/
│   │       │       └── posts.routes.ts
│   │       └── post.module.ts
│   ├── shared/
│   │   ├── application/
│   │   │   ├── errors/
│   │   │   └── ports/
│   │   ├── config/
│   │   ├── domain/errors/
│   │   ├── infrastructure/
│   │   │   ├── database/
│   │   │   ├── logging/
│   │   │   └── security/
│   │   └── presentation/http/
│   │       ├── middleware/
│   │       └── types/
│   └── generated/prisma/       # generated; not committed
├── tests/
│   ├── fixtures/
│   ├── integration/
│   └── unit/
├── .env.example
├── Dockerfile
├── docker-compose.yml
├── package.json
├── prisma.config.ts
├── tsconfig.json
└── vitest.config.ts
```

## 2. Run locally

### Prerequisites

Install Node.js 24 LTS (or a supported newer Node version), npm, Docker Desktop, and OpenSSL. Make sure Docker is running.

### Configure environment

PowerShell:

```powershell
Copy-Item .env.example .env
New-Item -ItemType Directory -Force .secrets
```

Bash:

```bash
cp .env.example .env
mkdir -p .secrets
```

The API verifies tokens from your existing Auth API. It needs the **public key that matches the private key used by that Auth API**. Do not generate an unrelated key and expect existing tokens to work.

For a local, isolated development setup only, you can generate a test pair:

```bash
openssl genpkey -algorithm RSA -pkeyopt rsa_keygen_bits:3072 -out .secrets/jwt-private.pem
openssl pkey -in .secrets/jwt-private.pem -pubout -out .secrets/jwt-public.pem
```

The Auth API must sign its test access tokens with this matching private key. This Posts API receives only the public key. Never commit either key; `.secrets/` is ignored by Git.

Update `.env`:

```dotenv
DATABASE_URL=postgresql://blog_user:blog_password@localhost:5432/blog_db?schema=public
# Optional direct/unpooled URL for Prisma Migrate when DATABASE_URL is pooled.
# MIGRATION_DATABASE_URL=postgresql://blog_user:blog_password@localhost:5432/blog_db?schema=public
DB_POOL_MAX=10
JWT_PUBLIC_KEY_PATH=.secrets/jwt-public.pem
JWT_ISSUER=https://auth.example.com
JWT_AUDIENCE=blog-api
CORS_ORIGINS=http://localhost:3000,http://localhost:3001
```

`JWT_ISSUER` and `JWT_AUDIENCE` must match the claims your Auth API puts in access tokens. Tokens must be signed using RS256 and contain `sub` (UUID) and `type: "access"`, plus valid `iss`, `aud`, and expiry claims.

### Start PostgreSQL

```bash
docker compose up -d postgres
```

### Install and generate Prisma Client

```bash
npm install
npm run db:generate
```

`npm install` will create `package-lock.json` in your local checkout. Commit that lockfile before team/production use and prefer `npm ci` in CI and deployment builds.

### Apply the development migration

```bash
npm run db:migrate -- --name create_posts
```

The initial SQL migration is already included. For an existing non-empty database, review the migration plan and take a backup before applying it.

### Start the API

```bash
npm run dev
```

The default base URL is `http://localhost:3000`.

`DB_POOL_MAX` controls the maximum PostgreSQL connections held by this API process (default `10`). The adapter uses a 5-second connection acquisition timeout and 30-second idle timeout. Prisma 7's PostgreSQL driver adapter exposes the underlying `pg` pool settings, so size this value with the total replica count and database connection budget in mind. See the [Prisma 7 connection-pool documentation](https://www.prisma.io/docs/orm/v7/prisma-client/setup-and-configuration/databases-connections/connection-pool).

Health checks:

- `GET /health/live` — process liveness.
- `GET /health/ready` — readiness check; verifies PostgreSQL connectivity.

## 3. Production commands

```bash
npm run db:generate
npm run typecheck
npm test
npm run build
npm run db:deploy
npm start
```

Run `db:deploy` as a release/migration step against the target database before rolling out application instances. Do not run `prisma migrate dev` in production.

Build the API container:

```bash
docker build -t blog-posts-api:local .
```

The Dockerfile also provides a short-lived `migrate` build target that keeps the Prisma CLI and migration files out of the runtime image:

```bash
docker build --target migrate -t blog-posts-migrate:local .
docker run --rm --network <deployment-network> \
  --env-file .env blog-posts-migrate:local
```

Provide the database URL from your deployment secret manager. Run this as a single release job before rolling out new API instances; do not run migrations independently in every replica.

The Docker image expects runtime environment variables and the JWT public key to be provided by the deployment environment. Mount the public key as a read-only secret at the configured `JWT_PUBLIC_KEY_PATH`. The image does not contain the private key.

## 4. API endpoints

All endpoints are under `/api/v1/posts`.

| Method | Path | Auth | Purpose |
|---|---|---|---|
| `POST` | `/` | Required | Create a draft |
| `GET` | `/` | Public | List published posts |
| `GET` | `/mine` | Required | List the current author's posts |
| `GET` | `/slug/:slug` | Public | Get a published post by slug |
| `GET` | `/:id` | Optional | Get a published post, or the caller's own draft/archived post |
| `PATCH` | `/:id` | Required + `If-Match` | Update a post |
| `POST` | `/:id/publish` | Required + `If-Match` | Publish a draft |
| `POST` | `/:id/unpublish` | Required + `If-Match` | Return a published post to draft |
| `POST` | `/:id/archive` | Required + `If-Match` | Archive a draft or published post |
| `POST` | `/:id/restore` | Required + `If-Match` | Restore an archived post as draft |
| `DELETE` | `/:id` | Required + `If-Match` | Permanently delete a post |

### Create a draft

```http
POST /api/v1/posts
Authorization: Bearer <access-token>
Content-Type: application/json
```

```json
{
  "title": "Onion Architecture with TypeScript",
  "content": "# Introduction\n\nA post body written in Markdown...",
  "excerpt": "A practical introduction to Onion Architecture.",
  "coverImageUrl": "https://cdn.example.com/posts/onion.png",
  "seoTitle": "Onion Architecture with TypeScript",
  "seoDescription": "Learn how to structure a TypeScript API using Onion Architecture."
}
```

A new post is always created as `DRAFT`. The API generates its slug from the title. The `slug` is unique in PostgreSQL; concurrent attempts to create the same slug are resolved by the unique index and one request receives `409 POST_SLUG_CONFLICT`.

### Update with optimistic concurrency

A successful create/read/update/state-change response includes an `ETag`, for example:

```http
ETag: "1"
```

Send that exact strong ETag on every mutation:

```http
PATCH /api/v1/posts/2a2f0d78-24ba-4633-93ce-92fe7cd2d208
Authorization: Bearer <access-token>
If-Match: "1"
Content-Type: application/json
```

```json
{
  "title": "Onion Architecture in Production",
  "content": "Updated Markdown content."
}
```

A missing `If-Match` returns `428 PRECONDITION_REQUIRED`. A stale version returns `412 POST_VERSION_CONFLICT`. The repository performs an atomic `UPDATE ... WHERE id = ? AND version = ?`, then increments the version. This protects against two concurrent editors overwriting each other's changes.

### Pagination

Both list endpoints use keyset/cursor pagination, not offset pagination.

```http
GET /api/v1/posts?limit=20
GET /api/v1/posts?limit=20&cursor=<opaque-cursor>
GET /api/v1/posts/mine?limit=20&status=DRAFT
```

`limit` defaults to 20 and is capped at 50. The response contains `meta.pagination.nextCursor`, `hasMore`, and `limit`. Public posts are ordered by `publishedAt DESC, id DESC`; the author's posts are ordered by `updatedAt DESC, id DESC`.

### Error response

```json
{
  "success": false,
  "message": "This post has changed since it was retrieved. Fetch the latest version and retry.",
  "error": { "code": "POST_VERSION_CONFLICT" },
  "meta": { "requestId": "f25d58dd-3e83-43b1-bdae-45ad6ca8a8d9" }
}
```

The `X-Request-ID` response header matches `meta.requestId`. Internal exception details and stack traces are logged server-side and are never returned to clients.

## 5. Post lifecycle and business rules

```text
DRAFT ── publish ──> PUBLISHED ── archive ──> ARCHIVED
  │                      │                       │
  └──── archive ─────────┘                       │
  ▲                                              │
  └──────────────────── restore ─────────────────┘

PUBLISHED ── unpublish ──> DRAFT
```

- A post is public only while its status is `PUBLISHED`.
- Only the author can mutate or read their non-published posts.
- Non-owners receive `404` rather than `403` for private resources, so the API does not reveal whether a private post exists.
- Publishing is allowed only from `DRAFT`.
- Unpublishing changes `PUBLISHED` back to `DRAFT` and clears `publishedAt`.
- Restoring an archived post returns it to `DRAFT`; it must be published again to become public.
- A draft title change regenerates its slug until the first publication. The first publish permanently locks the slug, so later title edits, unpublishing, archiving, restoring, and republishing never break the original URL.
- Delete is a hard delete. Add a soft-delete/retention policy only if your product requirements call for it.

## 6. Onion Architecture rules

- `domain/` has no imports from Express, Prisma, Joi, or other infrastructure libraries.
- `application/` coordinates use cases and depends on the domain repository contract.
- `infrastructure/` implements `PostRepository` using Prisma and PostgreSQL.
- `presentation/` handles HTTP, authentication middleware, validation, and serialization.
- `post.module.ts` is the Posts composition root. It wires the repository implementation into use cases.
- `app.ts` is the HTTP application composition point; `server.ts` owns process startup and shutdown.

The Post repository interface is owned by the inner domain boundary. Technical ports such as access-token verification live in the application layer and are implemented by outer infrastructure.

## 7. Important production integration notes

1. **Auth integration:** Configure the same issuer, audience, and public key as your Auth API. This API intentionally does not trust a user ID from the request body; the author ID always comes from a verified token subject.
2. **Identity database boundary:** `author_id` is a UUID without a foreign key because user identity is owned by the separate Auth/Users bounded context. If you later move users into the same database, introduce a proper relation in a deliberate migration.
3. **Rate limiting:** This starter does not use Express's in-memory rate limiter because its counters are not shared across multiple API instances. Put limits at your gateway/load balancer or add a Redis-backed distributed limiter.
4. **Events:** The module does not publish `post.published` directly after a database commit. When you integrate notifications/search indexing, add a transactional outbox row in the same database transaction as the post state change, then relay it asynchronously. Do not rely on an in-process fire-and-forget publish for important events.
5. **Rich content:** `content` is stored as text/Markdown. Never inject it directly into HTML. Render Markdown with an allowlist-based sanitizer at the rendering boundary.
6. **Media:** `coverImageUrl` is metadata only. Upload and ownership validation belong in a media/storage module; do not let the API accept arbitrary filesystem paths.
7. **Database operations:** Back up before migrations and use `prisma migrate deploy` in release pipelines. When runtime traffic uses PgBouncer or another pooled endpoint, set `MIGRATION_DATABASE_URL` to a direct PostgreSQL connection for the migration job; otherwise the CLI falls back to `DATABASE_URL`.
8. **Connection pool:** `DB_POOL_MAX` defaults to 10 per process, with a 5-second connection acquisition timeout and a 30-second idle timeout. Set the pool maximum based on the database connection budget divided across all application replicas and worker processes.
9. **Secrets and transport:** Serve production traffic behind TLS, store the JWT public key as a read-only secret, and never place signing private keys in this service.
10. **Observability:** Pino logs are structured and redact authorization/cookie headers. Forward logs to your central log platform and add metrics/tracing appropriate to your deployment.
11. **Lockfile:** A package lock is not included because package-registry access was unavailable in the generation environment. Run `npm install` once, commit the generated `package-lock.json`, then use `npm ci` for deterministic CI/deployment installs.

## 8. Tests

```bash
npm test
npm run test:watch
```

The test suite includes domain and use-case unit tests plus HTTP integration tests that exercise authentication boundaries, request validation, ownership privacy, ETags, the complete post lifecycle, and response headers. The HTTP tests use an in-memory repository and a deterministic token verifier, so they do not require a running database or an actual JWT private key. The in-memory repository exists only under `tests/fixtures`; production composition always uses `PrismaPostRepository`.

Before production deployment, also run PostgreSQL-backed repository/migration integration tests against the same PostgreSQL major version used in production. The HTTP tests do not replace exercising real Prisma query behavior and migrations against PostgreSQL.
