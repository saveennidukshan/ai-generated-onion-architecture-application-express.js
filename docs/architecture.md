# Architecture notes

## Dependency direction

```text
                 ┌─────────────────────────────────────────┐
                 │             Presentation                 │
                 │ Express routes/controllers/Joi/HTTP       │
                 └───────────────────┬─────────────────────┘
                                     │ calls
                 ┌───────────────────▼─────────────────────┐
                 │              Application                │
                 │ Use cases, DTOs, ports, application      │
                 │ errors, cursor orchestration             │
                 └───────────────────┬─────────────────────┘
                                     │ depends on
                 ┌───────────────────▼─────────────────────┐
                 │                Domain                    │
                 │ Post aggregate, state rules, value       │
                 │ objects, PostRepository contract         │
                 └─────────────────────────────────────────┘

     Infrastructure (Prisma repository, JOSE verifier, Pino, PostgreSQL)
     implements ports/contracts owned by the inner layers.
```

The diagram is about compile-time dependencies, not runtime call order. A use case calls a repository interface; the injected Prisma implementation performs the database operation.

## Create post request flow

1. Express request-ID, security, JSON parsing, and route middleware run.
2. Access-token middleware verifies the RS256 signature, issuer, audience, expiry, access-token type, and UUID subject.
3. Joi validates and normalizes the HTTP body.
4. The controller maps the validated body and authenticated principal to `CreatePostInput`.
5. `CreatePostUseCase` receives a UUID generator and clock through application ports, then asks the domain aggregate to create a draft.
6. `Post` validates title/content, normalizes optional fields, creates the slug, and enforces initial state.
7. `PostRepository` is called through the interface defined in the domain layer.
8. `PrismaPostRepository` maps the aggregate into a Prisma create operation.
9. PostgreSQL's unique slug index is the final arbiter under concurrent requests.
10. The controller returns the response DTO and strong version ETag.

## Update concurrency

A read response includes `ETag: "N"`, where `N` is the post's version. Mutations require `If-Match: "N"`. The use case checks ownership and the version it read. The repository then performs a conditional update whose predicate includes the same version and atomically increments it. If another request changed the row in the meantime, the update count is zero and the API returns `412`.

## Why no generic BaseRepository

A generic CRUD repository often hides query intent and produces weak abstractions. `PostRepository` exposes the operations the Posts use cases actually need: find, create, update with expected version, conditional delete, public keyset page, and author keyset page. The Prisma implementation can evolve without leaking Prisma types inward.

## Why no message broker yet

The current module is deliberately bounded to post persistence and HTTP use cases. When an event is required, add an outbox port plus an infrastructure implementation that stores an outbox row in the same Prisma transaction as the post update. A relay worker can then publish committed events with retries and idempotent consumers. The HTTP request must not publish an important event after commit using an untracked fire-and-forget call.
