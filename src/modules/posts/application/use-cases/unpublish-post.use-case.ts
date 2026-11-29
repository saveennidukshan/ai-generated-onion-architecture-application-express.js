import type { Clock } from "../../../../shared/application/ports/clock.port.js";
import { PostNotFoundError, PostVersionConflictError } from "../errors/post.errors.js";
import type { PostRepository } from "../../domain/repositories/post.repository.js";
import { toPostResponse, type PostResponse } from "../dtos/post.dto.js";
import type { ChangePostStateInput } from "./publish-post.use-case.js";

export class UnpublishPostUseCase {
  constructor(
    private readonly posts: PostRepository,
    private readonly clock: Clock,
  ) {}

  async execute(input: ChangePostStateInput): Promise<PostResponse> {
    const post = await this.posts.findById(input.id);
    if (!post || post.authorId !== input.authorId) throw new PostNotFoundError();
    if (post.version !== input.expectedVersion) throw new PostVersionConflictError();
    post.unpublish(this.clock.now());
    const updated = await this.posts.update(post, input.expectedVersion);
    return toPostResponse(updated);
  }
}
