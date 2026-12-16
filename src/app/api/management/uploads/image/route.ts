import { NextResponse, type NextRequest } from "next/server";
import { requireApiSession } from "@/lib/auth/require-session";
import { AppError, toErrorResponse } from "@/lib/http/error-response";
import {
  MAX_IMAGE_BYTES,
  validateProductImageBuffer,
} from "@/lib/storage/object-storage";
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
        message: "Selecione uma imagem JPG, PNG ou WebP para enviar.",
      });
    }

    if (file.size > MAX_IMAGE_BYTES) {
      throw new AppError({
        status: 400,
        code: "VALIDATION_ERROR",
        field: "file",
        message: "A imagem deve ter no máximo 5 MB.",
      });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const mimeType = validateProductImageBuffer(buffer, file.type || null);
    const rawFolder = formData.get("folder");
    const folder = rawFolder === "dropshipping" ? "dropshipping" : "products";

    const { objectStorage, auditService } = createManagementModule();
    const uploaded = await objectStorage.uploadProductImage({
      userId: user.id,
      fileName: file.name,
      mimeType,
      buffer,
      folder,
    });

    const ip =
      request.headers.get("x-forwarded-for") ?? request.headers.get("x-real-ip");
    await auditService.log({
      userId: user.id,
      entityType: "UPLOAD",
      entityId: null,
      eventType: "IMAGE_UPLOADED",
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
