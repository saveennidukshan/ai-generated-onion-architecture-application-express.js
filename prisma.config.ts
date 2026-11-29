import "dotenv/config";
import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  // A placeholder allows `prisma generate` during image builds. The API itself
  // validates DATABASE_URL at startup and never connects using this fallback.
  datasource: {
    // Use a direct, unpooled URL for migrations when the runtime URL points at
    // PgBouncer or another transaction pooler.
    url: process.env.MIGRATION_DATABASE_URL ?? process.env.DATABASE_URL ??
      "postgresql://placeholder:placeholder@localhost:5432/placeholder",
  },
});
