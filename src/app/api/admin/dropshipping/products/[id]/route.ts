import { NextResponse, type NextRequest } from "next/server";
import { requireAdminApiSession } from "@/lib/auth/require-admin";
import { AppError, toErrorResponse } from "@/lib/http/error-response";
import { createAdminModule } from "@/modules/admin";

export const dynamic = "force-dynamic";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdminApiSession(
      request,
      "/api/admin/dropshipping/products/[id]"
    );
    const { id } = await context.params;
    const { dropshippingService } = createAdminModule();
    const data = await dropshippingService.getProductById(id);
    return NextResponse.json(data, {
      status: 200,
      headers: { "Cache-Control": "no-store" },
    });
  } catch (err) {
    return toErrorResponse(err);
  }
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { user, ipAnonymized } = await requireAdminApiSession(
      request,
      "/api/admin/dropshipping/products/[id]"
    );
    const { id } = await context.params;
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
    const { dropshippingService } = createAdminModule();
    const data = await dropshippingService.updateProduct({
      actorUserId: user.id,
      rawId: id,
      rawInput: body,
      ipAnonymized,
    });
    return NextResponse.json(data, {
      status: 200,
      headers: { "Cache-Control": "no-store" },
    });
  } catch (err) {
    return toErrorResponse(err);
  }
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { user, ipAnonymized } = await requireAdminApiSession(
      request,
      "/api/admin/dropshipping/products/[id]"
    );
    const { id } = await context.params;
    const { dropshippingService } = createAdminModule();
    const data = await dropshippingService.deleteProduct({
      actorUserId: user.id,
      rawId: id,
      ipAnonymized,
    });
    return NextResponse.json(data, {
      status: 200,
      headers: { "Cache-Control": "no-store" },
    });
  } catch (err) {
    return toErrorResponse(err);
  }
}
