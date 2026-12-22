import { NextResponse, type NextRequest } from "next/server";
import { requireAdminApiSession } from "@/lib/auth/require-admin";
import { AppError, toErrorResponse } from "@/lib/http/error-response";
import { createAdminModule } from "@/modules/admin";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    await requireAdminApiSession(request, "/api/admin/dropshipping/suppliers");
    const { supplierPixService } = createAdminModule();
    const items = await supplierPixService.listSuppliers();
    return NextResponse.json(
      { items },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    return toErrorResponse(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const { user, ipAnonymized } = await requireAdminApiSession(
      request,
      "/api/admin/dropshipping/suppliers"
    );
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      throw new AppError({
        status: 400,
        code: "INVALID_JSON",
        message: "Corpo da requisição inválido.",
      });
    }
    const { supplierPixService } = createAdminModule();
    const created = await supplierPixService.createSupplier({
      actorUserId: user.id,
      rawInput: body,
      ipAnonymized,
    });
    return NextResponse.json(created, {
      status: 201,
      headers: { "Cache-Control": "no-store" },
    });
  } catch (err) {
    return toErrorResponse(err);
  }
}
