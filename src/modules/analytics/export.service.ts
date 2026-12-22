import ExcelJS from "exceljs";
import { AppError } from "@/lib/http/error-response";
import { escapeFormulaCellForExport } from "@/modules/management/types";
import {
  ANALYTICS_EXPORT_TIMEOUT_MS,
  MAX_ANALYTICS_EXPORT_ROWS,
  type AnalyticsExportFormat,
  type ProductPerformanceRowDto,
} from "./types";

function formatOriginLabel(sourceType: "OWN" | "DROPSHIPPING" | null): string {
  if (sourceType === "OWN") return "Produto Interno";
  if (sourceType === "DROPSHIPPING") return "Dropshipping";
  return "Não vinculado";
}

function escapeCsvCell(raw: string | number | null | undefined): string {
  const str = raw === null || raw === undefined ? "" : String(raw);
  const safe = escapeFormulaCellForExport(str);
  if (safe.includes(";") || safe.includes('"') || safe.includes("\n") || safe.includes("\r")) {
    return `"${safe.replaceAll('"', '""')}"`;
  }
  return safe;
}

function formatDecimalPt(value: number): string {
  return value.toFixed(2).replace(".", ",");
}

export function buildProductPerformanceCsv(
  rows: ProductPerformanceRowDto[]
): string {
  const header = [
    "Produto",
    "SKU",
    "Origem",
    "Custo Unitário Médio (R$)",
    "Preço Médio (R$)",
    "Unidades Vendidas",
    "Total Faturado (R$)",
    "Represent. (%)",
    "Lucro (R$)",
    "Margem (%)",
  ].join(";");

  const lines = rows.map((row) =>
    [
      escapeCsvCell(row.title),
      escapeCsvCell(row.sku ?? ""),
      escapeCsvCell(formatOriginLabel(row.sourceType)),
      escapeCsvCell(formatDecimalPt(row.avgUnitCost)),
      escapeCsvCell(formatDecimalPt(row.avgUnitPrice)),
      escapeCsvCell(row.unitsSold),
      escapeCsvCell(formatDecimalPt(row.totalRevenue)),
      escapeCsvCell(formatDecimalPt(row.revenueSharePct)),
      escapeCsvCell(formatDecimalPt(row.grossProfit)),
      escapeCsvCell(formatDecimalPt(row.marginPct)),
    ].join(";")
  );

  // BOM UTF-8 ajuda o Excel a abrir acentos corretamente; sem dados pessoais de compradores.
  return `\uFEFF${[header, ...lines].join("\r\n")}`;
}

export async function buildProductPerformanceXlsx(
  rows: ProductPerformanceRowDto[]
): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "milhaum";
  workbook.created = new Date();

  const sheet = workbook.addWorksheet("Desempenho por Produto");
  sheet.columns = [
    { header: "Produto", key: "title", width: 40 },
    { header: "SKU", key: "sku", width: 18 },
    { header: "Origem", key: "origin", width: 18 },
    { header: "Custo Unitário Médio (R$)", key: "avgUnitCost", width: 24 },
    { header: "Preço Médio (R$)", key: "avgUnitPrice", width: 18 },
    { header: "Unidades Vendidas", key: "unitsSold", width: 18 },
    { header: "Total Faturado (R$)", key: "totalRevenue", width: 20 },
    { header: "Represent. (%)", key: "revenueSharePct", width: 15 },
    { header: "Lucro (R$)", key: "grossProfit", width: 16 },
    { header: "Margem (%)", key: "marginPct", width: 14 },
  ];

  const headerRow = sheet.getRow(1);
  headerRow.font = { bold: true };

  for (const row of rows) {
    sheet.addRow({
      title: escapeFormulaCellForExport(row.title),
      sku: escapeFormulaCellForExport(row.sku ?? ""),
      origin: formatOriginLabel(row.sourceType),
      avgUnitCost: row.avgUnitCost,
      avgUnitPrice: row.avgUnitPrice,
      unitsSold: row.unitsSold,
      totalRevenue: row.totalRevenue,
      revenueSharePct: row.revenueSharePct,
      grossProfit: row.grossProfit,
      marginPct: row.marginPct,
    });
  }

  for (const colKey of ["avgUnitCost", "avgUnitPrice", "totalRevenue", "grossProfit"]) {
    sheet.getColumn(colKey).numFmt = '#,##0.00';
  }
  for (const colKey of ["revenueSharePct", "marginPct"]) {
    sheet.getColumn(colKey).numFmt = '0.00"%"';
  }

  const arrayBuffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(arrayBuffer);
}

export async function exportProductPerformanceBuffer(params: {
  format: AnalyticsExportFormat;
  rows: ProductPerformanceRowDto[];
  timeoutMs?: number;
  __testDelayMs?: number;
}): Promise<{ buffer: Buffer; contentType: string; extension: AnalyticsExportFormat }> {
  if (params.rows.length > MAX_ANALYTICS_EXPORT_ROWS) {
    throw new AppError({
      status: 422,
      code: "EXPORT_LIMIT_EXCEEDED",
      message: `A exportação excede o limite de ${MAX_ANALYTICS_EXPORT_ROWS.toLocaleString("pt-BR")} linhas. Reduza o período ou aplique filtros mais específicos.`,
    });
  }

  const timeoutMs = params.timeoutMs ?? ANALYTICS_EXPORT_TIMEOUT_MS;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const work = async () => {
    if (params.__testDelayMs && params.__testDelayMs > 0) {
      await new Promise((resolve) => setTimeout(resolve, params.__testDelayMs));
    }
    if (params.format === "csv") {
      const csv = buildProductPerformanceCsv(params.rows);
      return {
        buffer: Buffer.from(csv, "utf8"),
        contentType: "text/csv; charset=utf-8",
        extension: "csv" as const,
      };
    }
    const buffer = await buildProductPerformanceXlsx(params.rows);
    return {
      buffer,
      contentType:
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      extension: "xlsx" as const,
    };
  };

  const timeoutPromise = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      reject(
        new AppError({
          status: 504,
          code: "EXPORT_TIMEOUT",
          message:
            "A geração da planilha excedeu 15 segundos. Reduza o período selecionado e tente novamente.",
        })
      );
    }, timeoutMs);
  });

  try {
    return await Promise.race([work(), timeoutPromise]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}
