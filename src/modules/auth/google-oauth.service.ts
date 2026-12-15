import { createHash, randomBytes } from "node:crypto";
import { getEnv } from "@/lib/env";
import { AppError } from "@/lib/http/error-response";
import { AuditService } from "./audit.service";
import { toPublicUserDto } from "./profile.service";
import { SessionService } from "./session.service";
import type { AuthRepository, PublicUserDto } from "./types";
import { normalizeEmail } from "./validators";

const GOOGLE_TIMEOUT_MS = 10_000;

export interface GoogleUserProfile {
  sub: string;
  email: string;
  emailVerified: boolean;
  name: string;
}

export interface GoogleOAuthClient {
  buildAuthorizationUrl(params: {
    state: string;
    codeChallenge: string;
    redirectUri: string;
  }): string;
  exchangeCodeAndFetchUser(params: {
    code: string;
    codeVerifier: string;
    redirectUri: string;
  }): Promise<GoogleUserProfile>;
}

export class HttpGoogleOAuthClient implements GoogleOAuthClient {
  buildAuthorizationUrl(params: {
    state: string;
    codeChallenge: string;
    redirectUri: string;
  }): string {
    const env = getEnv();
    if (!env.GOOGLE_CLIENT_ID) {
      throw new AppError({
        status: 503,
        code: "GOOGLE_OAUTH_NOT_CONFIGURED",
        message:
          "Login com Google ainda não está configurado neste ambiente. Utilize e-mail e senha.",
      });
    }

    const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
    url.searchParams.set("client_id", env.GOOGLE_CLIENT_ID);
    url.searchParams.set("redirect_uri", params.redirectUri);
    url.searchParams.set("response_type", "code");
    url.searchParams.set("scope", "openid email profile");
    url.searchParams.set("state", params.state);
    url.searchParams.set("code_challenge", params.codeChallenge);
    url.searchParams.set("code_challenge_method", "S256");
    url.searchParams.set("prompt", "select_account");
    return url.toString();
  }

  async exchangeCodeAndFetchUser(params: {
    code: string;
    codeVerifier: string;
    redirectUri: string;
  }): Promise<GoogleUserProfile> {
    const env = getEnv();
    if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) {
      throw new AppError({
        status: 503,
        code: "GOOGLE_OAUTH_NOT_CONFIGURED",
        message:
          "Login com Google indisponível no momento. Utilize e-mail e senha.",
      });
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), GOOGLE_TIMEOUT_MS);

    try {
      const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          client_id: env.GOOGLE_CLIENT_ID,
          client_secret: env.GOOGLE_CLIENT_SECRET,
          code: params.code,
          code_verifier: params.codeVerifier,
          grant_type: "authorization_code",
          redirect_uri: params.redirectUri,
        }),
        signal: controller.signal,
      });

      if (!tokenRes.ok) {
        throw new AppError({
          status: 502,
          code: "GOOGLE_OAUTH_ERROR",
          message:
            "Não foi possível validar o login com o Google. Tente novamente ou entre com e-mail e senha.",
        });
      }

      const tokenJson = (await tokenRes.json()) as { access_token?: string };
      if (!tokenJson.access_token) {
        throw new AppError({
          status: 502,
          code: "GOOGLE_OAUTH_ERROR",
          message: "Resposta inválida do Google ao autenticar.",
        });
      }

      const userRes = await fetch(
        "https://openidconnect.googleapis.com/v1/userinfo",
        {
          headers: { Authorization: `Bearer ${tokenJson.access_token}` },
          signal: controller.signal,
        }
      );

      if (!userRes.ok) {
        throw new AppError({
          status: 502,
          code: "GOOGLE_OAUTH_ERROR",
          message: "Não foi possível obter os dados da sua conta Google.",
        });
      }

      const info = (await userRes.json()) as {
        sub?: string;
        email?: string;
        email_verified?: boolean;
        name?: string;
      };

      if (!info.sub || !info.email) {
        throw new AppError({
          status: 400,
          code: "GOOGLE_PROFILE_INCOMPLETE",
          message: "A conta Google não retornou identificador ou e-mail.",
        });
      }

      return {
        sub: info.sub,
        email: info.email,
        emailVerified: Boolean(info.email_verified),
        name: info.name?.trim() || info.email.split("@")[0] || "Usuário",
      };
    } catch (err) {
      if (err instanceof AppError) {
        throw err;
      }
      throw new AppError({
        status: 504,
        code: "GOOGLE_OAUTH_TIMEOUT",
        message:
          "O login com Google demorou além do esperado. Tente novamente ou use e-mail e senha.",
      });
    } finally {
      clearTimeout(timer);
    }
  }
}

