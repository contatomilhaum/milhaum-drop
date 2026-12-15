import { NextResponse, type NextRequest } from "next/server";
import {
  clearOAuthPkceCookies,
  OAUTH_STATE_COOKIE,
  OAUTH_VERIFIER_COOKIE,
  setSessionCookie,
} from "@/lib/auth/cookies";
import { anonymizeIp } from "@/lib/db/prisma";
import { getEnv } from "@/lib/env";
import { createAuthModule } from "@/modules/auth";

function redirectToLoginWithError(request: NextRequest, errorCode: string) {
  const loginUrl = new URL("/login", request.url);
  loginUrl.searchParams.set("error", errorCode);
  const response = NextResponse.redirect(loginUrl);
  clearOAuthPkceCookies(response);
  return response;
}

export async function GET(request: NextRequest) {
  const url = new URL(request.url);
  const errorParam = url.searchParams.get("error");
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");

  if (errorParam || !code || !state) {
    return redirectToLoginWithError(
      request,
      errorParam === "access_denied" ? "google_cancelled" : "google_auth_failed"
    );
  }

  const expectedState = request.cookies.get(OAUTH_STATE_COOKIE)?.value;
  const codeVerifier = request.cookies.get(OAUTH_VERIFIER_COOKIE)?.value;

  if (!expectedState || !codeVerifier || expectedState !== state) {
    return redirectToLoginWithError(request, "google_state_mismatch");
  }

  const baseUrl = getEnv().APP_URL.replace(/\/$/, "");
  const redirectUri = `${baseUrl}/api/auth/google/callback`;

  try {
    const { googleOAuthService } = createAuthModule();
    const result = await googleOAuthService.handleCallback({
      code,
      codeVerifier,
      redirectUri,
      ipAnonymized: anonymizeIp(request.headers.get("x-forwarded-for")),
      userAgent: request.headers.get("user-agent"),
    });

    const response = NextResponse.redirect(new URL("/", request.url));
    clearOAuthPkceCookies(response);
    setSessionCookie(response, result.rawSessionToken);
    return response;
  } catch {
    return redirectToLoginWithError(request, "google_auth_failed");
  }
}
