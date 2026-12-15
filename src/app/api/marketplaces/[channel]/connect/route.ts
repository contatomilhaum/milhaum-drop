import { NextResponse, type NextRequest } from "next/server";
import { requireApiSession } from "@/lib/auth/require-session";
import { anonymizeIp } from "@/lib/db/prisma";
import { getEnv } from "@/lib/env";
import { toErrorResponse } from "@/lib/http/error-response";
import {
  connectChannelBodySchema,
  createMarketplacesModule,
} from "@/modules/marketplaces";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ channel: string }> }
) {
  try {
    const { user } = await requireApiSession();
    const { channel } = await context.params;
    const rawBody = await request.json().catch(() => undefined);
    const parsedBody = connectChannelBodySchema.parse(rawBody);

    const baseUrl = getEnv().APP_URL.replace(/\/$/, "");
    const redirectUri = `${baseUrl}/api/marketplaces/${channel}/callback`;

    const { oauthService } = createMarketplacesModule();
    const result = await oauthService.startConnect({
      user: { id: user.id, accessTier: user.accessTier },
      channelSlug: channel,
      redirectUri,
      reconnectConnectionId: parsedBody?.reconnectConnectionId,
      ipAnonymized: anonymizeIp(request.headers.get("x-forwarded-for")),
    });

    return NextResponse.json(result, { status: 200 });
  } catch (err) {
    return toErrorResponse(err);
  }
}
