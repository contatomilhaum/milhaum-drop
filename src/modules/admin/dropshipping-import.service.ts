import ExcelJS from "exceljs";
import { AppError } from "@/lib/http/error-response";
import { assertSafeImageUrl } from "@/lib/storage/image-validation";
import { MAX_SPREADSHEET_BYTES } from "@/lib/storage/object-storage";
import {
  escapeFormulaCellForExport,
  sanitizeSpreadsheetTextCell,
} from "@/modules/management/types";
import {
  MAX_DROPSHIPPING_IMAGES,
  adminDropshippingImportConfirmSchema,
  type AdminDropshippingRepository,
  type DropshippingImportConfirmResult,
  type DropshippingImportParsedProduct,
  type DropshippingImportPreviewResult,
  type DropshippingImportPreviewRow,
  type DropshippingImportRowError,
} from "./dropshipping.types";

const TEMPLATE_HEADERS = [
  "sku_fornecedor",
  "sku_pai",
  "fornecedor",
  "marca",
  "titulo",
  "descricao",
  "variacao_atributos",
  "preco_custo",
  "controlar_estoque",
  "estoque",
  "disponibilidade",
  "ativo",
  "ncm",
  "peso_kg",
  "altura_cm",
  "largura_cm",
  "comprimento_cm",
  "imagens_urls",
] as const;

const EXAMPLE_ROWS: string[][] = [
  [
    "DRP-GAR-001",
    "",
    "Fábrica TermoSul",
    "TermoSul",
    "Garrafa Térmica 1L Inox",
    "Garrafa térmica parede dupla com tampa hermética.",
    "",
    "45.90",
    "SIM",
    "50",
    "IN_STOCK",
    "SIM",
    "96170010",
    "0.520",
    "28",
    "9",
    "9",
    "",
  ],
  [
    "DRP-GAR-001-PRT",
    "DRP-GAR-001",
    "Fábrica TermoSul",
    "TermoSul",
    "Preto Fosco",
    "",
    "Cor=Preto Fosco",
    "45.90",
    "SIM",
    "30",
    "IN_STOCK",
    "SIM",
    "",
    "",
    "",
    "",
    "",
    "",
  ],
];

function parseDecimalCell(raw: string): number | null {
  const cleaned = raw.trim().replace(/\s+/g, "");
  if (!cleaned) return null;
  const normalized =
    cleaned.includes(",") && cleaned.includes(".")
      ? cleaned.replace(/\./g, "").replace(",", ".")
      : cleaned.replace(",", ".");
  const num = Number(normalized);
  return Number.isFinite(num) ? num : NaN;
}

function parseBoolCell(raw: string, fallback: boolean): boolean {
  const v = raw.trim().toLowerCase();
  if (!v) return fallback;
  if (["sim", "s", "true", "1", "yes", "ativo"].includes(v)) return true;
  if (["nao", "não", "n", "false", "0", "no", "inativo"].includes(v)) {
    return false;
  }
  return fallback;
}

function parseAttributesCell(raw: string): Record<string, string> {
  const result: Record<string, string> = {};
  if (!raw.trim()) return result;
  for (const part of raw.split("|")) {
    const eq = part.indexOf("=");
    if (eq <= 0) continue;
    const key = sanitizeSpreadsheetTextCell(part.slice(0, eq));
    const val = sanitizeSpreadsheetTextCell(part.slice(eq + 1));
    if (key && val) result[key] = val;
  }
  return result;
}

function parseCsvLine(line: string, delimiter: string): string[] {
  const cells: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      cells.push(current);
      current = "";
    } else {
      current += ch;
    }
  }
  cells.push(current);
  return cells;
}

