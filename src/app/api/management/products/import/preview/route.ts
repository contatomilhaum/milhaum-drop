import { NextResponse, type NextRequest } from "next/server";
import { requireApiSession } from "@/lib/auth/require-session";
import { AppError, toErrorResponse } from "@/lib/http/error-response";
import { MAX_SPREADSHEET_BYTES } from "@/lib/storage/object-storage";
import { createManagementModule } from "@/modules/management";

export async function POST(request: NextRequest) {
  try {
    const { user } = await requireApiSession();
    const formData = await request.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      throw new AppError({
        status: 400,
        code: "VALIDATION_ERROR",
        field: "file",
        message: "Selecione uma planilha .xlsx ou .csv para importar.",
      });
    }

    if (file.size > MAX_SPREADSHEET_BYTES) {
      throw new AppError({
        status: 400,
        code: "VALIDATION_ERROR",
        field: "file",
        message: "A planilha deve ter no máximo 5 MB.",
      });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const { productImportService } = createManagementModule();
    const preview = await productImportService.previewImport(
      user.id,
      file.name,
      buffer
    );

    return NextResponse.json(preview, { status: 200 });
  } catch (err) {
    return toErrorResponse(err);
  }
}
