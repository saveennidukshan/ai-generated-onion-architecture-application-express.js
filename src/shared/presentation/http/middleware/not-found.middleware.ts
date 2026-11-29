import type { RequestHandler } from "express";
import { ApplicationError } from "../../../application/errors/application.error.js";

export const notFoundMiddleware: RequestHandler = (req, _res, next) => {
  next(new ApplicationError({
    code: "ROUTE_NOT_FOUND",
    message: "The requested resource was not found.",
    statusCode: 404,
  }));
};
