import type { ErrorRequestHandler } from "express";
import { ApplicationError } from "../../../application/errors/application.error.js";
import { DomainError } from "../../../domain/errors/domain.error.js";
import type { Logger } from "pino";

export function createErrorHandler(logger: Logger): ErrorRequestHandler {
  return (error: unknown, _req, res, next) => {
    if (res.headersSent) {
      next(error);
      return;
    }

    res.setHeader("Cache-Control", "no-store");
    const requestId = String(res.locals.requestId ?? "unknown");

    if (error instanceof ApplicationError) {
      if (error.statusCode === 401) {
        res.setHeader("WWW-Authenticate", 'Bearer realm="blog-api"');
      }
      res.status(error.statusCode).json({
        success: false,
        message: error.message,
        error: {
          code: error.code,
          ...(error.details === undefined ? {} : { details: error.details }),
        },
        meta: { requestId },
      });
      return;
    }

    if (error instanceof DomainError) {
      const statusCode = error.code.startsWith("INVALID_") ? 422 : 409;
      res.status(statusCode).json({
        success: false,
        message: error.message,
        error: { code: error.code },
        meta: { requestId },
      });
      return;
    }

    // Normalize common body-parser failures without exposing parser internals.
    if (typeof error === "object" && error !== null && "status" in error) {
      const status = (error as { status?: unknown }).status;
      const type = "type" in error ? String((error as { type?: unknown }).type) : "";
      if (status === 400 && type === "entity.parse.failed") {
        res.status(400).json({
          success: false,
          message: "Request body contains invalid JSON.",
          error: { code: "INVALID_JSON" },
          meta: { requestId },
        });
        return;
      }
      if (status === 413 || type === "entity.too.large") {
        res.status(413).json({
          success: false,
          message: "Request body is too large.",
          error: { code: "PAYLOAD_TOO_LARGE" },
          meta: { requestId },
        });
        return;
      }
      if (status === 415 || type === "charset.unsupported" || type === "encoding.unsupported") {
        res.status(415).json({
          success: false,
          message: "The request body encoding or charset is not supported.",
          error: { code: "UNSUPPORTED_CONTENT_ENCODING" },
          meta: { requestId },
        });
        return;
      }
    }

    const normalized = error instanceof Error ? error : new Error("Unknown error");
    logger.error({ err: normalized, requestId }, "Unhandled request error");

    res.status(500).json({
      success: false,
      message: "An unexpected error occurred.",
      error: { code: "INTERNAL_SERVER_ERROR" },
      meta: { requestId },
    });
  };
}
