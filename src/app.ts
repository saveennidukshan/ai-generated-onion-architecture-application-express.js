import express, { type Express, type Response } from "express";
import helmet from "helmet";
import cors from "cors";
import { pinoHttp } from "pino-http";
import type { Logger } from "pino";
import type { PostsController } from "./modules/posts/presentation/http/controllers/posts.controller.js";
import { createPostsRouter } from "./modules/posts/presentation/http/posts.routes.js";
import type { AccessTokenVerifier } from "./shared/application/ports/access-token-verifier.port.js";
import { requestIdMiddleware } from "./shared/presentation/http/middleware/request-id.middleware.js";
import { notFoundMiddleware } from "./shared/presentation/http/middleware/not-found.middleware.js";
import { createErrorHandler } from "./shared/presentation/http/middleware/error-handler.middleware.js";

export interface AppDependencies {
  readonly postsController: PostsController;
  readonly tokenVerifier: AccessTokenVerifier;
  readonly logger: Logger;
  readonly corsOrigins: readonly string[];
  readonly trustProxy: boolean;
  readonly readinessCheck: () => Promise<void>;
}

export function createApp(dependencies: AppDependencies): Express {
  const app = express();
  app.disable("x-powered-by");
  app.set("trust proxy", dependencies.trustProxy);

  app.use(requestIdMiddleware);
  app.use(
    pinoHttp({
      logger: dependencies.logger,
      genReqId: (_req, res) => String((res as unknown as Response).locals.requestId),
      customProps: (_req, res) => ({
        requestId: (res as unknown as Response).locals.requestId,
      }),
    }),
  );

  app.use(helmet());
  app.use(cors({
    origin(origin, callback) {
      if (!origin || dependencies.corsOrigins.includes(origin)) {
        callback(null, true);
        return;
      }
      // Browsers will not receive CORS permission for an untrusted origin.
      callback(null, false);
    },
    credentials: true,
    methods: ["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Authorization", "Content-Type", "If-Match"],
    exposedHeaders: ["ETag", "Location", "X-Request-ID"],
    maxAge: 600,
  }));
  // Private/no-store is the safe default. Public read handlers override it only
  // for published content that is identical for every caller.
  app.use((_req, res, next) => {
    res.setHeader("Cache-Control", "no-store");
    next();
  });
  app.use(express.json({ limit: "1mb", strict: true }));

  const health = express.Router();
  health.get("/live", (_req, res) => {
    res.status(200).json({ status: "ok" });
  });
  health.get("/ready", async (_req, res) => {
    await dependencies.readinessCheck();
    res.status(200).json({ status: "ready" });
  });
  app.use("/health", health);

  app.use(
    "/api/v1/posts",
    createPostsRouter(dependencies.postsController, dependencies.tokenVerifier),
  );

  app.use(notFoundMiddleware);
  app.use(createErrorHandler(dependencies.logger));

  return app;
}
