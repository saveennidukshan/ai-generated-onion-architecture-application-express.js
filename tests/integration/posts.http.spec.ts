import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import pino from "pino";
import { createApp } from "../../src/app.js";
import { PostsController } from "../../src/modules/posts/presentation/http/controllers/posts.controller.js";
import { CreatePostUseCase } from "../../src/modules/posts/application/use-cases/create-post.use-case.js";
import { UpdatePostUseCase } from "../../src/modules/posts/application/use-cases/update-post.use-case.js";
import { PublishPostUseCase } from "../../src/modules/posts/application/use-cases/publish-post.use-case.js";
import { UnpublishPostUseCase } from "../../src/modules/posts/application/use-cases/unpublish-post.use-case.js";
import { ArchivePostUseCase } from "../../src/modules/posts/application/use-cases/archive-post.use-case.js";
import { RestorePostUseCase } from "../../src/modules/posts/application/use-cases/restore-post.use-case.js";
import { DeletePostUseCase } from "../../src/modules/posts/application/use-cases/delete-post.use-case.js";
import { GetPostByIdUseCase } from "../../src/modules/posts/application/use-cases/get-post-by-id.use-case.js";
import { GetPublishedPostBySlugUseCase } from "../../src/modules/posts/application/use-cases/get-published-post-by-slug.use-case.js";
import { ListPublishedPostsUseCase } from "../../src/modules/posts/application/use-cases/list-published-posts.use-case.js";
import { ListMyPostsUseCase } from "../../src/modules/posts/application/use-cases/list-my-posts.use-case.js";
import type { AccessTokenVerifier } from "../../src/shared/application/ports/access-token-verifier.port.js";
import { UnauthorizedError } from "../../src/shared/application/errors/request.errors.js";
import { InMemoryPostRepository } from "../fixtures/in-memory-post.repository.js";

const authorId = "2c343f8c-ef32-43f7-a2a2-7a8bfc33c9d6";
const postId = "8e53e5f0-4e10-4fb8-9600-8fa84d77b18f";

let server: Server;
let baseUrl: string;

const repository = new InMemoryPostRepository();
const clock = { now: () => new Date("2026-11-29T10:00:00.000Z") };
const ids = { generate: () => postId };
const controller = new PostsController({
  createPost: new CreatePostUseCase(repository, ids, clock),
  updatePost: new UpdatePostUseCase(repository, clock),
  publishPost: new PublishPostUseCase(repository, clock),
  unpublishPost: new UnpublishPostUseCase(repository, clock),
  archivePost: new ArchivePostUseCase(repository, clock),
  restorePost: new RestorePostUseCase(repository, clock),
  deletePost: new DeletePostUseCase(repository),
  getPostById: new GetPostByIdUseCase(repository),
  getPublishedPostBySlug: new GetPublishedPostBySlugUseCase(repository),
  listPublishedPosts: new ListPublishedPostsUseCase(repository),
  listMyPosts: new ListMyPostsUseCase(repository),
});

const tokenVerifier: AccessTokenVerifier = {
  async verify(token) {
    if (token !== "integration-test-token") throw new UnauthorizedError("Invalid test token.");
    return { userId: authorId };
  },
};

const app = createApp({
  postsController: controller,
  tokenVerifier,
  logger: pino({ level: "silent" }),
  corsOrigins: [],
  trustProxy: false,
  readinessCheck: async () => undefined,
});

async function request(
  path: string,
  options: {
    method?: string;
    token?: string;
    ifMatch?: string;
    body?: unknown;
  } = {},
): Promise<Response> {
  const headers = new Headers();
  if (options.token) headers.set("Authorization", `Bearer ${options.token}`);
  if (options.ifMatch) headers.set("If-Match", options.ifMatch);
  if (options.body !== undefined) headers.set("Content-Type", "application/json");
  return fetch(`${baseUrl}${path}`, {
    method: options.method ?? "GET",
    headers,
    ...(options.body !== undefined ? { body: JSON.stringify(options.body) } : {}),
  });
}

async function json(response: Response): Promise<any> {
  return response.json();
}