async function readMatrixFromBuffer(
  buffer: Buffer,
  fileName: string
): Promise<string[][]> {
  const lower = fileName.toLowerCase();
  if (lower.endsWith(".csv")) {
    const text = buffer.toString("utf8").replace(/^\uFEFF/, "");
    const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
    if (lines.length === 0) return [];
    const delimiter = lines[0].includes(";") ? ";" : ",";
    return lines.map((line) => parseCsvLine(line, delimiter));
  }

  if (lower.endsWith(".xlsx")) {
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(buffer as unknown as ArrayBuffer);
    const sheet = workbook.worksheets[0];
    if (!sheet) return [];
    const rows: string[][] = [];
    sheet.eachRow((row) => {
      const cells: string[] = [];
      for (let c = 1; c <= TEMPLATE_HEADERS.length; c += 1) {
        const val = row.getCell(c).value;
        if (val === null || val === undefined) {
          cells.push("");
        } else if (typeof val === "object" && "text" in val) {
          cells.push(String(val.text ?? ""));
        } else {
          cells.push(String(val));
        }
      }
      if (cells.some((c) => c.trim().length > 0)) {
        rows.push(cells);
      }
    });
    return rows;
  }

  throw new AppError({
    status: 400,
    code: "VALIDATION_ERROR",
    field: "file",
    message: "Formato inválido. Envie um arquivo .xlsx ou .csv.",
  });
}

export class AdminDropshippingImportService {
  constructor(private readonly repo: AdminDropshippingRepository) {}

