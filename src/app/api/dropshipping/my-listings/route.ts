import { NextResponse, type NextRequest } from "next/server";
import { requireApiSession } from "@/lib/auth/require-session";
import { toErrorResponse } from "@/lib/http/error-response";
import { createDropshippingModule } from "@/modules/dropshipping";

export async function GET(request: NextRequest) {
  try {
    const { user } = await requireApiSession();
    const { searchParams } = new URL(request.url);
    const { catalogService } = createDropshippingModule();

    const result = await catalogService.listMyListings(user.id, {
      q: searchParams.get("q") ?? "",
      page: searchParams.get("page") ?? "1",
      pageSize: searchParams.get("pageSize") ?? "10",
    });

    return NextResponse.json(result, { status: 200 });
  } catch (err) {
    return toErrorResponse(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const { user } = await requireApiSession();
    const body = await request.json();
    const { catalogService } = createDropshippingModule();
    const ip =
      request.headers.get("x-forwarded-for") ?? request.headers.get("x-real-ip");

    const result = await catalogService.addToMyListings(user.id, body, ip);
    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    return toErrorResponse(err);
  }
}
