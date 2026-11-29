import { Post } from "../../src/modules/posts/domain/entities/post.entity.js";
import type {
  DeletePostResult,
  PostPageQuery,
  PostRepository,
} from "../../src/modules/posts/domain/repositories/post.repository.js";
import { PostStatus } from "../../src/modules/posts/domain/enums/post-status.enum.js";
import { PostSlugConflictError, PostVersionConflictError } from "../../src/modules/posts/application/errors/post.errors.js";

export class InMemoryPostRepository implements PostRepository {
  private readonly records = new Map<string, Post>();

  async create(post: Post): Promise<Post> {
    if ([...this.records.values()].some((record) => record.slug === post.slug)) {
      throw new PostSlugConflictError();
    }
    this.records.set(post.id, post);
    return post;
  }

  async findById(id: string): Promise<Post | null> {
    return this.records.get(id) ?? null;
  }

  async findPublishedBySlug(slug: string): Promise<Post | null> {
    return [...this.records.values()].find(
      (post) => post.slug === slug && post.status === PostStatus.PUBLISHED,
    ) ?? null;
  }

  async update(post: Post, expectedVersion: number): Promise<Post> {
    const current = this.records.get(post.id);
    if (!current) throw new Error("Post disappeared during update.");
    if (current.version !== expectedVersion) throw new PostVersionConflictError();
    const next = Post.reconstitute({ ...post.toSnapshot(), version: expectedVersion + 1 });
    this.records.set(post.id, next);
    return next;
  }

  async delete(id: string, expectedVersion: number): Promise<DeletePostResult> {
    const current = this.records.get(id);
    if (!current) return "not-found";
    if (current.version !== expectedVersion) return "version-conflict";
    this.records.delete(id);
    return "deleted";
  }

  async listPublished(query: PostPageQuery): Promise<Post[]> {
    const cursorTime = query.cursor?.sortAt.getTime();
    return [...this.records.values()]
      .filter((post) => post.status === PostStatus.PUBLISHED && post.publishedAt !== null)
      .filter((post) => {
        if (!query.cursor || cursorTime === undefined || post.publishedAt === null) return true;
        const time = post.publishedAt.getTime();
        return time < cursorTime || (time === cursorTime && post.id < query.cursor.id);
      })
      .sort((a, b) => {
        const timeDifference = (b.publishedAt?.getTime() ?? 0) - (a.publishedAt?.getTime() ?? 0);
        return timeDifference || b.id.localeCompare(a.id);
      })
      .slice(0, query.take);
  }

  async listByAuthor(authorId: string, query: PostPageQuery): Promise<Post[]> {
    const cursorTime = query.cursor?.sortAt.getTime();
    return [...this.records.values()]
      .filter((post) => post.authorId === authorId && (!query.status || post.status === query.status))
      .filter((post) => {
        if (!query.cursor || cursorTime === undefined) return true;
        const time = post.updatedAt.getTime();
        return time < cursorTime || (time === cursorTime && post.id < query.cursor.id);
      })
      .sort((a, b) => {
        const timeDifference = b.updatedAt.getTime() - a.updatedAt.getTime();
        return timeDifference || b.id.localeCompare(a.id);
      })
      .slice(0, query.take);
  }
}
