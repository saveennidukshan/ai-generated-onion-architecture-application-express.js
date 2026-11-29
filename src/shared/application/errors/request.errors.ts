import { ApplicationError } from "./application.error.js";

export class ValidationHttpError extends ApplicationError {
  constructor(details: unknown) {
    super({
      code: "VALIDATION_ERROR",
      message: "One or more request fields are invalid.",
      statusCode: 400,
      details,
    });
  }
}

export class UnauthorizedError extends ApplicationError {
  constructor(message = "Authentication is required.") {
    super({ code: "UNAUTHENTICATED", message, statusCode: 401 });
  }
}

export class InvalidIfMatchError extends ApplicationError {
  constructor() {
    super({
      code: "INVALID_IF_MATCH",
      message: 'If-Match must contain one strong version ETag, for example: "3".',
      statusCode: 400,
    });
  }
}

export class PreconditionRequiredError extends ApplicationError {
  constructor() {
    super({
      code: "PRECONDITION_REQUIRED",
      message: "This operation requires the If-Match header returned by a previous read.",
      statusCode: 428,
    });
  }
}
