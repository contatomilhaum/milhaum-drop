import type { NextResponse } from "next/server";
import { getEnv } from "@/lib/env";
import {
  SESSION_COOKIE_NAME,
  SESSION_TTL_SECONDS,
} from "@/modules/auth/session.service";

export const OAUTH_STATE_COOKIE = "milhaum_oauth_state";
export const OAUTH_VERIFIER_COOKIE = "milhaum_oauth_verifier";

function isProd(): boolean {
  return getEnv().NODE_ENV === "production";
}

export function setSessionCookie(response: NextResponse, rawToken: string): void {
  response.cookies.set(SESSION_COOKIE_NAME, rawToken, {
    httpOnly: true,
    secure: isProd(),
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });
}

export function clearSessionCookie(response: NextResponse): void {
  response.cookies.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    secure: isProd(),
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
}

export function setOAuthPkceCookies(
  response: NextResponse,
  state: string,
  codeVerifier: string
): void {
  const opts = {
    httpOnly: true,
    secure: isProd(),
    sameSite: "lax" as const,
    path: "/",
    maxAge: 600,
  };
  response.cookies.set(OAUTH_STATE_COOKIE, state, opts);
  response.cookies.set(OAUTH_VERIFIER_COOKIE, codeVerifier, opts);
}

export function clearOAuthPkceCookies(response: NextResponse): void {
  const opts = {
    httpOnly: true,
    secure: isProd(),
    sameSite: "lax" as const,
    path: "/",
    maxAge: 0,
  };
  response.cookies.set(OAUTH_STATE_COOKIE, "", opts);
  response.cookies.set(OAUTH_VERIFIER_COOKIE, "", opts);
}
