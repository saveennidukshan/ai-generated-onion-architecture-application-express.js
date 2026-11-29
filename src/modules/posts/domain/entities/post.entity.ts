import { DomainError } from "../../../../shared/domain/errors/domain.error.js";
import { PostContent } from "../value-objects/post-content.vo.js";
import { PostSlug } from "../value-objects/post-slug.vo.js";
import { PostTitle } from "../value-objects/post-title.vo.js";
import { PostStatus } from "../enums/post-status.enum.js";

export interface PostSnapshot {
  readonly id: string;
  readonly authorId: string;
  readonly title: string;
  readonly slug: string;
  readonly slugLocked: boolean;
  readonly excerpt: string | null;
  readonly content: string;
  readonly coverImageUrl: string | null;
  readonly status: PostStatus;
  readonly seoTitle: string | null;
  readonly seoDescription: string | null;
  readonly publishedAt: Date | null;
  readonly archivedAt: Date | null;
  readonly version: number;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

export interface CreatePostProps {
  readonly id: string;
  readonly authorId: string;
  readonly title: string;
  readonly excerpt?: string | null;
  readonly content: string;
  readonly coverImageUrl?: string | null;
  readonly seoTitle?: string | null;
  readonly seoDescription?: string | null;
  readonly now: Date;
}

export interface UpdatePostDetails {
  readonly title?: string;
  readonly excerpt?: string | null;
  readonly content?: string;
  readonly coverImageUrl?: string | null;
  readonly seoTitle?: string | null;
  readonly seoDescription?: string | null;
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function assertUuid(value: string, field: string): void {
  if (!UUID_PATTERN.test(value)) {
    throw new DomainError(`INVALID_${field.toUpperCase()}`, `${field} must be a valid UUID.`);
  }
}

function nullableText(value: string | null | undefined, maxLength: number, field: string): string | null {
  if (value === undefined || value === null) return null;
  const normalized = value.trim();
  if (normalized.length === 0) return null;
  if (normalized.length > maxLength) {
    const codeField = field.toUpperCase().replace(/\s+/g, "_");
    throw new DomainError(`INVALID_${codeField}`, `${field} cannot exceed ${maxLength} characters.`);
  }
  return normalized;
}

function validateCoverUrl(value: string | null | undefined): string | null {
  if (value === undefined || value === null) return null;
  const normalized = value.trim();
  if (normalized === "") return null;
  if (normalized.length > 2048) {
    throw new DomainError("INVALID_COVER_IMAGE_URL", "Cover image URL cannot exceed 2048 characters.");
  }
  try {
    const parsed = new URL(normalized);
    if (
      (parsed.protocol !== "https:" && parsed.protocol !== "http:") ||
      parsed.username.length > 0 ||
      parsed.password.length > 0
    ) {
      throw new Error("Unsupported URL");
    }
  } catch {
    throw new DomainError("INVALID_COVER_IMAGE_URL", "Cover image URL must be a valid HTTP or HTTPS URL without embedded credentials.");
  }
  return normalized;
}

type MutablePostSnapshot = { -readonly [Key in keyof PostSnapshot]: PostSnapshot[Key] };

export class Post {
  private constructor(private props: MutablePostSnapshot) {}

  static create(input: CreatePostProps): Post {
    assertUuid(input.id, "post_id");
    assertUuid(input.authorId, "author_id");
    const title = new PostTitle(input.title).value;
    const content = new PostContent(input.content).value;
    const now = new Date(input.now);

    return new Post({
      id: input.id,
      authorId: input.authorId,
      title,
      slug: PostSlug.fromTitle(title).value,
      slugLocked: false,
      excerpt: nullableText(input.excerpt, 320, "excerpt"),
      content,
      coverImageUrl: validateCoverUrl(input.coverImageUrl),
      status: PostStatus.DRAFT,
      seoTitle: nullableText(input.seoTitle, 70, "SEO title"),
      seoDescription: nullableText(input.seoDescription, 160, "SEO description"),
      publishedAt: null,
      archivedAt: null,
      version: 1,
      createdAt: now,
      updatedAt: now,
    });
  }

