import { readFileSync } from "node:fs";
import { createPublicKey } from "node:crypto";
import { jwtVerify, type KeyInput } from "jose";
import type {
  AccessTokenVerifier,
  AuthenticatedPrincipal,
} from "../../application/ports/access-token-verifier.port.js";
import { UnauthorizedError } from "../../application/errors/request.errors.js";

export class JoseAccessTokenVerifier implements AccessTokenVerifier {
  private readonly publicKey: KeyInput;

  constructor(
    publicKeyPath: string,
    private readonly issuer: string,
    private readonly audience: string,
  ) {
    try {
      this.publicKey = createPublicKey(readFileSync(publicKeyPath));
    } catch {
      throw new Error(`Unable to load JWT public key from: ${publicKeyPath}`);
    }
  }

  async verify(token: string): Promise<AuthenticatedPrincipal> {
    try {
      const { payload } = await jwtVerify(token, this.publicKey, {
        algorithms: ["RS256"],
        requiredClaims: ["exp", "sub"],
        issuer: this.issuer,
        audience: this.audience,
      });

      if (
        typeof payload.sub !== "string" ||
        !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
          payload.sub,
        ) ||
        payload.type !== "access"
      ) {
        throw new UnauthorizedError("The supplied token is not a valid access token.");
      }

      return { userId: payload.sub };
    } catch (error) {
      if (error instanceof UnauthorizedError) throw error;
      throw new UnauthorizedError("The access token is invalid or expired.");
    }
  }
}
