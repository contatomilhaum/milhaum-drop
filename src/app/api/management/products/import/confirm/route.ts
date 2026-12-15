import { NextResponse, type NextRequest } from "next/server";
import { requireApiSession } from "@/lib/auth/require-session";
import { toErrorResponse } from "@/lib/http/error-response";
import { createManagementModule } from "@/modules/management";

export async function POST(request: NextRequest) {
  try {
    const { user } = await requireApiSession();
    const body = await request.json();
    const ip =
      request.headers.get("x-forwarded-for") ?? request.headers.get("x-real-ip");

    const { productImportService } = createManagementModule();
    const result = await productImportService.confirmImport(user.id, body, ip);

    return NextResponse.json(result, { status: 200 });
  } catch (err) {
    return toErrorResponse(err);
  }
}
