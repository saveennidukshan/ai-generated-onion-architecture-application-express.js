import { PostNotFoundError, PostVersionConflictError } from "../errors/post.errors.js";
import type { PostRepository } from "../../domain/repositories/post.repository.js";

export interface DeletePostInput {
  readonly id: string;
  readonly authorId: string;
  readonly expectedVersion: number;
}

export class DeletePostUseCase {
  constructor(private readonly posts: PostRepository) {}

  async execute(input: DeletePostInput): Promise<void> {
    const post = await this.posts.findById(input.id);
    if (!post || post.authorId !== input.authorId) throw new PostNotFoundError();
    if (post.version !== input.expectedVersion) throw new PostVersionConflictError();

    const result = await this.posts.delete(input.id, input.expectedVersion);
    if (result === "not-found") throw new PostNotFoundError();
    if (result === "version-conflict") throw new PostVersionConflictError();
  }
}
