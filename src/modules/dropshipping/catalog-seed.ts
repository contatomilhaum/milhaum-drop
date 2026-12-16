import type { ObjectStorageProvider } from "@/lib/storage/object-storage";
import { validateProductImageBuffer } from "@/lib/storage/object-storage";
import {
  supplierProductUpsertSchema,
  type DropshippingRepository,
  type UpsertSupplierProductInput,
} from "./types";

/**
 * Catálogo inicial curado para demonstrar o módulo Dropshipping em base própria.
 * Todas as fotos (inclusive de variações) ficam consolidadas na galeria do produto (2b).
 */
export const INITIAL_DROPSHIPPING_CATALOG: UpsertSupplierProductInput[] = [
  {
    supplierName: "Fabricante TermoSul",
    supplierSku: "TSL-GAR-500",
    title: "Garrafa Térmica Inox Parede Dupla 500ml",
    description:
      "Garrafa térmica em aço inox 304 com tampa hermética e isolamento a vácuo por até 12h quente / 24h frio.",
    mainImageUrl: "/uploads/dropshipping/samples/tsl-gar-1.png",
    imageUrls: [
      "/uploads/dropshipping/samples/tsl-gar-1.png",
      "/uploads/dropshipping/samples/tsl-gar-2.png",
      "/uploads/dropshipping/samples/tsl-gar-3.png",
    ],
    baseCostPrice: 32.9,
    brand: "TermoSul",
    ncm: "96170010",
    weightKg: 0.34,
    heightCm: 25,
    widthCm: 8,
    lengthCm: 8,
    hasVariants: true,
    variationAttributes: [
      { name: "Cor", values: ["Preto Fosco", "Branco Neve", "Azul Marinho"] },
    ],
    stockQuantity: 42,
    trackQuantity: true,
    active: true,
    variants: [
      {
        variantName: "Preto Fosco",
        variantSku: "TSL-GAR-500-PRT",
        attributes: { Cor: "Preto Fosco" },
        costPrice: 32.9,
        trackQuantity: true,
        quantity: 28,
        availabilityStatus: "IN_STOCK",
      },
      {
        variantName: "Branco Neve",
        variantSku: "TSL-GAR-500-BRC",
        attributes: { Cor: "Branco Neve" },
        costPrice: 32.9,
        trackQuantity: true,
        quantity: 14,
        availabilityStatus: "IN_STOCK",
      },
      {
        variantName: "Azul Marinho",
        variantSku: "TSL-GAR-500-AZL",
        attributes: { Cor: "Azul Marinho" },
        costPrice: 33.9,
        trackQuantity: true,
        quantity: 0,
        availabilityStatus: "OUT_OF_STOCK",
      },
    ],
  },
  {
    supplierName: "NorteAudio Industrial",
    supplierSku: "NRT-FONE-IPX5",
    title: "Fone Bluetooth Esportivo TWS IPX5",
    description:
      "Fone sem fio com estojo carregador USB-C, autonomia de até 24h combinadas e resistência a suor.",
    mainImageUrl: "/uploads/dropshipping/samples/nrt-fone-1.png",
    imageUrls: [
      "/uploads/dropshipping/samples/nrt-fone-1.png",
      "/uploads/dropshipping/samples/nrt-fone-2.png",
    ],
    baseCostPrice: 44.5,
    brand: "NorteAudio",
    ncm: "85183000",
    weightKg: 0.14,
    heightCm: 5,
    widthCm: 10,
    lengthCm: 11,
    hasVariants: true,
    variationAttributes: [{ name: "Cor", values: ["Preto", "Grafite"] }],
    stockQuantity: 35,
    trackQuantity: true,
    active: true,
    variants: [
      {
        variantName: "Preto",
        variantSku: "NRT-FONE-IPX5-PRT",
        attributes: { Cor: "Preto" },
        costPrice: 44.5,
        trackQuantity: true,
        quantity: 20,
        availabilityStatus: "IN_STOCK",
      },
      {
        variantName: "Grafite",
        variantSku: "NRT-FONE-IPX5-GRF",
        attributes: { Cor: "Grafite" },
        costPrice: 45.5,
        trackQuantity: true,
        quantity: 15,
        availabilityStatus: "IN_STOCK",
      },
    ],
  },
  {
    supplierName: "CasaFlex Utilidades",
    supplierSku: "CSF-KIT-ORG-3",
    title: "Kit Organizador de Cozinha Hermético 3 Potes",
    description:
      "Conjunto com 3 potes acrílicos empilháveis livres de BPA com vedação em silicone.",
    mainImageUrl: "/uploads/dropshipping/samples/csf-org-1.png",
    imageUrls: [
      "/uploads/dropshipping/samples/csf-org-1.png",
      "/uploads/dropshipping/samples/csf-org-2.png",
    ],
    baseCostPrice: 28.0,
    brand: "CasaFlex",
    ncm: "39241000",
    weightKg: 0.62,
    heightCm: 18,
    widthCm: 22,
    lengthCm: 28,
    hasVariants: false,
    variationAttributes: [],
    stockQuantity: 60,
    trackQuantity: true,
    active: true,
    variants: [],
  },
  {
    supplierName: "LuminiTech",
    supplierSku: "LMT-LED-RING",
    title: "Luminária LED de Mesa Articulada USB",
    description:
      "Luminária com 3 temperaturas de cor, controle touch e braço flexível para home office e estudos.",
    mainImageUrl: "/uploads/dropshipping/samples/lmt-led-1.png",
    imageUrls: [
      "/uploads/dropshipping/samples/lmt-led-1.png",
      "/uploads/dropshipping/samples/lmt-led-2.png",
    ],
    baseCostPrice: 24.9,
    brand: "LuminiTech",
    ncm: "94052100",
    weightKg: 0.41,
    heightCm: 12,
    widthCm: 16,
    lengthCm: 32,
    hasVariants: true,
    variationAttributes: [{ name: "Acabamento", values: ["Branco", "Preto"] }],
    stockQuantity: 19,
    trackQuantity: false,
    active: true,
    variants: [
      {
        variantName: "Branco",
        variantSku: "LMT-LED-RING-BRC",
        attributes: { Acabamento: "Branco" },
        costPrice: 24.9,
        trackQuantity: false,
        quantity: 1,
        availabilityStatus: "IN_STOCK",
      },
      {
        variantName: "Preto",
        variantSku: "LMT-LED-RING-PRT",
        attributes: { Acabamento: "Preto" },
        costPrice: 24.9,
        trackQuantity: false,
        quantity: 0,
        availabilityStatus: "OUT_OF_STOCK",
      },
    ],
  },
  {
    supplierName: "Fábrica Sul Couros & Têxtil",
    supplierSku: "FSC-MOC-156",
    title: "Mochila Executiva Impermeável Notebook 15.6\"",
    description:
      "Mochila reforçada com saída USB externa, bolso antifurto traseiro e alças acolchoadas.",
    mainImageUrl: "/uploads/dropshipping/samples/fsc-moc-1.png",
    imageUrls: [
      "/uploads/dropshipping/samples/fsc-moc-1.png",
      "/uploads/dropshipping/samples/fsc-moc-2.png",
    ],
    baseCostPrice: 69.0,
    brand: "SulTech",
    ncm: "42029200",
    weightKg: 0.85,
    heightCm: 45,
    widthCm: 31,
    lengthCm: 16,
    hasVariants: true,
    variationAttributes: [{ name: "Cor", values: ["Preto", "Cinza Mescla"] }],
    stockQuantity: 22,
    trackQuantity: true,
    active: true,
    variants: [
      {
        variantName: "Preto",
        variantSku: "FSC-MOC-156-PRT",
        attributes: { Cor: "Preto" },
        costPrice: 69.0,
        trackQuantity: true,
        quantity: 15,
        availabilityStatus: "IN_STOCK",
      },
      {
        variantName: "Cinza Mescla",
        variantSku: "FSC-MOC-156-CNZ",
        attributes: { Cor: "Cinza Mescla" },
        costPrice: 71.0,
        trackQuantity: true,
        quantity: 7,
        availabilityStatus: "IN_STOCK",
      },
    ],
  },
];

