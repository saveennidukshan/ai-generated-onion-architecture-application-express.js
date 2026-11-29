import type { PostRepository } from "../../domain/repositories/post.repository.js";
import { toPostResponse, type PostResponse } from "../dtos/post.dto.js";
import { decodePostCursor, encodePostCursor } from "../services/post-cursor.codec.js";

export interface PageResult<T> {
  readonly items: T[];
  readonly nextCursor: string | null;
  readonly hasMore: boolean;
  readonly limit: number;
}

export interface ListPostsInput {
  readonly limit: number;
  readonly cursor?: string;
}

export class ListPublishedPostsUseCase {
  constructor(private readonly posts: PostRepository) {}

  async execute(input: ListPostsInput): Promise<PageResult<PostResponse>> {
    const cursor = decodePostCursor(input.cursor);
    const rows = await this.posts.listPublished({
      take: input.limit + 1,
      ...(cursor ? { cursor } : {}),
    });

    const hasMore = rows.length > input.limit;
    const items = hasMore ? rows.slice(0, input.limit) : rows;
    const last = items.at(-1);
    const nextCursor = hasMore && last?.publishedAt
      ? encodePostCursor({ id: last.id, sortAt: last.publishedAt })
      : null;

    return { items: items.map(toPostResponse), nextCursor, hasMore, limit: input.limit };
  }
}
