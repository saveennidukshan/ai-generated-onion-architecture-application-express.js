import type { Request, Response } from "express";
import type { PostResponse } from "../../../application/dtos/post.dto.js";
import type { PostStatus } from "../../../domain/enums/post-status.enum.js";
import type { CreatePostUseCase } from "../../../application/use-cases/create-post.use-case.js";
import type { UpdatePostUseCase } from "../../../application/use-cases/update-post.use-case.js";
import type { PublishPostUseCase } from "../../../application/use-cases/publish-post.use-case.js";
import type { UnpublishPostUseCase } from "../../../application/use-cases/unpublish-post.use-case.js";
import type { ArchivePostUseCase } from "../../../application/use-cases/archive-post.use-case.js";
import type { RestorePostUseCase } from "../../../application/use-cases/restore-post.use-case.js";
import type { DeletePostUseCase } from "../../../application/use-cases/delete-post.use-case.js";
import type { GetPostByIdUseCase } from "../../../application/use-cases/get-post-by-id.use-case.js";
import type { GetPublishedPostBySlugUseCase } from "../../../application/use-cases/get-published-post-by-slug.use-case.js";
import type { ListPublishedPostsUseCase } from "../../../application/use-cases/list-published-posts.use-case.js";
import type { ListMyPostsUseCase } from "../../../application/use-cases/list-my-posts.use-case.js";
import type { CreatePostInput, UpdatePostInput } from "../../../application/dtos/post.dto.js";
import { getValidated } from "../../../../../shared/presentation/http/middleware/validate.middleware.js";
import { etagForVersion, getExpectedVersion } from "../../../../../shared/presentation/http/middleware/if-match.middleware.js";

interface PostsUseCases {
  readonly createPost: CreatePostUseCase;
  readonly updatePost: UpdatePostUseCase;
  readonly publishPost: PublishPostUseCase;
  readonly unpublishPost: UnpublishPostUseCase;
  readonly archivePost: ArchivePostUseCase;
  readonly restorePost: RestorePostUseCase;
  readonly deletePost: DeletePostUseCase;
  readonly getPostById: GetPostByIdUseCase;
  readonly getPublishedPostBySlug: GetPublishedPostBySlugUseCase;
  readonly listPublishedPosts: ListPublishedPostsUseCase;
  readonly listMyPosts: ListMyPostsUseCase;
}

interface CreateBody {
  title: string;
  content: string;
  excerpt?: string | null;
  coverImageUrl?: string | null;
  seoTitle?: string | null;
  seoDescription?: string | null;
}

interface UpdateBody {
  title?: string;
  content?: string;
  excerpt?: string | null;
  coverImageUrl?: string | null;
  seoTitle?: string | null;
  seoDescription?: string | null;
}

interface PageQuery {
  limit: number;
  cursor?: string;
  status?: PostStatus;
}

interface IdParams { id: string }
interface SlugParams { slug: string }

function requestId(res: Response): string {
  return String(res.locals.requestId ?? "unknown");
}

function postData(post: PostResponse): PostResponse {
  return post;
}

function setPostHeaders(res: Response, post: PostResponse): void {
  res.setHeader("ETag", etagForVersion(post.version));
  res.setHeader("Cache-Control", post.status === "PUBLISHED" ? "public, max-age=0, must-revalidate" : "private, no-store");
}

export class PostsController {
  constructor(private readonly useCases: PostsUseCases) {}

  create = async (req: Request, res: Response) => {
    const body = getValidated<CreateBody>(res, "body");
    const input: CreatePostInput = {
      authorId: req.principal!.userId,
      title: body.title,
      content: body.content,
      ...(body.excerpt !== undefined ? { excerpt: body.excerpt } : {}),
      ...(body.coverImageUrl !== undefined ? { coverImageUrl: body.coverImageUrl } : {}),
      ...(body.seoTitle !== undefined ? { seoTitle: body.seoTitle } : {}),
      ...(body.seoDescription !== undefined ? { seoDescription: body.seoDescription } : {}),
    };
    const post = await this.useCases.createPost.execute(input);
    setPostHeaders(res, post);
    res.location(`/api/v1/posts/${post.id}`).status(201).json({
      success: true,
      message: "Post created as a draft.",
      data: postData(post),
      meta: { requestId: requestId(res) },
    });
  };

