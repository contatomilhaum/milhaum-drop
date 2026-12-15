import ExcelJS from "exceljs";
import { AppError } from "@/lib/http/error-response";
import { MAX_SPREADSHEET_BYTES } from "@/lib/storage/object-storage";
import { ManagementAuditService } from "./audit.service";
import {
  confirmImportSchema,
  escapeFormulaCellForExport,
  importRowSchema,
  sanitizeSpreadsheetTextCell,
  type ManagementRepository,
  type SpreadsheetImportConfirmResult,
  type SpreadsheetParsedRow,
  type SpreadsheetPreviewResult,
  type SpreadsheetRowError,
} from "./types";

const TEMPLATE_COLUMNS = [
  { key: "internalSku", header: "sku_interno", example: "CAM-001" },
  { key: "title", header: "titulo", example: "Camiseta Básica Algodão" },
  { key: "costPrice", header: "preco_custo", example: "25.00" },
  { key: "extraCost", header: "custo_extra", example: "2.50" },
  { key: "imageUrl", header: "imagem_url", example: "" },
  { key: "brand", header: "marca", example: "Marca Exemplo" },
  { key: "ncm", header: "ncm", example: "61091000" },
  { key: "weightKg", header: "peso_kg", example: "0.250" },
  { key: "heightCm", header: "altura_cm", example: "4.00" },
  { key: "widthCm", header: "largura_cm", example: "22.00" },
  { key: "lengthCm", header: "comprimento_cm", example: "30.00" },
] as const;

type CanonicalField = (typeof TEMPLATE_COLUMNS)[number]["key"];

const HEADER_ALIASES: Record<string, CanonicalField> = {
  sku: "internalSku",
  sku_interno: "internalSku",
  internalsku: "internalSku",
  codigo: "internalSku",
  titulo: "title",
  title: "title",
  nome: "title",
  preco_custo: "costPrice",
  preco_de_custo: "costPrice",
  cost_price: "costPrice",
  costprice: "costPrice",
  custo: "costPrice",
  custo_extra: "extraCost",
  extra_cost: "extraCost",
  extracost: "extraCost",
  imagem_url: "imageUrl",
  image_url: "imageUrl",
  imageurl: "imageUrl",
  imagem: "imageUrl",
  marca: "brand",
  brand: "brand",
  ncm: "ncm",
  peso_kg: "weightKg",
  peso: "weightKg",
  weight_kg: "weightKg",
  weightkg: "weightKg",
  altura_cm: "heightCm",
  altura: "heightCm",
  height_cm: "heightCm",
  heightcm: "heightCm",
  largura_cm: "widthCm",
  largura: "widthCm",
  width_cm: "widthCm",
  widthcm: "widthCm",
  comprimento_cm: "lengthCm",
  comprimento: "lengthCm",
  length_cm: "lengthCm",
  lengthcm: "lengthCm",
};

function normalizeHeader(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

function parseCsvLines(rawText: string): string[][] {
  const cleanText = rawText.replace(/^\uFEFF/, "");
  const lines = cleanText
    .split(/\r?\n/)
    .filter((line) => line.trim().length > 0);
  if (lines.length === 0) return [];

  const headerLine = lines[0];
  const semicolonCount = (headerLine.match(/;/g) ?? []).length;
  const commaCount = (headerLine.match(/,/g) ?? []).length;
  const delimiter = semicolonCount > commaCount ? ";" : ",";

  return lines.map((line) => {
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
        cells.push(current.trim());
        current = "";
      } else {
        current += ch;
      }
    }
    cells.push(current.trim());
    return cells;
  });
}

function extractExcelCellText(value: ExcelJS.CellValue): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }
  if (value instanceof Date) {
    return value.toISOString();
  }
  if (typeof value === "object") {
    if ("text" in value && typeof value.text === "string") {
      return value.text;
    }
    if ("result" in value && value.result !== undefined) {
      return String(value.result);
    }
    if ("richText" in value && Array.isArray(value.richText)) {
      return value.richText.map((part) => part.text).join("");
    }
  }
  return String(value);
}

async function parseXlsxRows(buffer: Buffer): Promise<string[][]> {
  const workbook = new ExcelJS.Workbook();
  const arrayBuffer = Uint8Array.from(buffer).buffer;
  await workbook.xlsx.load(arrayBuffer);
  const worksheet = workbook.worksheets[0];
  if (!worksheet) {
    return [];
  }

  const rows: string[][] = [];
  worksheet.eachRow({ includeEmpty: false }, (row) => {
    const maxCol = Math.max(row.cellCount, TEMPLATE_COLUMNS.length);
    const values: string[] = [];
    for (let c = 1; c <= maxCol; c += 1) {
      values.push(extractExcelCellText(row.getCell(c).value).trim());
    }
    if (values.some((v) => v.length > 0)) {
      rows.push(values);
    }
  });
  return rows;
}

