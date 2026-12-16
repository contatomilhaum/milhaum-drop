import { NextResponse, type NextRequest } from "next/server";
import { requireApiSession } from "@/lib/auth/require-session";
import { toErrorResponse } from "@/lib/http/error-response";
import { createDropshippingModule } from "@/modules/dropshipping";

export async function GET(request: NextRequest) {
  try {
    const { user } = await requireApiSession();
    const { searchParams } = new URL(request.url);
    const { catalogService } = createDropshippingModule();

    const result = await catalogService.listCatalog(user.id, {
      q: searchParams.get("q") ?? "",
      page: searchParams.get("page") ?? "1",
      pageSize: searchParams.get("pageSize") ?? "10",
    });

    return NextResponse.json(result, { status: 200 });
  } catch (err) {
    return toErrorResponse(err);
  }
}
