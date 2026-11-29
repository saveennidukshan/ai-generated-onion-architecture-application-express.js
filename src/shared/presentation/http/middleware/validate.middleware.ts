import type { RequestHandler } from "express";
import type { ObjectSchema } from "joi";
import { ValidationHttpError } from "../../../application/errors/request.errors.js";

type RequestSchemas = {
  body?: ObjectSchema;
  params?: ObjectSchema;
  query?: ObjectSchema;
};

export function validate(schemas: RequestSchemas): RequestHandler {
  return (req, res, next) => {
    const validated: Record<string, unknown> = {};

    for (const part of ["params", "query", "body"] as const) {
      const currentSchema = schemas[part];
      if (!currentSchema) continue;

      const { value, error } = currentSchema.validate(req[part], {
        abortEarly: false,
        allowUnknown: false,
        stripUnknown: true,
        convert: true,
      });

      if (error) {
        const details = error.details.map((detail) => ({
          field: detail.path.join("."),
          message: detail.message,
        }));
        throw new ValidationHttpError(details);
      }

      validated[part] = value;
    }

    res.locals.validated = validated;
    next();
  };
}

export function getValidated<T>(res: { locals: Record<string, unknown> }, part: "body" | "params" | "query"): T {
  const validated = res.locals.validated as Record<string, unknown> | undefined;
  return validated?.[part] as T;
}
