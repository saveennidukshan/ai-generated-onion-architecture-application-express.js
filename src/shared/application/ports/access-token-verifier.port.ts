export interface AuthenticatedPrincipal {
  readonly userId: string;
}

export interface AccessTokenVerifier {
  verify(token: string): Promise<AuthenticatedPrincipal>;
}
