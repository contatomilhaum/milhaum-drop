import { NextResponse, type NextRequest } from "next/server";
import { requireApiSession } from "@/lib/auth/require-session";
import { toErrorResponse } from "@/lib/http/error-response";
import { createMarketplacesModule } from "@/modules/marketplaces";

export async function GET(request: NextRequest) {
  try {
    const { user } = await requireApiSession();
    const url = new URL(request.url);
    const includeDisconnected =
      url.searchParams.get("includeDisconnected") !== "false";

    const { connectionService } = createMarketplacesModule();
    const overview = await connectionService.getOverview(
      user.id,
      user.accessTier,
      includeDisconnected
    );

    return NextResponse.json(overview, { status: 200 });
  } catch (err) {
    return toErrorResponse(err);
  }
}
