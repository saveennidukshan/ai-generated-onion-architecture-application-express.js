import { Router } from "express";
import type { AccessTokenVerifier } from "../../../../shared/application/ports/access-token-verifier.port.js";
import { authenticate, authenticateOptional } from "../../../../shared/presentation/http/middleware/authentication.middleware.js";
import { requireIfMatch } from "../../../../shared/presentation/http/middleware/if-match.middleware.js";
import { validate } from "../../../../shared/presentation/http/middleware/validate.middleware.js";
import { PostsController } from "./controllers/posts.controller.js";
import {
  createPostBodySchema,
  myPostQuerySchema,
  postIdParamsSchema,
  postSlugParamsSchema,
  publicPostQuerySchema,
  updatePostBodySchema,
} from "./validators/posts.schemas.js";

export function createPostsRouter(
  controller: PostsController,
  tokenVerifier: AccessTokenVerifier,
): Router {
  const router = Router();
  const requiredAuth = authenticate(tokenVerifier);
  const optionalAuth = authenticateOptional(tokenVerifier);

  // Static paths must be registered before /:id.
  router.get("/", validate({ query: publicPostQuerySchema }), controller.listPublished);
  router.get("/mine", requiredAuth, validate({ query: myPostQuerySchema }), controller.listMine);
  router.get("/slug/:slug", validate({ params: postSlugParamsSchema }), controller.getBySlug);
  router.get("/:id", optionalAuth, validate({ params: postIdParamsSchema }), controller.getById);

  router.post("/", requiredAuth, validate({ body: createPostBodySchema }), controller.create);
  router.patch(
    "/:id",
    requiredAuth,
    validate({ params: postIdParamsSchema, body: updatePostBodySchema }),
    requireIfMatch,
    controller.update,
  );
  router.post(
    "/:id/publish",
    requiredAuth,
    validate({ params: postIdParamsSchema }),
    requireIfMatch,
    controller.publish,
  );
  router.post(
    "/:id/unpublish",
    requiredAuth,
    validate({ params: postIdParamsSchema }),
    requireIfMatch,
    controller.unpublish,
  );
  router.post(
    "/:id/archive",
    requiredAuth,
    validate({ params: postIdParamsSchema }),
    requireIfMatch,
    controller.archive,
  );
  router.post(
    "/:id/restore",
    requiredAuth,
    validate({ params: postIdParamsSchema }),
    requireIfMatch,
    controller.restore,
  );
  router.delete(
    "/:id",
    requiredAuth,
    validate({ params: postIdParamsSchema }),
    requireIfMatch,
    controller.delete,
  );

  return router;
}
