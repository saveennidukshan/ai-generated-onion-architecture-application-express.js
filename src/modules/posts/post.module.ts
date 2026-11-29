import type { PrismaClient } from "../../generated/prisma/client.js";
import { UuidIdGenerator } from "../../shared/infrastructure/identifiers/uuid-id-generator.js";
import { SystemClock } from "../../shared/infrastructure/time/system-clock.js";
import { PrismaPostRepository } from "./infrastructure/persistence/prisma/prisma-post.repository.js";
import { CreatePostUseCase } from "./application/use-cases/create-post.use-case.js";
import { UpdatePostUseCase } from "./application/use-cases/update-post.use-case.js";
import { PublishPostUseCase } from "./application/use-cases/publish-post.use-case.js";
import { UnpublishPostUseCase } from "./application/use-cases/unpublish-post.use-case.js";
import { ArchivePostUseCase } from "./application/use-cases/archive-post.use-case.js";
import { RestorePostUseCase } from "./application/use-cases/restore-post.use-case.js";
import { DeletePostUseCase } from "./application/use-cases/delete-post.use-case.js";
import { GetPostByIdUseCase } from "./application/use-cases/get-post-by-id.use-case.js";
import { GetPublishedPostBySlugUseCase } from "./application/use-cases/get-published-post-by-slug.use-case.js";
import { ListPublishedPostsUseCase } from "./application/use-cases/list-published-posts.use-case.js";
import { ListMyPostsUseCase } from "./application/use-cases/list-my-posts.use-case.js";
import { PostsController } from "./presentation/http/controllers/posts.controller.js";

export function createPostsModule(prisma: PrismaClient): PostsController {
  // Composition root: infrastructure implementations are injected into
  // application use cases here, at the outermost boundary.
  const repository = new PrismaPostRepository(prisma);
  const clock = new SystemClock();
  const ids = new UuidIdGenerator();

  return new PostsController({
    createPost: new CreatePostUseCase(repository, ids, clock),
    updatePost: new UpdatePostUseCase(repository, clock),
    publishPost: new PublishPostUseCase(repository, clock),
    unpublishPost: new UnpublishPostUseCase(repository, clock),
    archivePost: new ArchivePostUseCase(repository, clock),
    restorePost: new RestorePostUseCase(repository, clock),
    deletePost: new DeletePostUseCase(repository),
    getPostById: new GetPostByIdUseCase(repository),
    getPublishedPostBySlug: new GetPublishedPostBySlugUseCase(repository),
    listPublishedPosts: new ListPublishedPostsUseCase(repository),
    listMyPosts: new ListMyPostsUseCase(repository),
  });
}
