import type { RequestHandler } from "express";
import {
  InvalidIfMatchError,
  PreconditionRequiredError,
} from "../../../application/errors/request.errors.js";

export const requireIfMatch: RequestHandler = (req, res, next) => {
  const header = req.header("if-match");
  if (!header) throw new PreconditionRequiredError();

  // Deliberately accept one strong ETag only. Weak tags, wildcard and ETag lists
  // are rejected so the version precondition remains unambiguous.
  const match = /^"([1-9]\d*)"$/.exec(header.trim());
  if (!match?.[1]) throw new InvalidIfMatchError();

  const version = Number(match[1]);
  if (!Number.isSafeInteger(version)) throw new InvalidIfMatchError();
  res.locals.expectedVersion = version;
  next();
};

export function getExpectedVersion(res: { locals: Record<string, unknown> }): number {
  const value = res.locals.expectedVersion;
  if (typeof value !== "number") throw new InvalidIfMatchError();
  return value;
}

export function etagForVersion(version: number): string {
  return `"${version}"`;
}
