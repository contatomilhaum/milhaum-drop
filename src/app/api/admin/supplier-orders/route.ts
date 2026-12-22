import { NextResponse, type NextRequest } from "next/server";
import { requireAdminApiSession } from "@/lib/auth/require-admin";
import { toErrorResponse } from "@/lib/http/error-response";
import { createAdminModule } from "@/modules/admin";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    await requireAdminApiSession(request, "/api/admin/supplier-orders");
    const { searchParams: sp } = new URL(request.url);
    const { supplierOrdersService } = createAdminModule();
    const data = await supplierOrdersService.listOrders({
      q: sp.get("q") ?? undefined,
      status: sp.get("status") ?? undefined,
      docFilter: sp.get("docFilter") ?? undefined,
      from: sp.get("from") || undefined,
      to: sp.get("to") || undefined,
      page: sp.get("page") ?? undefined,
      pageSize: sp.get("pageSize") ?? undefined,
    });
    return NextResponse.json(data, {
      status: 200,
      headers: { "Cache-Control": "no-store" },
    });
  } catch (err) {
    return toErrorResponse(err);
  }
}
