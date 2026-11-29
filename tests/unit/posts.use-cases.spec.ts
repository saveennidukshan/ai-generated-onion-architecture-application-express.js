import { beforeEach, describe, expect, it } from "vitest";
import { CreatePostUseCase } from "../../src/modules/posts/application/use-cases/create-post.use-case.js";
import { PublishPostUseCase } from "../../src/modules/posts/application/use-cases/publish-post.use-case.js";
import { UpdatePostUseCase } from "../../src/modules/posts/application/use-cases/update-post.use-case.js";
import { GetPostByIdUseCase } from "../../src/modules/posts/application/use-cases/get-post-by-id.use-case.js";
import { PostNotFoundError, PostVersionConflictError } from "../../src/modules/posts/application/errors/post.errors.js";
import { InMemoryPostRepository } from "../fixtures/in-memory-post.repository.js";

const authorId = "2c343f8c-ef32-43f7-a2a2-7a8bfc33c9d6";
const otherAuthorId = "a76420d1-f75a-4887-a267-08bc131a7d60";
const clock = () => new Date("2026-04-01T10:00:00.000Z");

describe("Posts use cases", () => {
  let repository: InMemoryPostRepository;
  let createPost: CreatePostUseCase;

  const ids = { generate: () => "8e53e5f0-4e10-4fb8-9600-8fa84d77b18f" };
  const fixedClock = { now: clock };

  beforeEach(() => {
    repository = new InMemoryPostRepository();
    createPost = new CreatePostUseCase(repository, ids, fixedClock);
  });

  it("creates a post owned by the authenticated author", async () => {
    const post = await createPost.execute({
      authorId,
      title: "Clean Architecture in Practice",
      content: "The full post content.",
    });
    expect(post.authorId).toBe(authorId);
    expect(post.status).toBe("DRAFT");
  });

  it("prevents one author from reading another author's draft", async () => {
    const post = await createPost.execute({
      authorId,
      title: "Private Draft",
      content: "Only the author can read this.",
    });
    const getById = new GetPostByIdUseCase(repository);
    await expect(getById.execute({ id: post.id, requestingUserId: otherAuthorId })).rejects.toBeInstanceOf(PostNotFoundError);
    await expect(getById.execute({ id: post.id })).rejects.toBeInstanceOf(PostNotFoundError);
  });

  it("allows public reads after publishing", async () => {
    const post = await createPost.execute({
      authorId,
      title: "Public Post",
      content: "Available for everyone after publication.",
    });
    const publish = new PublishPostUseCase(repository, fixedClock);
    const published = await publish.execute({ id: post.id, authorId, expectedVersion: 1 });
    const getById = new GetPostByIdUseCase(repository);
    const publicPost = await getById.execute({ id: post.id });
    expect(publicPost.status).toBe("PUBLISHED");
    expect(published.version).toBe(2);
  });

  it("rejects updates with stale versions", async () => {
    const post = await createPost.execute({
      authorId,
      title: "Versioned Post",
      content: "Original content.",
    });
    const update = new UpdatePostUseCase(repository, fixedClock);
    await update.execute({
      id: post.id,
      authorId,
      expectedVersion: 1,
      changes: { content: "Updated content." },
    });
    await expect(update.execute({
      id: post.id,
      authorId,
      expectedVersion: 1,
      changes: { content: "Stale update." },
    })).rejects.toBeInstanceOf(PostVersionConflictError);
  });

  it("does not reveal whether a post exists when the caller is not its owner", async () => {
    const post = await createPost.execute({
      authorId,
      title: "Another Private Draft",
      content: "Private.",
    });
    const update = new UpdatePostUseCase(repository, fixedClock);
    await expect(update.execute({
      id: post.id,
      authorId: otherAuthorId,
      expectedVersion: 1,
      changes: { title: "Trying to steal it" },
    })).rejects.toBeInstanceOf(PostNotFoundError);
  });
});
