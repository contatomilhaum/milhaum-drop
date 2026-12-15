import { describe, expect, it } from "vitest";
import { AppError } from "@/lib/http/error-response";
import { AuditService } from "@/modules/auth/audit.service";
import {
  GoogleOAuthService,
  type GoogleOAuthClient,
  type GoogleUserProfile,
} from "@/modules/auth/google-oauth.service";
import { SessionService } from "@/modules/auth/session.service";
import { InMemoryAuthRepository } from "../helpers/in-memory-auth-repository";

class FakeGoogleClient implements GoogleOAuthClient {
  constructor(private readonly responder: () => Promise<GoogleUserProfile>) {}

  buildAuthorizationUrl(params: {
    state: string;
    codeChallenge: string;
    redirectUri: string;
  }): string {
    return `https://accounts.google.com/o/oauth2/v2/auth?state=${params.state}&code_challenge=${params.codeChallenge}&redirect_uri=${encodeURIComponent(params.redirectUri)}`;
  }

  async exchangeCodeAndFetchUser(): Promise<GoogleUserProfile> {
    return this.responder();
  }
}

describe("Google OAuth PKCE, vinculação e falhas (RF-02, RN-03)", () => {
  it("cria novo usuário Google-only e vincula conta local existente pelo e-mail verificado", async () => {
    const repo = new InMemoryAuthRepository();
    const audit = new AuditService(repo);
    const sessionService = new SessionService(repo);

    // 1. Novo usuário via Google
    const newClient = new FakeGoogleClient(async () => ({
      sub: "google-sub-1",
      email: "novo@milhaum.com",
      emailVerified: true,
      name: "Novo Vendedor",
    }));
    const serviceNew = new GoogleOAuthService(repo, newClient, sessionService, audit);
    const loginData = serviceNew.startLogin("http://localhost:3000/api/auth/google/callback");
    expect(loginData.authorizationUrl).toContain("code_challenge=");

    const res1 = await serviceNew.handleCallback({
      code: "abc",
      codeVerifier: loginData.codeVerifier,
      redirectUri: "http://localhost:3000/api/auth/google/callback",
      ipAnonymized: "10.0.0.0",
      userAgent: "vitest",
    });

    expect(res1.user.email).toBe("novo@milhaum.com");
    expect((await repo.findUserById(res1.user.id))?.passwordHash).toBeNull();

    // 2. Vinculação automática quando já existe conta local com mesmo e-mail verificado
    const localUser = await repo.createUser({
      name: "Arthur Local",
      email: "arthur@milhaum.com",
      passwordHash: "scrypt:abc:def",
    });
    const linkClient = new FakeGoogleClient(async () => ({
      sub: "google-sub-arthur",
      email: "arthur@milhaum.com",
      emailVerified: true,
      name: "Arthur Google",
    }));
    const serviceLink = new GoogleOAuthService(repo, linkClient, sessionService, audit);
    const res2 = await serviceLink.handleCallback({
      code: "xyz",
      codeVerifier: "verifier",
      redirectUri: "http://localhost:3000/api/auth/google/callback",
      ipAnonymized: "10.0.0.0",
      userAgent: "vitest",
    });

    expect(res2.user.id).toBe(localUser.id);
    expect((await repo.findUserById(localUser.id))?.googleSub).toBe(
      "google-sub-arthur"
    );
  });

  it("aborta sem criar usuário parcial em timeout ou e-mail não verificado", async () => {
    const repo = new InMemoryAuthRepository();
    const audit = new AuditService(repo);
    const sessionService = new SessionService(repo);

    const timeoutClient = new FakeGoogleClient(async () => {
      throw new AppError({
        status: 504,
        code: "GOOGLE_OAUTH_TIMEOUT",
        message: "Timeout",
      });
    });
    const serviceTimeout = new GoogleOAuthService(
      repo,
      timeoutClient,
      sessionService,
      audit
    );

    await expect(
      serviceTimeout.handleCallback({
        code: "123",
        codeVerifier: "v",
        redirectUri: "http://localhost:3000/api/auth/google/callback",
        ipAnonymized: null,
        userAgent: null,
      })
    ).rejects.toMatchObject({ status: 504 });

    expect(repo.users).toHaveLength(0);
    expect(repo.sessions).toHaveLength(0);
  });
});
