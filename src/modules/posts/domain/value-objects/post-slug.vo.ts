import { DomainError } from "../../../../shared/domain/errors/domain.error.js";

export class PostSlug {
  public readonly value: string;

  private constructor(value: string) {
    this.value = value;
    Object.freeze(this);
  }

  static fromTitle(title: string): PostSlug {
    const normalized = title
      .normalize("NFKC")
      .toLowerCase()
      .trim()
      // Keep letters, numbers, and combining marks. Marks are essential for
      // scripts such as Sinhala; punctuation/whitespace become one separator.
      .replace(/[^\p{L}\p{N}\p{M}]+/gu, "-")
      .replace(/^-+|-+$/g, "");
    // Array.from truncates by Unicode code point, not UTF-16 code unit, so a
    // supplementary character is never split in the middle of its surrogate pair.
    const value = Array.from(normalized).slice(0, 180).join("").replace(/-+$/g, "");

    if (!value) {
      throw new DomainError(
        "INVALID_POST_SLUG",
        "The title cannot be converted into a URL-safe slug.",
      );
    }

    return new PostSlug(value);
  }
}
