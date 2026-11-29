import { Prisma, PrismaClient } from "../../../../../generated/prisma/client.js";
import type {
  DeletePostResult,
  PostCursor,
  PostPageQuery,
  PostRepository,
} from "../../../domain/repositories/post.repository.js";
import type { Post } from "../../../domain/entities/post.entity.js";
import { PostMapper } from "./post.mapper.js";
import {
  PostNotFoundError,
  PostSlugConflictError,
  PostVersionConflictError,
} from "../../../application/errors/post.errors.js";

function isSlugUniqueConstraintError(error: unknown): boolean {
  if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== "P2002") {
    return false;
  }

  const target = error.meta?.target;
  if (Array.isArray(target)) {
    return target.some((field) => typeof field === "string" && field.toLowerCase().includes("slug"));
  }
  return typeof target === "string" && target.toLowerCase().includes("slug");
}

function cursorWhere(
  cursor: PostCursor | undefined,
  sortField: "publishedAt" | "updatedAt",
): Prisma.PostWhereInput {
  if (!cursor) return {};
  if (sortField === "publishedAt") {
    return {
      OR: [
        { publishedAt: { lt: cursor.sortAt } },
        { publishedAt: cursor.sortAt, id: { lt: cursor.id } },
      ],
    };
  }
  return {
    OR: [
      { updatedAt: { lt: cursor.sortAt } },
      { updatedAt: cursor.sortAt, id: { lt: cursor.id } },
    ],
  };
}

export class PrismaPostRepository implements PostRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async create(post: Post): Promise<Post> {
    try {
      const record = await this.prisma.post.create({
        data: PostMapper.toCreateData(post),
      });
      return PostMapper.toDomain(record);
    } catch (error) {
      if (isSlugUniqueConstraintError(error)) throw new PostSlugConflictError();
      throw error;
    }
  }

  async findById(id: string): Promise<Post | null> {
    const record = await this.prisma.post.findUnique({ where: { id } });
    return record ? PostMapper.toDomain(record) : null;
  }

  async findPublishedBySlug(slug: string): Promise<Post | null> {
    const record = await this.prisma.post.findFirst({
      where: { slug, status: "PUBLISHED" },
    });
    return record ? PostMapper.toDomain(record) : null;
  }

  async update(post: Post, expectedVersion: number): Promise<Post> {
    try {
      return await this.prisma.$transaction(async (transaction) => {
        const result = await transaction.post.updateMany({
          where: { id: post.id, version: expectedVersion },
          data: PostMapper.toUpdateData(post),
        });

        if (result.count === 0) {
          const exists = await transaction.post.findUnique({
            where: { id: post.id },
            select: { id: true },
          });
          if (!exists) throw new PostNotFoundError();
          throw new PostVersionConflictError();
        }

        const updated = await transaction.post.findUnique({ where: { id: post.id } });
        if (!updated) throw new PostNotFoundError();
        return PostMapper.toDomain(updated);
      });
    } catch (error) {
      if (isSlugUniqueConstraintError(error)) throw new PostSlugConflictError();
      throw error;
    }
  }

  async delete(id: string, expectedVersion: number): Promise<DeletePostResult> {
    const result = await this.prisma.post.deleteMany({
      where: { id, version: expectedVersion },
    });
    if (result.count > 0) return "deleted";

    const exists = await this.prisma.post.findUnique({
      where: { id },
      select: { id: true },
    });
    return exists ? "version-conflict" : "not-found";
  }

  async listPublished(query: PostPageQuery): Promise<Post[]> {
    const rows = await this.prisma.post.findMany({
      where: {
        status: "PUBLISHED",
        publishedAt: { not: null },
        ...cursorWhere(query.cursor, "publishedAt"),
      },
      orderBy: [{ publishedAt: "desc" }, { id: "desc" }],
      take: query.take,
    });
    return rows.map(PostMapper.toDomain);
  }

  async listByAuthor(authorId: string, query: PostPageQuery): Promise<Post[]> {
    const rows = await this.prisma.post.findMany({
      where: {
        authorId,
        ...(query.status ? { status: query.status } : {}),
        ...cursorWhere(query.cursor, "updatedAt"),
      },
      orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
      take: query.take,
    });
    return rows.map(PostMapper.toDomain);
  }
}
