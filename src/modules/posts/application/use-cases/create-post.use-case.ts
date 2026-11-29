import type { Clock } from "../../../../shared/application/ports/clock.port.js";
import type { IdGenerator } from "../../../../shared/application/ports/id-generator.port.js";
import { Post } from "../../domain/entities/post.entity.js";
import type { PostRepository } from "../../domain/repositories/post.repository.js";
import { toPostResponse, type CreatePostInput, type PostResponse } from "../dtos/post.dto.js";

export class CreatePostUseCase {
  constructor(
    private readonly posts: PostRepository,
    private readonly ids: IdGenerator,
    private readonly clock: Clock,
  ) {}

  async execute(input: CreatePostInput): Promise<PostResponse> {
    const post = Post.create({
      id: this.ids.generate(),
      authorId: input.authorId,
      title: input.title,
      content: input.content,
      ...(input.excerpt !== undefined ? { excerpt: input.excerpt } : {}),
      ...(input.coverImageUrl !== undefined ? { coverImageUrl: input.coverImageUrl } : {}),
      ...(input.seoTitle !== undefined ? { seoTitle: input.seoTitle } : {}),
      ...(input.seoDescription !== undefined ? { seoDescription: input.seoDescription } : {}),
      now: this.clock.now(),
    });
    const created = await this.posts.create(post);
    return toPostResponse(created);
  }
}
