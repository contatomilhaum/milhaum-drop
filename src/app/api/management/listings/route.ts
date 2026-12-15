import { NextResponse, type NextRequest } from "next/server";
import { requireApiSession } from "@/lib/auth/require-session";
import { toErrorResponse } from "@/lib/http/error-response";
import { createManagementModule } from "@/modules/management";

export async function GET(request: NextRequest) {
  try {
    const { user } = await requireApiSession();
    const { searchParams } = new URL(request.url);
    const { listingService } = createManagementModule();

    const result = await listingService.listListings(user.id, {
      q: searchParams.get("q") ?? "",
      status: searchParams.get("status") ?? undefined,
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
    const { listingService } = createManagementModule();
    const ip =
      request.headers.get("x-forwarded-for") ?? request.headers.get("x-real-ip");

    const listing = await listingService.createListing(user.id, body, ip);
    return NextResponse.json({ listing }, { status: 201 });
  } catch (err) {
    return toErrorResponse(err);
  }
}
