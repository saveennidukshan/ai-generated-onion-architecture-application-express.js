import type { Post } from "../entities/post.entity.js";
import type { PostStatus } from "../enums/post-status.enum.js";

export interface PostCursor {
  readonly id: string;
  readonly sortAt: Date;
}

export interface PostPageQuery {
  readonly take: number;
  readonly cursor?: PostCursor;
  readonly status?: PostStatus;
}

export type DeletePostResult = "deleted" | "not-found" | "version-conflict";

export interface PostRepository {
  create(post: Post): Promise<Post>;
  findById(id: string): Promise<Post | null>;
  findPublishedBySlug(slug: string): Promise<Post | null>;
  update(post: Post, expectedVersion: number): Promise<Post>;
  delete(id: string, expectedVersion: number): Promise<DeletePostResult>;
  listPublished(query: PostPageQuery): Promise<Post[]>;
  listByAuthor(authorId: string, query: PostPageQuery): Promise<Post[]>;
}
