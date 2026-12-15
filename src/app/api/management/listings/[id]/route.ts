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
    const { listingService } = createManagementModule();
    const ip =
      request.headers.get("x-forwarded-for") ?? request.headers.get("x-real-ip");

    const listing = await listingService.updateListing(id, user.id, body, ip);
    return NextResponse.json({ listing }, { status: 200 });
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
    const { listingService } = createManagementModule();
    const ip =
      request.headers.get("x-forwarded-for") ?? request.headers.get("x-real-ip");

    const result = await listingService.deleteListing(id, user.id, ip);
    return NextResponse.json(result, { status: 200 });
  } catch (err) {
    return toErrorResponse(err);
  }
}
