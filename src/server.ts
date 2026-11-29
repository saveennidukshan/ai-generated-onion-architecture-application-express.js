import "dotenv/config";
import { createServer } from "node:http";
import { env, corsOrigins } from "./shared/config/env.js";
import { prisma } from "./shared/infrastructure/database/prisma-client.js";
import { logger } from "./shared/infrastructure/logging/logger.js";
import { JoseAccessTokenVerifier } from "./shared/infrastructure/security/jose-access-token-verifier.js";
import { createPostsModule } from "./modules/posts/post.module.js";
import { createApp } from "./app.js";

const postsController = createPostsModule(prisma);
const tokenVerifier = new JoseAccessTokenVerifier(
  env.JWT_PUBLIC_KEY_PATH,
  env.JWT_ISSUER,
  env.JWT_AUDIENCE,
);

const app = createApp({
  postsController,
  tokenVerifier,
  logger,
  corsOrigins,
  trustProxy: env.TRUST_PROXY,
  readinessCheck: async () => {
    await prisma.$queryRaw`SELECT 1`;
  },
});

const server = createServer(app);
server.requestTimeout = 30_000;
server.headersTimeout = 15_000;
server.keepAliveTimeout = 5_000;
let shuttingDown = false;

server.listen(env.PORT, () => {
  logger.info({ port: env.PORT }, "Blog API is listening");
});

async function shutdown(signal: string): Promise<void> {
  if (shuttingDown) return;
  shuttingDown = true;
  logger.info({ signal }, "Graceful shutdown started");

  const forceExit = setTimeout(() => {
    logger.fatal("Graceful shutdown timed out; forcing process exit");
    process.exit(1);
  }, 15_000);
  forceExit.unref();

  await new Promise<void>((resolve) => {
    server.close(() => resolve());
  });
  await prisma.$disconnect();
  clearTimeout(forceExit);
  logger.info("Graceful shutdown completed");
}

process.on("SIGTERM", () => void shutdown("SIGTERM"));
process.on("SIGINT", () => void shutdown("SIGINT"));
process.on("unhandledRejection", (reason) => {
  logger.fatal({ err: reason }, "Unhandled promise rejection");
  void shutdown("unhandledRejection").finally(() => process.exit(1));
});
process.on("uncaughtException", (error) => {
  logger.fatal({ err: error }, "Uncaught exception");
  void shutdown("uncaughtException").finally(() => process.exit(1));
});
