import { PostNotFoundError } from "../errors/post.errors.js";
import type { PostRepository } from "../../domain/repositories/post.repository.js";
import { PostStatus } from "../../domain/enums/post-status.enum.js";
import { toPostResponse, type PostResponse } from "../dtos/post.dto.js";

export interface GetPostByIdInput {
  readonly id: string;
  readonly requestingUserId?: string;
}

export class GetPostByIdUseCase {
  constructor(private readonly posts: PostRepository) {}

  async execute(input: GetPostByIdInput): Promise<PostResponse> {
    const post = await this.posts.findById(input.id);
    if (!post) throw new PostNotFoundError();

    const isPublished = post.status === PostStatus.PUBLISHED;
    const isOwner = input.requestingUserId !== undefined && post.authorId === input.requestingUserId;
    if (!isPublished && !isOwner) throw new PostNotFoundError();
    return toPostResponse(post);
  }
}