  static reconstitute(snapshot: PostSnapshot): Post {
    return new Post({ ...snapshot });
  }

  get id(): string { return this.props.id; }
  get authorId(): string { return this.props.authorId; }
  get title(): string { return this.props.title; }
  get slug(): string { return this.props.slug; }
  get status(): PostStatus { return this.props.status; }
  get version(): number { return this.props.version; }
  get publishedAt(): Date | null {
    return this.props.publishedAt ? new Date(this.props.publishedAt) : null;
  }
  get updatedAt(): Date { return new Date(this.props.updatedAt); }

  updateDetails(input: UpdatePostDetails, now: Date): void {
    // Validate and normalize the entire command before mutating the aggregate.
    const nextTitle = input.title === undefined ? this.props.title : new PostTitle(input.title).value;
    const titleChanged = nextTitle !== this.props.title;
    const nextSlug = titleChanged && !this.props.slugLocked
      ? PostSlug.fromTitle(nextTitle).value
      : this.props.slug;
    const nextContent = input.content === undefined
      ? this.props.content
      : new PostContent(input.content).value;
    const nextExcerpt = input.excerpt === undefined
      ? this.props.excerpt
      : nullableText(input.excerpt, 320, "excerpt");
    const nextCoverImageUrl = input.coverImageUrl === undefined
      ? this.props.coverImageUrl
      : validateCoverUrl(input.coverImageUrl);
    const nextSeoTitle = input.seoTitle === undefined
      ? this.props.seoTitle
      : nullableText(input.seoTitle, 70, "SEO title");
    const nextSeoDescription = input.seoDescription === undefined
      ? this.props.seoDescription
      : nullableText(input.seoDescription, 160, "SEO description");

    this.props.title = nextTitle;
    this.props.slug = nextSlug;
    this.props.content = nextContent;
    this.props.excerpt = nextExcerpt;
    this.props.coverImageUrl = nextCoverImageUrl;
    this.props.seoTitle = nextSeoTitle;
    this.props.seoDescription = nextSeoDescription;
    this.touch(now);
  }

  publish(now: Date): void {
    if (this.props.status !== PostStatus.DRAFT) {
      throw new DomainError("POST_CANNOT_BE_PUBLISHED", "Only draft posts can be published.");
    }
    this.props.status = PostStatus.PUBLISHED;
    this.props.slugLocked = true;
    this.props.publishedAt = new Date(now);
    this.props.archivedAt = null;
    this.touch(now);
  }

  unpublish(now: Date): void {
    if (this.props.status !== PostStatus.PUBLISHED) {
      throw new DomainError("POST_NOT_PUBLISHED", "Only published posts can be unpublished.");
    }
    this.props.status = PostStatus.DRAFT;
    this.props.publishedAt = null;
    this.touch(now);
  }

  archive(now: Date): void {
    if (this.props.status === PostStatus.ARCHIVED) {
      throw new DomainError("POST_ALREADY_ARCHIVED", "Post is already archived.");
    }
    this.props.status = PostStatus.ARCHIVED;
    this.props.archivedAt = new Date(now);
    this.touch(now);
  }

  restore(now: Date): void {
    if (this.props.status !== PostStatus.ARCHIVED) {
      throw new DomainError("POST_NOT_ARCHIVED", "Only archived posts can be restored.");
    }
    this.props.status = PostStatus.DRAFT;
    this.props.publishedAt = null;
    this.props.archivedAt = null;
    this.touch(now);
  }

  toSnapshot(): PostSnapshot {
    return {
      ...this.props,
      publishedAt: this.props.publishedAt ? new Date(this.props.publishedAt) : null,
      archivedAt: this.props.archivedAt ? new Date(this.props.archivedAt) : null,
      createdAt: new Date(this.props.createdAt),
      updatedAt: new Date(this.props.updatedAt),
    };
  }

  private touch(now: Date): void {
    this.props.updatedAt = new Date(now);
  }
}
