CREATE TYPE "post_status" AS ENUM ('DRAFT', 'PUBLISHED', 'ARCHIVED');

CREATE TABLE "posts" (
    "id" UUID NOT NULL,
    "author_id" UUID NOT NULL,
    "title" VARCHAR(160) NOT NULL,
    "slug" VARCHAR(180) NOT NULL,
    "slug_locked" BOOLEAN NOT NULL DEFAULT FALSE,
    "excerpt" VARCHAR(320),
    "content" TEXT NOT NULL,
    "cover_image_url" VARCHAR(2048),
    "status" "post_status" NOT NULL DEFAULT 'DRAFT',
    "seo_title" VARCHAR(70),
    "seo_description" VARCHAR(160),
    "published_at" TIMESTAMPTZ(3),
    "archived_at" TIMESTAMPTZ(3),
    "version" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "posts_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "posts_version_positive_check" CHECK ("version" >= 1),
    CONSTRAINT "posts_publication_state_check" CHECK (
      ("status" = 'PUBLISHED' AND "published_at" IS NOT NULL AND "archived_at" IS NULL)
      OR ("status" = 'DRAFT' AND "published_at" IS NULL AND "archived_at" IS NULL)
      OR ("status" = 'ARCHIVED' AND "archived_at" IS NOT NULL)
    )
);

CREATE UNIQUE INDEX "posts_slug_key" ON "posts"("slug");
CREATE INDEX "posts_public_feed_idx" ON "posts"("status", "published_at" DESC, "id" DESC);
CREATE INDEX "posts_author_updated_idx" ON "posts"("author_id", "updated_at" DESC, "id" DESC);
CREATE INDEX "posts_author_status_idx" ON "posts"("author_id", "status");

-- author_id intentionally has no foreign key because identity is owned by the
-- separate Auth/Users bounded context. The auth service remains the source of truth.