let seedPromise: Promise<void> | null = null;

/**
 * Garante de forma idempotente que o catálogo inicial esteja populado quando vazio.
 */
export async function ensureDropshippingCatalogSeeded(
  repo: DropshippingRepository
): Promise<void> {
  const existingCount = await repo.countActiveCatalogProducts();
  if (existingCount > 0) return;

  if (!seedPromise) {
    seedPromise = repo
      .upsertCatalogProducts(INITIAL_DROPSHIPPING_CATALOG)
      .then(() => undefined)
      .finally(() => {
        seedPromise = null;
      });
  }

  await seedPromise;
}

export interface CatalogImageAssetInput {
  fileName: string;
  buffer: Buffer;
  claimedMimeType?: string | null;
}

/**
 * Utilitário reutilizável para carga em lote de catálogo externo (ex.: exportação WIX),
 * enviando imagens para o prefixo dedicado `dropshipping/` no ObjectStorageProvider.
 */
export async function ingestDropshippingCatalogItems(params: {
  repo: DropshippingRepository;
  objectStorage?: ObjectStorageProvider;
  scopeKey?: string;
  items: Array<
    UpsertSupplierProductInput & {
      imageBuffers?: CatalogImageAssetInput[];
    }
  >;
}): Promise<{ processedCount: number }> {
  const normalized: UpsertSupplierProductInput[] = [];
  const scope = params.scopeKey ?? "catalog";

  for (const raw of params.items) {
    let imageUrls = [...raw.imageUrls];
    let mainImageUrl = raw.mainImageUrl;

    if (params.objectStorage && raw.imageBuffers && raw.imageBuffers.length > 0) {
      const uploadedUrls: string[] = [];
      for (const asset of raw.imageBuffers) {
        const mimeType = validateProductImageBuffer(
          asset.buffer,
          asset.claimedMimeType ?? null
        );
        const uploaded = await params.objectStorage.uploadProductImage({
          userId: scope,
          fileName: asset.fileName,
          mimeType,
          buffer: asset.buffer,
          folder: "dropshipping",
        });
        uploadedUrls.push(uploaded.url);
      }
      imageUrls = [...uploadedUrls, ...imageUrls].slice(0, 8);
      mainImageUrl = mainImageUrl ?? imageUrls[0] ?? null;
    }

    const parsed = supplierProductUpsertSchema.parse({
      ...raw,
      mainImageUrl,
      imageUrls,
    });
    normalized.push(parsed);
  }

  const processedCount = await params.repo.upsertCatalogProducts(normalized);
  return { processedCount };
}
