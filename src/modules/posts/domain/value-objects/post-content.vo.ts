import { DomainError } from "../../../../shared/domain/errors/domain.error.js";

export class PostContent {
  public readonly value: string;

  constructor(raw: string) {
    const value = raw.trim();
    if (value.length === 0 || value.length > 100_000) {
      throw new DomainError(
        "INVALID_POST_CONTENT",
        "Post content must contain between 1 and 100,000 characters.",
      );
    }
    this.value = value;
    Object.freeze(this);
  }
}