describe("Posts HTTP API", () => {
  beforeAll(async () => {
    server = createServer(app);
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    const address = server.address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${address.port}`;
  });

  afterAll(async () => {
    await new Promise<void>((resolve, reject) => {
      server.close((error) => error ? reject(error) : resolve());
    });
  });

  it("enforces authentication, ownership, ETags, and the complete post lifecycle", async () => {
    const unauthorized = await request("/api/v1/posts", {
      method: "POST",
      body: { title: "Production Onion Architecture", content: "A complete reference post." },
    });
    expect(unauthorized.status).toBe(401);
    expect(unauthorized.headers.get("www-authenticate")).toContain("Bearer");

    const invalidBody = await request("/api/v1/posts", {
      method: "POST",
      token: "integration-test-token",
      body: { title: "x", content: "", unexpected: true },
    });
    expect(invalidBody.status).toBe(400);
    expect((await json(invalidBody)).error.code).toBe("VALIDATION_ERROR");

    const created = await request("/api/v1/posts", {
      method: "POST",
      token: "integration-test-token",
      body: {
        title: "Production Onion Architecture",
        content: "A complete reference post.",
      },
    });
    expect(created.status).toBe(201);
    expect(created.headers.get("etag")).toBe('"1"');
    expect(created.headers.get("cache-control")).toBe("private, no-store");
    expect(created.headers.get("x-request-id")).toBeTruthy();
    expect(created.headers.get("location")).toBe(`/api/v1/posts/${postId}`);
    const createdBody = await json(created);
    expect(createdBody.data.status).toBe("DRAFT");
    expect(createdBody.data.slug).toBe("production-onion-architecture");

    const hiddenDraft = await request(`/api/v1/posts/${postId}`);
    expect(hiddenDraft.status).toBe(404);

    const ownedDraft = await request(`/api/v1/posts/${postId}`, {
      token: "integration-test-token",
    });
    expect(ownedDraft.status).toBe(200);
    expect((await json(ownedDraft)).data.id).toBe(postId);

    const mine = await request("/api/v1/posts/mine?status=DRAFT", {
      token: "integration-test-token",
    });
    expect(mine.status).toBe(200);
    expect(mine.headers.get("cache-control")).toBe("private, no-store");
    expect((await json(mine)).data).toHaveLength(1);

    const missingPrecondition = await request(`/api/v1/posts/${postId}`, {
      method: "PATCH",
      token: "integration-test-token",
      body: { title: "Updated Onion Architecture" },
    });
    expect(missingPrecondition.status).toBe(428);

    const updated = await request(`/api/v1/posts/${postId}`, {
      method: "PATCH",
      token: "integration-test-token",
      ifMatch: '"1"',
      body: { title: "Updated Onion Architecture" },
    });
    expect(updated.status).toBe(200);
    expect(updated.headers.get("etag")).toBe('"2"');
    const updatedBody = await json(updated);
    expect(updatedBody.data.slug).toBe("updated-onion-architecture");

    const staleUpdate = await request(`/api/v1/posts/${postId}`, {
      method: "PATCH",
      token: "integration-test-token",
      ifMatch: '"1"',
      body: { content: "Stale change." },
    });
    expect(staleUpdate.status).toBe(412);

    const published = await request(`/api/v1/posts/${postId}/publish`, {
      method: "POST",
      token: "integration-test-token",
      ifMatch: '"2"',
    });
    expect(published.status).toBe(200);
    expect(published.headers.get("etag")).toBe('"3"');
    const publishedBody = await json(published);
    expect(publishedBody.data.status).toBe("PUBLISHED");
    const stableSlug = publishedBody.data.slug as string;

    const publicBySlug = await request(`/api/v1/posts/slug/${stableSlug}`);
    expect(publicBySlug.status).toBe(200);
    expect((await json(publicBySlug)).data.id).toBe(postId);

    const publicFeed = await request("/api/v1/posts?limit=10");
    expect(publicFeed.status).toBe(200);
    expect(publicFeed.headers.get("cache-control")).toBe("public, max-age=0, must-revalidate");
    expect((await json(publicFeed)).data).toHaveLength(1);

    const publishedTitleUpdate = await request(`/api/v1/posts/${postId}`, {
      method: "PATCH",
      token: "integration-test-token",
      ifMatch: '"3"',
      body: { title: "A Better Published Title" },
    });
    expect(publishedTitleUpdate.status).toBe(200);
    const publishedUpdateBody = await json(publishedTitleUpdate);
    expect(publishedUpdateBody.data.slug).toBe(stableSlug);
    expect(publishedUpdateBody.data.version).toBe(4);

    const unpublished = await request(`/api/v1/posts/${postId}/unpublish`, {
      method: "POST",
      token: "integration-test-token",
      ifMatch: '"4"',
    });
    expect(unpublished.status).toBe(200);
    expect((await json(unpublished)).data.status).toBe("DRAFT");

    const archived = await request(`/api/v1/posts/${postId}/archive`, {
      method: "POST",
      token: "integration-test-token",
      ifMatch: '"5"',
    });
    expect(archived.status).toBe(200);
    expect((await json(archived)).data.status).toBe("ARCHIVED");

    const restored = await request(`/api/v1/posts/${postId}/restore`, {
      method: "POST",
      token: "integration-test-token",
      ifMatch: '"6"',
    });
    expect(restored.status).toBe(200);
    expect((await json(restored)).data.status).toBe("DRAFT");

    const deleted = await request(`/api/v1/posts/${postId}`, {
      method: "DELETE",
      token: "integration-test-token",
      ifMatch: '"7"',
    });
    expect(deleted.status).toBe(204);

    const missingAfterDelete = await request(`/api/v1/posts/${postId}`, {
      token: "integration-test-token",
    });
    expect(missingAfterDelete.status).toBe(404);
  });
});