  async generateTemplate(format: "xlsx" | "csv"): Promise<{
    buffer: Buffer;
    contentType: string;
    filename: string;
  }> {
    if (format === "csv") {
      const escapeCsv = (val: string) => {
        const safe = escapeFormulaCellForExport(val);
        if (/[;"\r\n]/.test(safe)) {
          return `"${safe.replace(/"/g, '""')}"`;
        }
        return safe;
      };
      const lines = [
        TEMPLATE_HEADERS.join(";"),
        ...EXAMPLE_ROWS.map((row) => row.map(escapeCsv).join(";")),
      ];
      return {
        buffer: Buffer.from(`\uFEFF${lines.join("\r\n")}`, "utf8"),
        contentType: "text/csv; charset=utf-8",
        filename: "modelo-dropshipping.csv",
      };
    }

    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet("Produtos Dropshipping");
    sheet.addRow([...TEMPLATE_HEADERS]);
    for (const row of EXAMPLE_ROWS) {
      sheet.addRow(row.map((cell) => escapeFormulaCellForExport(cell)));
    }
    sheet.getRow(1).font = { bold: true };
    const out = await workbook.xlsx.writeBuffer();
    return {
      buffer: Buffer.from(out),
      contentType:
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      filename: "modelo-dropshipping.xlsx",
    };
  }

  async previewImport(params: {
    buffer: Buffer;
    fileName: string;
  }): Promise<DropshippingImportPreviewResult> {
    if (params.buffer.byteLength === 0) {
      throw new AppError({
        status: 400,
        code: "VALIDATION_ERROR",
        field: "file",
        message: "O arquivo enviado está vazio.",
      });
    }
    if (params.buffer.byteLength > MAX_SPREADSHEET_BYTES) {
      throw new AppError({
        status: 400,
        code: "VALIDATION_ERROR",
        field: "file",
        message: "A planilha deve ter no máximo 5 MB.",
      });
    }

    const matrix = await readMatrixFromBuffer(params.buffer, params.fileName);
    if (matrix.length < 2) {
      throw new AppError({
        status: 400,
        code: "VALIDATION_ERROR",
        field: "file",
        message: "A planilha deve conter cabeçalho e pelo menos 1 linha de dados.",
      });
    }

    const headerIndex = new Map<string, number>();
    matrix[0].forEach((h, i) => {
      headerIndex.set(h.trim().toLowerCase(), i);
    });

    const get = (row: string[], col: string) => {
      const idx = headerIndex.get(col);
      if (idx === undefined) return "";
      return sanitizeSpreadsheetTextCell(row[idx] ?? "");
    };

    const productSkus: string[] = [];
    const variantSkus: string[] = [];
    for (let i = 1; i < matrix.length; i += 1) {
      const row = matrix[i];
      const sku = get(row, "sku_fornecedor");
      const parentSku = get(row, "sku_pai");
      if (!sku) continue;
      if (parentSku) {
        variantSkus.push(sku);
      } else {
        productSkus.push(sku);
      }
    }

    const existing = await this.repo.findExistingSkus({
      productSkus,
      variantSkus,
    });

    const rows: DropshippingImportPreviewRow[] = [];
    const errors: DropshippingImportRowError[] = [];
    const productMap = new Map<string, DropshippingImportParsedProduct>();

    const recordError = (
      rowNumber: number,
      sku: string,
      parentSku: string | null,
      kind: "PRODUCT" | "VARIANT",
      title: string,
      message: string
    ) => {
      errors.push({ rowNumber, sku: sku || null, message });
      rows.push({
        rowNumber,
        kind,
        action: "ERROR",
        sku: sku || "-",
        parentSku,
        title: title || "-",
        error: message,
      });
    };

    // Primeira passada: produtos pai
    for (let i = 1; i < matrix.length; i += 1) {
      const r = matrix[i];
      const rowNumber = i + 1;
      const parentSku = get(r, "sku_pai");
      if (parentSku) continue;

      const sku = get(r, "sku_fornecedor");
      const supplierName = get(r, "fornecedor");
      const title = get(r, "titulo");
      const costRaw = parseDecimalCell(get(r, "preco_custo"));
      const stockRaw = parseDecimalCell(get(r, "estoque"));

      if (!sku || sku.length > 80) {
        recordError(rowNumber, sku, null, "PRODUCT", title, "SKU do fornecedor obrigatório (até 80 caracteres).");
        continue;
      }
      if (!supplierName || supplierName.length > 150) {
        recordError(rowNumber, sku, null, "PRODUCT", title, "Nome do fornecedor obrigatório.");
        continue;
      }
      if (!title || title.length > 255) {
        recordError(rowNumber, sku, null, "PRODUCT", title, "Título obrigatório.");
        continue;
      }
      if (costRaw === null || Number.isNaN(costRaw) || costRaw < 0) {
        recordError(rowNumber, sku, null, "PRODUCT", title, "Preço de custo inválido ou negativo.");
        continue;
      }
      if (stockRaw !== null && (Number.isNaN(stockRaw) || stockRaw < 0 || !Number.isInteger(stockRaw))) {
        recordError(rowNumber, sku, null, "PRODUCT", title, "Estoque deve ser inteiro maior ou igual a zero.");
        continue;
      }

      const rawImages = get(r, "imagens_urls")
        .split("|")
        .map((u) => u.trim())
        .filter(Boolean);
      if (rawImages.length > MAX_DROPSHIPPING_IMAGES) {
        recordError(rowNumber, sku, null, "PRODUCT", title, `Máximo de ${MAX_DROPSHIPPING_IMAGES} imagens por produto.`);
        continue;
      }
      let badImage: string | null = null;
      const imageUrls: string[] = [];
      for (const u of rawImages) {
        try {
          imageUrls.push(assertSafeImageUrl(u));
        } catch {
          badImage = u;
          break;
        }
      }
      if (badImage) {
        recordError(rowNumber, sku, null, "PRODUCT", title, `URL de imagem inválida: ${badImage}`);
        continue;
      }

      const weightKg = parseDecimalCell(get(r, "peso_kg"));
      const heightCm = parseDecimalCell(get(r, "altura_cm"));
      const widthCm = parseDecimalCell(get(r, "largura_cm"));
      const lengthCm = parseDecimalCell(get(r, "comprimento_cm"));

      const parsed: DropshippingImportParsedProduct = {
        supplierSku: sku,
        supplierName,
        brand: get(r, "marca") || null,
        title,
        description: get(r, "descricao") || null,
        baseCostPrice: costRaw,
        trackQuantity: parseBoolCell(get(r, "controlar_estoque"), true),
        stockQuantity: stockRaw ?? 0,
        active: parseBoolCell(get(r, "ativo"), true),
        ncm: get(r, "ncm") || null,
        weightKg: weightKg && Number.isFinite(weightKg) && weightKg > 0 ? weightKg : null,
        heightCm: heightCm && Number.isFinite(heightCm) && heightCm > 0 ? heightCm : null,
        widthCm: widthCm && Number.isFinite(widthCm) && widthCm > 0 ? widthCm : null,
        lengthCm: lengthCm && Number.isFinite(lengthCm) && lengthCm > 0 ? lengthCm : null,
        imageUrls,
        variants: [],
      };
      productMap.set(sku.toLowerCase(), parsed);

      rows.push({
        rowNumber,
        kind: "PRODUCT",
        action: existing.productSkuSet.has(sku.toLowerCase()) ? "UPDATE" : "CREATE",
        sku,
        parentSku: null,
        title,
        error: null,
      });
    }

    // Segunda passada: variações
    for (let i = 1; i < matrix.length; i += 1) {
      const r = matrix[i];
      const rowNumber = i + 1;
      const parentSku = get(r, "sku_pai");
      if (!parentSku) continue;

      const sku = get(r, "sku_fornecedor");
      const title = get(r, "titulo");
      const costRaw = parseDecimalCell(get(r, "preco_custo"));
      const stockRaw = parseDecimalCell(get(r, "estoque"));
      const parent = productMap.get(parentSku.toLowerCase());

      if (!parent) {
        recordError(rowNumber, sku, parentSku, "VARIANT", title, `SKU pai "${parentSku}" não encontrado na planilha.`);
        continue;
      }
      if (!sku || sku.length > 80) {
        recordError(rowNumber, sku, parentSku, "VARIANT", title, "SKU da variação obrigatório.");
        continue;
      }
      if (!title || title.length > 150) {
        recordError(rowNumber, sku, parentSku, "VARIANT", title, "Título da variação obrigatório.");
        continue;
      }
      if (costRaw === null || Number.isNaN(costRaw) || costRaw < 0) {
        recordError(rowNumber, sku, parentSku, "VARIANT", title, "Preço de custo da variação inválido.");
        continue;
      }
      if (stockRaw !== null && (Number.isNaN(stockRaw) || stockRaw < 0 || !Number.isInteger(stockRaw))) {
        recordError(rowNumber, sku, parentSku, "VARIANT", title, "Estoque da variação deve ser inteiro >= 0.");
        continue;
      }

      const rawStatus = get(r, "disponibilidade").toUpperCase();
      const availabilityStatus =
        rawStatus === "OUT_OF_STOCK" ? "OUT_OF_STOCK" : "IN_STOCK";

      parent.variants.push({
        variantSku: sku,
        variantName: title,
        attributes: parseAttributesCell(get(r, "variacao_atributos")),
        costPrice: costRaw,
        trackQuantity: parseBoolCell(get(r, "controlar_estoque"), true),
        quantity: stockRaw ?? 0,
        availabilityStatus,
      });

      rows.push({
        rowNumber,
        kind: "VARIANT",
        action: existing.variantSkuSet.has(sku.toLowerCase()) ? "UPDATE" : "CREATE",
        sku,
        parentSku,
        title,
        error: null,
      });
    }

    const createCount = rows.filter((x) => x.action === "CREATE").length;
    const updateCount = rows.filter((x) => x.action === "UPDATE").length;
    const errorCount = rows.filter((x) => x.action === "ERROR").length;

    return {
      rows: rows.sort((a, b) => a.rowNumber - b.rowNumber),
      parsedProducts: Array.from(productMap.values()),
      errors,
      summary: { createCount, updateCount, errorCount },
    };
  }

  async confirmImport(params: {
    actorUserId: string;
    rawInput: unknown;
    ipAnonymized: string | null;
  }): Promise<DropshippingImportConfirmResult> {
    const parsed = adminDropshippingImportConfirmSchema.parse(params.rawInput);
    return this.repo.upsertImportedProductsAndAudit({
      actorUserId: params.actorUserId,
      products: parsed.parsedProducts,
      ipAnonymized: params.ipAnonymized,
    });
  }
}
