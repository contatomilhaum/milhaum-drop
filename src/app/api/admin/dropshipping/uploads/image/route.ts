import { NextResponse, type NextRequest } from "next/server";
import { requireAdminApiSession } from "@/lib/auth/require-admin";
import { AppError, toErrorResponse } from "@/lib/http/error-response";
import {
  MAX_IMAGE_BYTES,
  createObjectStorageProvider,
  validateProductImageBuffer,
} from "@/lib/storage/object-storage";
import { createAdminModule } from "@/modules/admin";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const { user, ipAnonymized } = await requireAdminApiSession(
      request,
      "/api/admin/dropshipping/uploads/image"
    );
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
    const storage = createObjectStorageProvider();
    const uploaded = await storage.uploadProductImage({
      userId: user.id,
      fileName: file.name,
      mimeType,
      buffer,
      folder: "dropshipping",
    });

    const { dropshippingService } = createAdminModule();
    await dropshippingService.logImageUpload({
      actorUserId: user.id,
      mimeType: uploaded.mimeType,
      sizeBytes: uploaded.sizeBytes,
      ipAnonymized,
    });

    return NextResponse.json(uploaded, {
      status: 201,
      headers: { "Cache-Control": "no-store" },
    });
  } catch (err) {
    return toErrorResponse(err);
  }
}
