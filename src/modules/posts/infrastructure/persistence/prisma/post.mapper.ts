import type { Post as DatabasePost } from "../../../../../generated/prisma/client.js";
import { Post } from "../../../domain/entities/post.entity.js";
import { PostStatus } from "../../../domain/enums/post-status.enum.js";

export class PostMapper {
  static toDomain(record: DatabasePost): Post {
    return Post.reconstitute({
      id: record.id,
      authorId: record.authorId,
      title: record.title,
      slug: record.slug,
      slugLocked: record.slugLocked,
      excerpt: record.excerpt,
      content: record.content,
      coverImageUrl: record.coverImageUrl,
      status: record.status as PostStatus,
      seoTitle: record.seoTitle,
      seoDescription: record.seoDescription,
      publishedAt: record.publishedAt,
      archivedAt: record.archivedAt,
      version: record.version,
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
    });
  }

  static toCreateData(post: Post) {
    const snapshot = post.toSnapshot();
    return {
      id: snapshot.id,
      authorId: snapshot.authorId,
      title: snapshot.title,
      slug: snapshot.slug,
      slugLocked: snapshot.slugLocked,
      excerpt: snapshot.excerpt,
      content: snapshot.content,
      coverImageUrl: snapshot.coverImageUrl,
      status: snapshot.status,
      seoTitle: snapshot.seoTitle,
      seoDescription: snapshot.seoDescription,
      publishedAt: snapshot.publishedAt,
      archivedAt: snapshot.archivedAt,
      version: snapshot.version,
      createdAt: snapshot.createdAt,
      updatedAt: snapshot.updatedAt,
    };
  }

  static toUpdateData(post: Post) {
    const snapshot = post.toSnapshot();
    return {
      title: snapshot.title,
      slug: snapshot.slug,
      slugLocked: snapshot.slugLocked,
      excerpt: snapshot.excerpt,
      content: snapshot.content,
      coverImageUrl: snapshot.coverImageUrl,
      status: snapshot.status,
      seoTitle: snapshot.seoTitle,
      seoDescription: snapshot.seoDescription,
      publishedAt: snapshot.publishedAt,
      archivedAt: snapshot.archivedAt,
      updatedAt: snapshot.updatedAt,
      version: { increment: 1 },
    };
  }
}
