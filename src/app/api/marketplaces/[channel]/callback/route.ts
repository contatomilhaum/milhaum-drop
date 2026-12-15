import { NextResponse, type NextRequest } from "next/server";
import { requireApiSession } from "@/lib/auth/require-session";
import { anonymizeIp } from "@/lib/db/prisma";
import { getEnv } from "@/lib/env";
import { AppError, toErrorResponse } from "@/lib/http/error-response";
import { createMarketplacesModule } from "@/modules/marketplaces";

function wantsJson(request: NextRequest): boolean {
  const accept = request.headers.get("accept") ?? "";
  return accept.includes("application/json");
}

function redirectToSettings(
  request: NextRequest,
  params: Record<string, string>
): NextResponse {
  const target = new URL("/configuracoes/marketplaces", request.url);
  for (const [k, v] of Object.entries(params)) {
    target.searchParams.set(k, v);
  }
  return NextResponse.redirect(target);
}

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ channel: string }> }
) {
  const { channel } = await context.params;
  const url = new URL(request.url);
  const errorParam = url.searchParams.get("error");
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const shopId = url.searchParams.get("shop_id");

  if (errorParam === "access_denied") {
    return redirectToSettings(request, {
      oauth: "cancelled",
      channel,
    });
  }

  if (errorParam || !code || !state) {
    if (wantsJson(request)) {
      return toErrorResponse(
        new AppError({
          status: 400,
          code: "INVALID_OAUTH_CALLBACK",
          message: "Parâmetros OAuth obrigatórios ausentes ou autorização negada.",
        })
      );
    }
    return redirectToSettings(request, {
      oauth: errorParam ? "error" : "cancelled",
      code: errorParam ?? "MISSING_OAUTH_PARAMS",
      channel,
    });
  }

  try {
    const { user } = await requireApiSession();
    const baseUrl = getEnv().APP_URL.replace(/\/$/, "");
    const redirectUri = `${baseUrl}/api/marketplaces/${channel}/callback`;

    const { oauthService } = createMarketplacesModule();
    const result = await oauthService.handleCallback({
      user: { id: user.id, accessTier: user.accessTier },
      channelSlug: channel,
      code,
      state,
      redirectUri,
      shopId,
      ipAnonymized: anonymizeIp(request.headers.get("x-forwarded-for")),
    });

    if (wantsJson(request)) {
      return NextResponse.json(result, { status: 200 });
    }

    return redirectToSettings(request, {
      oauth: "success",
      channel,
      reconnected: result.isReconnect ? "1" : "0",
    });
  } catch (err) {
    if (wantsJson(request)) {
      return toErrorResponse(err);
    }
    const errorCode =
      err instanceof AppError ? err.code : "MARKETPLACE_OAUTH_ERROR";
    if (errorCode === "UNAUTHORIZED") {
      return NextResponse.redirect(new URL("/login", request.url));
    }
    return redirectToSettings(request, {
      oauth: "error",
      code: errorCode,
      channel,
    });
  }
}
