import { DomainError } from "../../../../shared/domain/errors/domain.error.js";

export class PostTitle {
  public readonly value: string;

  constructor(raw: string) {
    const value = raw.trim().replace(/\s+/g, " ");
    if (value.length < 3 || value.length > 160) {
      throw new DomainError("INVALID_POST_TITLE", "Post title must contain 3 to 160 characters.");
    }
    this.value = value;
    Object.freeze(this);
  }
}
