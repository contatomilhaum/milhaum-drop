import { NextResponse, type NextRequest } from "next/server";
import { requireApiSession } from "@/lib/auth/require-session";
import { anonymizeIp } from "@/lib/db/prisma";
import { toErrorResponse } from "@/lib/http/error-response";
import { createMarketplacesModule } from "@/modules/marketplaces";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { user } = await requireApiSession();
    const { id } = await context.params;
    const body = await request.json().catch(() => ({}));

    const { connectionService } = createMarketplacesModule();
    const connection = await connectionService.disconnect(
      id,
      user.id,
      body,
      anonymizeIp(request.headers.get("x-forwarded-for"))
    );

    return NextResponse.json({ connection }, { status: 200 });
  } catch (err) {
    return toErrorResponse(err);
  }
}
