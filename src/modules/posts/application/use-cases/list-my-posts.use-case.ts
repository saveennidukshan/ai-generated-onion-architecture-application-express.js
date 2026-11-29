import type { PostRepository } from "../../domain/repositories/post.repository.js";
import type { PostStatus } from "../../domain/enums/post-status.enum.js";
import { toPostResponse, type PostResponse } from "../dtos/post.dto.js";
import { decodePostCursor, encodePostCursor } from "../services/post-cursor.codec.js";
import type { PageResult } from "./list-published-posts.use-case.js";

export interface ListMyPostsInput {
  readonly authorId: string;
  readonly limit: number;
  readonly cursor?: string;
  readonly status?: PostStatus;
}

export class ListMyPostsUseCase {
  constructor(private readonly posts: PostRepository) {}

  async execute(input: ListMyPostsInput): Promise<PageResult<PostResponse>> {
    const cursor = decodePostCursor(input.cursor);
    const rows = await this.posts.listByAuthor(input.authorId, {
      take: input.limit + 1,
      ...(cursor ? { cursor } : {}),
      ...(input.status ? { status: input.status } : {}),
    });

    const hasMore = rows.length > input.limit;
    const items = hasMore ? rows.slice(0, input.limit) : rows;
    const last = items.at(-1);
    const nextCursor = hasMore && last
      ? encodePostCursor({ id: last.id, sortAt: last.updatedAt })
      : null;

    return { items: items.map(toPostResponse), nextCursor, hasMore, limit: input.limit };
  }
}
