import type { RequestHandler } from "express";
import type { AccessTokenVerifier } from "../../../application/ports/access-token-verifier.port.js";
import { UnauthorizedError } from "../../../application/errors/request.errors.js";

function extractBearerToken(authorization: string | undefined): string | null {
  if (!authorization) return null;
  const match = /^Bearer\s+([^\s]+)$/i.exec(authorization);
  if (!match?.[1]) throw new UnauthorizedError("Use the Bearer authentication scheme.");
  return match[1];
}

export function authenticate(verifier: AccessTokenVerifier): RequestHandler {
  return async (req, _res, next) => {
    const token = extractBearerToken(req.header("authorization"));
    if (!token) throw new UnauthorizedError();
    req.principal = await verifier.verify(token);
    next();
  };
}

export function authenticateOptional(verifier: AccessTokenVerifier): RequestHandler {
  return async (req, _res, next) => {
    const authorization = req.header("authorization");
    if (!authorization) {
      next();
      return;
    }

    const token = extractBearerToken(authorization);
    if (!token) throw new UnauthorizedError();
    req.principal = await verifier.verify(token);
    next();
  };
}
