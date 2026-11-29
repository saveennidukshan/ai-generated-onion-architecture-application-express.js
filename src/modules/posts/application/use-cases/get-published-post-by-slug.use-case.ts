import { PostNotFoundError } from "../errors/post.errors.js";
import type { PostRepository } from "../../domain/repositories/post.repository.js";
import { toPostResponse, type PostResponse } from "../dtos/post.dto.js";

export class GetPublishedPostBySlugUseCase {
  constructor(private readonly posts: PostRepository) {}

  async execute(slug: string): Promise<PostResponse> {
    const post = await this.posts.findPublishedBySlug(slug);
    if (!post) throw new PostNotFoundError();
    return toPostResponse(post);
  }
}
