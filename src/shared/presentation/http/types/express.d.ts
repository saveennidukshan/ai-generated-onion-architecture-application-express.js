import type { AuthenticatedPrincipal } from "../../../application/ports/access-token-verifier.port.js";

declare global {
  namespace Express {
    interface Request {
      principal?: AuthenticatedPrincipal;
    }
  }
}

export {};