export function createPkceChallenge(): {
  state: string;
  codeVerifier: string;
  codeChallenge: string;
} {
  const state = randomBytes(24).toString("base64url");
  const codeVerifier = randomBytes(32).toString("base64url");
  const codeChallenge = createHash("sha256")
    .update(codeVerifier)
    .digest("base64url");
  return { state, codeVerifier, codeChallenge };
}

export class GoogleOAuthService {
  constructor(
    private readonly repo: AuthRepository,
    private readonly oauthClient: GoogleOAuthClient,
    private readonly sessionService: SessionService,
    private readonly audit: AuditService
  ) {}

  startLogin(redirectUri: string): {
    authorizationUrl: string;
    state: string;
    codeVerifier: string;
  } {
    const { state, codeVerifier, codeChallenge } = createPkceChallenge();
    const authorizationUrl = this.oauthClient.buildAuthorizationUrl({
      state,
      codeChallenge,
      redirectUri,
    });
    return { authorizationUrl, state, codeVerifier };
  }

  async handleCallback(params: {
    code: string;
    codeVerifier: string;
    redirectUri: string;
    ipAnonymized: string | null;
    userAgent: string | null;
  }): Promise<{ user: PublicUserDto; rawSessionToken: string }> {
    let profile: GoogleUserProfile;
    try {
      profile = await this.oauthClient.exchangeCodeAndFetchUser({
        code: params.code,
        codeVerifier: params.codeVerifier,
        redirectUri: params.redirectUri,
      });
    } catch (err) {
      await this.audit.log({
        eventType: "GOOGLE_AUTH_FAILED",
        ipAnonymized: params.ipAnonymized,
      });
      throw err;
    }

    if (!profile.emailVerified) {
      await this.audit.log({
        eventType: "GOOGLE_AUTH_FAILED",
        ipAnonymized: params.ipAnonymized,
      });
      throw new AppError({
        status: 403,
        code: "GOOGLE_EMAIL_NOT_VERIFIED",
        message:
          "Sua conta Google precisa estar com o e-mail verificado para entrar.",
      });
    }

    const email = normalizeEmail(profile.email);
    let user = await this.repo.findUserByGoogleSub(profile.sub);

    if (!user) {
      const existingByEmail = await this.repo.findUserByEmail(email);
      if (existingByEmail) {
        user = await this.repo.linkGoogleSub(existingByEmail.id, profile.sub);
        await this.audit.log({
          userId: user.id,
          eventType: "GOOGLE_LINKED",
          ipAnonymized: params.ipAnonymized,
        });
      } else {
        user = await this.repo.createUser({
          name: profile.name,
          email,
          passwordHash: null,
          googleSub: profile.sub,
          accessTier: "DEMO",
        });
      }
    }

    const { rawToken } = await this.sessionService.createSession({
      userId: user.id,
      ipAnonymized: params.ipAnonymized,
      userAgent: params.userAgent,
    });

    await this.audit.log({
      userId: user.id,
      eventType: "GOOGLE_LOGIN_SUCCESS",
      ipAnonymized: params.ipAnonymized,
    });

    return {
      user: toPublicUserDto(user),
      rawSessionToken: rawToken,
    };
  }
}
