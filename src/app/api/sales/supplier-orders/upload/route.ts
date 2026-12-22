import { NextResponse, type NextRequest } from "next/server";
import { requireApiSession } from "@/lib/auth/require-session";
import { AppError, toErrorResponse } from "@/lib/http/error-response";
import {
  MAX_IMAGE_BYTES,
  createObjectStorageProvider,
  validateSupplierDocumentBuffer,
} from "@/lib/storage/object-storage";
import { createSalesModule } from "@/modules/sales";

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
        message: "Selecione um arquivo PDF, PNG, JPG ou WebP para enviar.",
      });
    }

    if (file.size > MAX_IMAGE_BYTES) {
      throw new AppError({
        status: 400,
        code: "VALIDATION_ERROR",
        field: "file",
        message: "O documento deve ter no máximo 5 MB.",
      });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const mimeType = validateSupplierDocumentBuffer(buffer, file.type || null);
    const objectStorage = createObjectStorageProvider();
    const uploaded = await objectStorage.uploadProductImage({
      userId: user.id,
      fileName: file.name,
      mimeType,
      buffer,
      folder: "supplier-orders",
    });

    const ip =
      request.headers.get("x-forwarded-for") ?? request.headers.get("x-real-ip");
    const { auditService } = createSalesModule();
    await auditService.log({
      userId: user.id,
      entityType: "SUPPLIER_DOCUMENT",
      entityId: null,
      eventType: "SUPPLIER_DOCUMENT_UPLOADED",
      ipAddress: ip,
      metadata: {
        mimeType: uploaded.mimeType,
        sizeBytes: uploaded.sizeBytes,
      },
    });

    return NextResponse.json(uploaded, { status: 201 });
  } catch (err) {
    return toErrorResponse(err);
  }
}