function parseLocalizedNumber(raw: string): number | string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  // Converte formato "1.250,50" -> "1250.50" e "25,50" -> "25.50"
  if (/^-?\d{1,3}(\.\d{3})*,\d+$/.test(trimmed)) {
    return Number(trimmed.replace(/\./g, "").replace(",", "."));
  }
  if (/^-?\d+,\d+$/.test(trimmed)) {
    return Number(trimmed.replace(",", "."));
  }
  const num = Number(trimmed);
  return Number.isFinite(num) ? num : trimmed;
}

export class ProductImportService {
  constructor(
    private readonly repo: ManagementRepository,
    private readonly audit: ManagementAuditService
  ) {}

  async generateTemplate(format: "xlsx" | "csv"): Promise<{
    buffer: Buffer;
    contentType: string;
    fileName: string;
  }> {
    if (format === "csv") {
      const headers = TEMPLATE_COLUMNS.map((c) => c.header).join(",");
      const example = TEMPLATE_COLUMNS.map((c) =>
        escapeFormulaCellForExport(c.example)
      ).join(",");
      const content = `\uFEFF${headers}\n${example}\n`;
      return {
        buffer: Buffer.from(content, "utf8"),
        contentType: "text/csv; charset=utf-8",
        fileName: "modelo-produtos-milhaum.csv",
      };
    }

    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet("Produtos");
    sheet.addRow(TEMPLATE_COLUMNS.map((c) => c.header));
    sheet.addRow(
      TEMPLATE_COLUMNS.map((c) => escapeFormulaCellForExport(c.example))
    );
    const headerRow = sheet.getRow(1);
    headerRow.font = { bold: true };
    sheet.columns.forEach((col) => {
      col.width = 20;
    });

    const raw = await workbook.xlsx.writeBuffer();
    return {
      buffer: Buffer.from(raw),
      contentType:
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      fileName: "modelo-produtos-milhaum.xlsx",
    };
  }

