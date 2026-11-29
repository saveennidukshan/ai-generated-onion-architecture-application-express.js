import { ApplicationError } from "../../../../shared/application/errors/application.error.js";

export class PostNotFoundError extends ApplicationError {
  constructor() {
    super({ code: "POST_NOT_FOUND", message: "Post was not found.", statusCode: 404 });
  }
}

export class PostSlugConflictError extends ApplicationError {
  constructor() {
    super({ code: "POST_SLUG_CONFLICT", message: "A post with this URL slug already exists.", statusCode: 409 });
  }
}

export class PostVersionConflictError extends ApplicationError {
  constructor() {
    super({
      code: "POST_VERSION_CONFLICT",
      message: "This post has changed since it was retrieved. Fetch the latest version and retry.",
      statusCode: 412,
    });
  }
}

export class InvalidPostCursorError extends ApplicationError {
  constructor() {
    super({ code: "INVALID_CURSOR", message: "The pagination cursor is invalid.", statusCode: 400 });
  }
}
