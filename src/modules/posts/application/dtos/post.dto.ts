import type { Post, PostSnapshot } from "../../domain/entities/post.entity.js";

export interface CreatePostInput {
  readonly authorId: string;
  readonly title: string;
  readonly content: string;
  readonly excerpt?: string | null;
  readonly coverImageUrl?: string | null;
  readonly seoTitle?: string | null;
  readonly seoDescription?: string | null;
}

export interface UpdatePostInput {
  readonly id: string;
  readonly authorId: string;
  readonly expectedVersion: number;
  readonly changes: {
    readonly title?: string;
    readonly content?: string;
    readonly excerpt?: string | null;
    readonly coverImageUrl?: string | null;
    readonly seoTitle?: string | null;
    readonly seoDescription?: string | null;
  };
}

// Application output contract. Presentation serializes this DTO instead of
// receiving or depending on the mutable Post aggregate itself.
export type PostResponse = Omit<PostSnapshot, "slugLocked">;

export function toPostResponse(post: Post): PostResponse {
  const { slugLocked: _slugLocked, ...response } = post.toSnapshot();
  return response;
}
