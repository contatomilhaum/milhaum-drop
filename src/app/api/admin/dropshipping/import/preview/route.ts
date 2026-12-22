import { NextResponse, type NextRequest } from "next/server";
import { requireAdminApiSession } from "@/lib/auth/require-admin";
import { AppError, toErrorResponse } from "@/lib/http/error-response";
import { createAdminModule } from "@/modules/admin";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    await requireAdminApiSession(
      request,
      "/api/admin/dropshipping/import/preview"
    );
    const formData = await request.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      throw new AppError({
        status: 400,
        code: "VALIDATION_ERROR",
        field: "file",
        message: "Selecione uma planilha .xlsx ou .csv.",
      });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const { dropshippingImportService } = createAdminModule();
    const data = await dropshippingImportService.previewImport({
      buffer,
      fileName: file.name,
    });
    return NextResponse.json(data, {
      status: 200,
      headers: { "Cache-Control": "no-store" },
    });
  } catch (err) {
    return toErrorResponse(err);
  }
}
