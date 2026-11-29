import { describe, expect, it } from "vitest";
import { Post } from "../../src/modules/posts/domain/entities/post.entity.js";
import { PostStatus } from "../../src/modules/posts/domain/enums/post-status.enum.js";

const base = {
  id: "8e53e5f0-4e10-4fb8-9600-8fa84d77b18f",
  authorId: "2c343f8c-ef32-43f7-a2a2-7a8bfc33c9d6",
  title: "  Building Reliable APIs  ",
  content: "A practical guide to designing APIs.",
  now: new Date("2026-01-01T10:00:00.000Z"),
};

describe("Post domain entity", () => {
  it("creates a draft and derives a normalized slug", () => {
    const post = Post.create(base);
    expect(post.status).toBe(PostStatus.DRAFT);
    expect(post.slug).toBe("building-reliable-apis");
    expect(post.version).toBe(1);
    expect(post.publishedAt).toBeNull();
  });

  it("supports Unicode titles in URL slugs", () => {
    const post = Post.create({
      ...base,
      title: "සිංහල බ්ලොග් ලිපිය",
    });
    expect(post.slug).toBe("සිංහල-බ්ලොග්-ලිපිය");
  });

  it("publishes a draft and records the publication time", () => {
    const post = Post.create(base);
    const publishedAt = new Date("2026-01-02T10:00:00.000Z");
    post.publish(publishedAt);
    expect(post.status).toBe(PostStatus.PUBLISHED);
    expect(post.publishedAt).toEqual(publishedAt);
  });

  it("does not allow a published post to be published twice", () => {
    const post = Post.create(base);
    post.publish(new Date("2026-01-02T10:00:00.000Z"));
    expect(() => post.publish(new Date("2026-01-03T10:00:00.000Z"))).toThrow(
      "Only draft posts can be published.",
    );
  });

  it("keeps a published slug stable when the title changes", () => {
    const post = Post.create(base);
    post.publish(new Date("2026-01-02T10:00:00.000Z"));
    const originalSlug = post.slug;
    post.updateDetails({ title: "A Better API Design" }, new Date("2026-01-03T10:00:00.000Z"));
    expect(post.title).toBe("A Better API Design");
    expect(post.slug).toBe(originalSlug);
  });

  it("regenerates the slug when a draft title changes", () => {
    const post = Post.create(base);
    post.updateDetails({ title: "A Better API Design" }, new Date("2026-01-03T10:00:00.000Z"));
    expect(post.slug).toBe("a-better-api-design");
  });

  it("keeps the original slug after the first publication, including after unpublishing", () => {
    const post = Post.create(base);
    post.publish(new Date("2026-01-02T10:00:00.000Z"));
    const originalSlug = post.slug;
    post.unpublish(new Date("2026-01-03T10:00:00.000Z"));
    post.updateDetails({ title: "A New Title After Unpublishing" }, new Date("2026-01-04T10:00:00.000Z"));
    expect(post.slug).toBe(originalSlug);
  });

  it("unpublishes a published post back to draft", () => {
    const post = Post.create(base);
    post.publish(new Date("2026-01-02T10:00:00.000Z"));
    post.unpublish(new Date("2026-01-03T10:00:00.000Z"));
    expect(post.status).toBe(PostStatus.DRAFT);
    expect(post.publishedAt).toBeNull();
  });

  it("archives and restores a published post as a draft", () => {
    const post = Post.create(base);
    post.publish(new Date("2026-01-02T10:00:00.000Z"));
    post.archive(new Date("2026-01-03T10:00:00.000Z"));
    expect(post.status).toBe(PostStatus.ARCHIVED);
    post.restore(new Date("2026-01-04T10:00:00.000Z"));
    expect(post.status).toBe(PostStatus.DRAFT);
    expect(post.publishedAt).toBeNull();
  });
});
