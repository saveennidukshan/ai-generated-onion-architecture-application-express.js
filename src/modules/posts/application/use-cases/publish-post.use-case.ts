import type { Clock } from "../../../../shared/application/ports/clock.port.js";
import { PostNotFoundError, PostVersionConflictError } from "../errors/post.errors.js";
import type { PostRepository } from "../../domain/repositories/post.repository.js";
import { toPostResponse, type PostResponse } from "../dtos/post.dto.js";

export interface ChangePostStateInput {
  readonly id: string;
  readonly authorId: string;
  readonly expectedVersion: number;
}

export class PublishPostUseCase {
  constructor(
    private readonly posts: PostRepository,
    private readonly clock: Clock,
  ) {}

  async execute(input: ChangePostStateInput): Promise<PostResponse> {
    const post = await this.posts.findById(input.id);
    if (!post || post.authorId !== input.authorId) throw new PostNotFoundError();
    if (post.version !== input.expectedVersion) throw new PostVersionConflictError();
    post.publish(this.clock.now());
    const updated = await this.posts.update(post, input.expectedVersion);
    return toPostResponse(updated);
  }
}
