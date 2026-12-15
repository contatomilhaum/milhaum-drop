import { NextResponse, type NextRequest } from "next/server";
import { requireApiSession } from "@/lib/auth/require-session";
import { anonymizeIp } from "@/lib/db/prisma";
import { toErrorResponse } from "@/lib/http/error-response";
import { createAuthModule } from "@/modules/auth";
import { createMarketplacesModule } from "@/modules/marketplaces";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { user } = await requireApiSession();
    const { profileService } = createAuthModule();
    profileService.assertActiveSubscription(user);

    const { id } = await context.params;
    const { tokenManager } = createMarketplacesModule();
    const connection = await tokenManager.refreshForUser(
      id,
      user.id,
      anonymizeIp(request.headers.get("x-forwarded-for"))
    );

    return NextResponse.json({ connection }, { status: 200 });
  } catch (err) {
    return toErrorResponse(err);
  }
}