  listPublished = async (_req: Request, res: Response) => {
    const query = getValidated<PageQuery>(res, "query");
    const page = await this.useCases.listPublishedPosts.execute({
      limit: query.limit,
      ...(query.cursor ? { cursor: query.cursor } : {}),
    });
    res.setHeader("Cache-Control", "public, max-age=0, must-revalidate");
    res.status(200).json({
      success: true,
      message: "Published posts retrieved.",
      data: page.items.map(postData),
      meta: {
        requestId: requestId(res),
        pagination: {
          limit: page.limit,
          hasMore: page.hasMore,
          nextCursor: page.nextCursor,
        },
      },
    });
  };

  listMine = async (req: Request, res: Response) => {
    const query = getValidated<PageQuery>(res, "query");
    const page = await this.useCases.listMyPosts.execute({
      authorId: req.principal!.userId,
      limit: query.limit,
      ...(query.cursor ? { cursor: query.cursor } : {}),
      ...(query.status ? { status: query.status } : {}),
    });
    res.setHeader("Cache-Control", "private, no-store");
    res.status(200).json({
      success: true,
      message: "Your posts retrieved.",
      data: page.items.map(postData),
      meta: {
        requestId: requestId(res),
        pagination: {
          limit: page.limit,
          hasMore: page.hasMore,
          nextCursor: page.nextCursor,
        },
      },
    });
  };

  getById = async (req: Request, res: Response) => {
    const params = getValidated<IdParams>(res, "params");
    const post = await this.useCases.getPostById.execute({
      id: params.id,
      ...(req.principal ? { requestingUserId: req.principal.userId } : {}),
    });
    setPostHeaders(res, post);
    res.status(200).json({
      success: true,
      message: "Post retrieved.",
      data: postData(post),
      meta: { requestId: requestId(res) },
    });
  };

  getBySlug = async (_req: Request, res: Response) => {
    const params = getValidated<SlugParams>(res, "params");
    const post = await this.useCases.getPublishedPostBySlug.execute(params.slug);
    setPostHeaders(res, post);
    res.status(200).json({
      success: true,
      message: "Published post retrieved.",
      data: postData(post),
      meta: { requestId: requestId(res) },
    });
  };

  update = async (_req: Request, res: Response) => {
    const params = getValidated<IdParams>(res, "params");
    const body = getValidated<UpdateBody>(res, "body");
    const changes: UpdatePostInput["changes"] = {
      ...(body.title !== undefined ? { title: body.title } : {}),
      ...(body.content !== undefined ? { content: body.content } : {}),
      ...(body.excerpt !== undefined ? { excerpt: body.excerpt } : {}),
      ...(body.coverImageUrl !== undefined ? { coverImageUrl: body.coverImageUrl } : {}),
      ...(body.seoTitle !== undefined ? { seoTitle: body.seoTitle } : {}),
      ...(body.seoDescription !== undefined ? { seoDescription: body.seoDescription } : {}),
    };
    const post = await this.useCases.updatePost.execute({
      id: params.id,
      authorId: _req.principal!.userId,
      expectedVersion: getExpectedVersion(res),
      changes,
    });
    setPostHeaders(res, post);
    res.status(200).json({
      success: true,
      message: "Post updated.",
      data: postData(post),
      meta: { requestId: requestId(res) },
    });
  };

  publish = async (req: Request, res: Response) => this.changeState(req, res, this.useCases.publishPost, "Post published.");
  unpublish = async (req: Request, res: Response) => this.changeState(req, res, this.useCases.unpublishPost, "Post returned to draft.");
  archive = async (req: Request, res: Response) => this.changeState(req, res, this.useCases.archivePost, "Post archived.");
  restore = async (req: Request, res: Response) => this.changeState(req, res, this.useCases.restorePost, "Post restored as a draft.");

  delete = async (_req: Request, res: Response) => {
    const params = getValidated<IdParams>(res, "params");
    await this.useCases.deletePost.execute({
      id: params.id,
      authorId: _req.principal!.userId,
      expectedVersion: getExpectedVersion(res),
    });
    res.status(204).end();
  };

  private async changeState(
    req: Request,
    res: Response,
    useCase: Pick<PublishPostUseCase | UnpublishPostUseCase | ArchivePostUseCase | RestorePostUseCase, "execute">,
    message: string,
  ) {
    const params = getValidated<IdParams>(res, "params");
    const post = await useCase.execute({
      id: params.id,
      authorId: req.principal!.userId,
      expectedVersion: getExpectedVersion(res),
    });
    setPostHeaders(res, post);
    res.status(200).json({
      success: true,
      message,
      data: postData(post),
      meta: { requestId: requestId(res) },
    });
  }
}
