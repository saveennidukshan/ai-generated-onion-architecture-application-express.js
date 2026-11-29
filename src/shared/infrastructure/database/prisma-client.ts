import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../../../generated/prisma/client.js";
import { env } from "../../config/env.js";

const adapter = new PrismaPg({
  connectionString: env.DATABASE_URL,
  max: env.DB_POOL_MAX,
  connectionTimeoutMillis: 5_000,
  idleTimeoutMillis: 30_000,
});

// One Prisma Client per Node.js process. Do not instantiate this inside a request.
// Size DB_POOL_MAX against the database connection budget across all replicas.
export const prisma = new PrismaClient({ adapter });
