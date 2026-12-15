import { NextResponse, type NextRequest } from "next/server";
import { requireApiSession } from "@/lib/auth/require-session";
import { toErrorResponse } from "@/lib/http/error-response";
import { createManagementModule } from "@/modules/management";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { user } = await requireApiSession();
    const { id } = await context.params;
    const body = await request.json();
    const { productService } = createManagementModule();
    const ip =
      request.headers.get("x-forwarded-for") ?? request.headers.get("x-real-ip");

    const product = await productService.updateProduct(id, user.id, body, ip);
    return NextResponse.json({ product }, { status: 200 });
  } catch (err) {
    return toErrorResponse(err);
  }
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { user } = await requireApiSession();
    const { id } = await context.params;
    const { searchParams } = new URL(request.url);
    let confirmUnlink = searchParams.get("confirmUnlink") === "true";

    if (!confirmUnlink) {
      try {
        const body = (await request.json()) as { confirmUnlink?: boolean };
        if (body?.confirmUnlink === true) {
          confirmUnlink = true;
        }
      } catch {
        // Corpo JSON é opcional em DELETE
      }
    }

    const { productService } = createManagementModule();
    const ip =
      request.headers.get("x-forwarded-for") ?? request.headers.get("x-real-ip");

    const result = await productService.deleteProduct(
      id,
      user.id,
      { confirmUnlink },
      ip
    );
    return NextResponse.json(result, { status: 200 });
  } catch (err) {
    return toErrorResponse(err);
  }
}