  async previewImport(
    userId: string,
    fileName: string,
    buffer: Buffer
  ): Promise<SpreadsheetPreviewResult> {
    if (buffer.byteLength === 0) {
      throw new AppError({
        status: 400,
        code: "VALIDATION_ERROR",
        field: "file",
        message: "O arquivo enviado está vazio.",
      });
    }

    if (buffer.byteLength > MAX_SPREADSHEET_BYTES) {
      throw new AppError({
        status: 400,
        code: "VALIDATION_ERROR",
        field: "file",
        message: "A planilha deve ter no máximo 5 MB.",
      });
    }

    const lowerName = fileName.toLowerCase();
    let matrix: string[][];
    if (lowerName.endsWith(".csv")) {
      matrix = parseCsvLines(buffer.toString("utf8"));
    } else if (lowerName.endsWith(".xlsx")) {
      try {
        matrix = await parseXlsxRows(buffer);
      } catch {
        throw new AppError({
          status: 400,
          code: "VALIDATION_ERROR",
          field: "file",
          message:
            "Não foi possível ler o arquivo .xlsx. Baixe e utilize o modelo oficial.",
        });
      }
    } else {
      throw new AppError({
        status: 400,
        code: "VALIDATION_ERROR",
        field: "file",
        message: "Formato não suportado. Envie uma planilha .xlsx ou .csv.",
      });
    }

    if (matrix.length < 2) {
      throw new AppError({
        status: 400,
        code: "VALIDATION_ERROR",
        field: "file",
        message:
          "A planilha precisa conter a linha de cabeçalho e ao menos uma linha de produto.",
      });
    }

    const headerRow = matrix[0];
    const colIndexMap = new Map<CanonicalField, number>();
    headerRow.forEach((cell, idx) => {
      const normalized = normalizeHeader(cell);
      const canonical = HEADER_ALIASES[normalized];
      if (canonical && !colIndexMap.has(canonical)) {
        colIndexMap.set(canonical, idx);
      }
    });

    const missingRequired: string[] = [];
    if (!colIndexMap.has("internalSku")) missingRequired.push("sku_interno");
    if (!colIndexMap.has("title")) missingRequired.push("titulo");
    if (!colIndexMap.has("costPrice")) missingRequired.push("preco_custo");

    if (missingRequired.length > 0) {
      throw new AppError({
        status: 400,
        code: "VALIDATION_ERROR",
        field: "file",
        message: `Colunas obrigatórias ausentes na planilha: ${missingRequired.join(", ")}.`,
      });
    }

    const dataRows = matrix.slice(1);
    const seenSkusInFile = new Set<string>();
    const candidateRows: Array<Omit<SpreadsheetParsedRow, "existsForUser">> =
      [];
    const errors: SpreadsheetRowError[] = [];

    for (let i = 0; i < dataRows.length; i += 1) {
      const rowNumber = i + 2; // 1 = cabeçalho
      const row = dataRows[i];
      const getVal = (field: CanonicalField): string => {
        const idx = colIndexMap.get(field);
        return idx === undefined ? "" : (row[idx] ?? "").trim();
      };

      const rawSku = sanitizeSpreadsheetTextCell(getVal("internalSku"));
      const rawTitle = sanitizeSpreadsheetTextCell(getVal("title"));
      const rawCost = getVal("costPrice");
      const rawExtra = getVal("extraCost");

      const rowInput = {
        internalSku: rawSku,
        title: rawTitle,
        costPrice: rawCost === "" ? -1 : parseLocalizedNumber(rawCost),
        extraCost: rawExtra === "" ? 0 : parseLocalizedNumber(rawExtra),
        imageUrl: getVal("imageUrl") || null,
        brand: sanitizeSpreadsheetTextCell(getVal("brand")) || null,
        ncm: sanitizeSpreadsheetTextCell(getVal("ncm")) || null,
        weightKg: getVal("weightKg")
          ? parseLocalizedNumber(getVal("weightKg"))
          : null,
        heightCm: getVal("heightCm")
          ? parseLocalizedNumber(getVal("heightCm"))
          : null,
        widthCm: getVal("widthCm")
          ? parseLocalizedNumber(getVal("widthCm"))
          : null,
        lengthCm: getVal("lengthCm")
          ? parseLocalizedNumber(getVal("lengthCm"))
          : null,
      };

      const parsed = importRowSchema.safeParse(rowInput);
      const rowErrors: string[] = [];

      if (!parsed.success) {
        if (!rawSku) rowErrors.push("SKU Interno obrigatório.");
        if (!rawTitle) rowErrors.push("Título obrigatório.");
        if (rawCost === "") rowErrors.push("Preço de custo obrigatório.");
        for (const issue of parsed.error.issues) {
          if (!rowErrors.includes(issue.message)) {
            rowErrors.push(issue.message);
          }
        }
      } else {
        const skuKey = parsed.data.internalSku.toLowerCase();
        if (seenSkusInFile.has(skuKey)) {
          rowErrors.push(
            `SKU Interno "${parsed.data.internalSku}" repetido na mesma planilha.`
          );
        } else {
          seenSkusInFile.add(skuKey);
        }
      }

      if (rowErrors.length > 0 || !parsed.success) {
        errors.push({
          rowNumber,
          internalSku: rawSku || null,
          errors: rowErrors,
        });
      } else {
        candidateRows.push({
          rowNumber,
          internalSku: parsed.data.internalSku,
          title: parsed.data.title,
          costPrice: parsed.data.costPrice,
          extraCost: parsed.data.extraCost,
          imageUrl: parsed.data.imageUrl ?? null,
          brand: parsed.data.brand ?? null,
          ncm: parsed.data.ncm ?? null,
          weightKg: parsed.data.weightKg ?? null,
          heightCm: parsed.data.heightCm ?? null,
          widthCm: parsed.data.widthCm ?? null,
          lengthCm: parsed.data.lengthCm ?? null,
        });
      }
    }

    const existingRecords = await this.repo.findActiveProductsBySkus(
      userId,
      candidateRows.map((r) => r.internalSku)
    );
    const existingSet = new Set(
      existingRecords.map((r) => r.internalSku.toLowerCase())
    );

    const validRows: SpreadsheetParsedRow[] = candidateRows.map((r) => ({
      ...r,
      existsForUser: existingSet.has(r.internalSku.toLowerCase()),
    }));

    const existingSkusCount = validRows.filter((r) => r.existsForUser).length;
    const newSkusCount = validRows.length - existingSkusCount;

    return {
      totalRows: dataRows.length,
      validRowsCount: validRows.length,
      newSkusCount,
      existingSkusCount,
      invalidRowsCount: errors.length,
      validRows,
      errors,
    };
  }

  async confirmImport(
    userId: string,
    rawInput: unknown,
    ipAddress: string | null | undefined
  ): Promise<SpreadsheetImportConfirmResult> {
    const parsed = confirmImportSchema.parse(rawInput);

    const result = await this.repo.applyBulkProductImport({
      userId,
      rows: parsed.rows.map((r) => ({
        internalSku: r.internalSku,
        title: r.title,
        costPrice: r.costPrice,
        extraCost: r.extraCost,
        imageUrl: r.imageUrl ?? null,
        brand: r.brand ?? null,
        ncm: r.ncm ?? null,
        weightKg: r.weightKg ?? null,
        heightCm: r.heightCm ?? null,
        widthCm: r.widthCm ?? null,
        lengthCm: r.lengthCm ?? null,
      })),
      duplicatePolicy: parsed.duplicatePolicy,
    });

    await this.audit.log({
      userId,
      entityType: "IMPORT",
      entityId: null,
      eventType: "PRODUCTS_IMPORTED",
      ipAddress,
      metadata: {
        duplicatePolicy: parsed.duplicatePolicy,
        ...result,
      },
    });

    return result;
  }
}
