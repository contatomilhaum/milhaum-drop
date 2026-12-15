import { NextResponse, type NextRequest } from "next/server";
import { requireApiSession } from "@/lib/auth/require-session";
import { toErrorResponse } from "@/lib/http/error-response";
import { createManagementModule } from "@/modules/management";

export async function GET(request: NextRequest) {
  try {
    await requireApiSession();
    const { searchParams } = new URL(request.url);
    const rawFormat = searchParams.get("format");
    const format: "xlsx" | "csv" = rawFormat === "csv" ? "csv" : "xlsx";

    const { productImportService } = createManagementModule();
    const file = await productImportService.generateTemplate(format);

    return new NextResponse(new Uint8Array(file.buffer), {
      status: 200,
      headers: {
        "Content-Type": file.contentType,
        "Content-Disposition": `attachment; filename="${file.fileName}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    return toErrorResponse(err);
  }
}
