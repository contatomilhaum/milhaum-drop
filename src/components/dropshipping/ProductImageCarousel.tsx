"use client";

import { useState } from "react";

interface ProductImageCarouselProps {
  title: string;
  sku: string;
  images: string[];
}

function inferExtension(url: string, contentType: string | null): string {
  if (contentType) {
    if (contentType.includes("webp")) return "webp";
    if (contentType.includes("png")) return "png";
    if (contentType.includes("jpeg") || contentType.includes("jpg")) return "jpg";
  }
  const cleanUrl = url.split("?")[0]?.toLowerCase() ?? "";
  if (cleanUrl.endsWith(".webp")) return "webp";
  if (cleanUrl.endsWith(".png")) return "png";
  return "jpg";
}

async function downloadSingleOriginalImage(
  url: string,
  baseFileName: string
): Promise<"downloaded" | "opened"> {
  try {
    const res = await fetch(url, { mode: "cors" });
    if (!res.ok) {
      window.open(url, "_blank", "noopener,noreferrer");
      return "opened";
    }
    const blob = await res.blob();
    const ext = inferExtension(url, res.headers.get("content-type"));
    const objectUrl = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = objectUrl;
    link.download = `${baseFileName}.${ext}`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
    return "downloaded";
  } catch {
    window.open(url, "_blank", "noopener,noreferrer");
    return "opened";
  }
}

export function ProductImageCarousel({
  title,
  sku,
  images,
}: ProductImageCarouselProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isDownloading, setIsDownloading] = useState(false);
  const [downloadNote, setDownloadNote] = useState<string | null>(null);

  const safeSku = sku.replace(/[^a-zA-Z0-9_-]/g, "-") || "produto";

  if (images.length === 0) {
    return (
      <div className="flex aspect-square w-full flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center">
        <p className="text-sm font-semibold text-slate-600">
          Produto sem imagens cadastradas
        </p>
        <p className="mt-1 text-xs text-slate-400">
          Nenhuma foto disponível no catálogo para este item.
        </p>
      </div>
    );
  }

  const safeIndex = Math.min(activeIndex, images.length - 1);
  const currentUrl = images[safeIndex];

  async function handleDownloadCurrent() {
    if (isDownloading) return;
    setIsDownloading(true);
    setDownloadNote(null);
    try {
      const outcome = await downloadSingleOriginalImage(
        currentUrl,
        `${safeSku}-${safeIndex + 1}`
      );
      setDownloadNote(
        outcome === "downloaded"
          ? "Imagem original baixada com sucesso."
          : "Imagem aberta em tamanho original em nova aba."
      );
    } finally {
      setIsDownloading(false);
    }
  }

  async function handleDownloadAll() {
    if (isDownloading) return;
    setIsDownloading(true);
    setDownloadNote(null);
    try {
      for (let i = 0; i < images.length; i++) {
        await downloadSingleOriginalImage(images[i], `${safeSku}-${i + 1}`);
      }
      setDownloadNote(
        `${images.length} imagem(ns) do carrossel processada(s) em tamanho original.`
      );
    } finally {
      setIsDownloading(false);
    }
  }

  return (
    <div className="space-y-3">
      <div className="relative aspect-square w-full overflow-hidden rounded-2xl border border-slate-200 bg-slate-50">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={currentUrl}
          alt={`${title} — imagem ${safeIndex + 1} de ${images.length}`}
          referrerPolicy="no-referrer"
          className="h-full w-full object-contain"
        />

        {images.length > 1 && (
          <>
            <button
              type="button"
              onClick={() =>
                setActiveIndex((prev) =>
                  prev === 0 ? images.length - 1 : prev - 1
                )
              }
              aria-label="Imagem anterior"
              className="absolute left-3 top-1/2 -translate-y-1/2 rounded-full border border-slate-200 bg-white/90 px-3 py-1.5 text-sm font-bold text-slate-800 shadow hover:bg-white"
            >
              ←
            </button>
            <button
              type="button"
              onClick={() =>
                setActiveIndex((prev) =>
                  prev === images.length - 1 ? 0 : prev + 1
                )
              }
              aria-label="Próxima imagem"
              className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full border border-slate-200 bg-white/90 px-3 py-1.5 text-sm font-bold text-slate-800 shadow hover:bg-white"
            >
              →
            </button>
            <span className="absolute bottom-3 right-3 rounded-full bg-slate-900/75 px-2.5 py-1 text-xs font-semibold text-white">
              {safeIndex + 1} / {images.length}
            </span>
          </>
        )}
      </div>

      {images.length > 1 && (
        <div className="flex gap-2 overflow-x-auto pb-1">
          {images.map((url, idx) => (
            <button
              key={`${url}-${idx}`}
              type="button"
              onClick={() => setActiveIndex(idx)}
              aria-label={`Selecionar imagem ${idx + 1}`}
              className={`h-16 w-16 shrink-0 overflow-hidden rounded-xl border-2 transition ${
                idx === safeIndex
                  ? "border-amber-500 ring-2 ring-amber-200"
                  : "border-slate-200 opacity-80 hover:opacity-100"
              }`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={url}
                alt={`${title} miniatura ${idx + 1}`}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            </button>
          ))}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={isDownloading}
          onClick={() => void handleDownloadCurrent()}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isDownloading ? "Baixando..." : "Baixar imagem original"}
        </button>

        {images.length > 1 && (
          <button
            type="button"
            disabled={isDownloading}
            onClick={() => void handleDownloadAll()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isDownloading
              ? "Aguarde..."
              : `Baixar todas (${images.length})`}
          </button>
        )}
      </div>

      {downloadNote && (
        <p className="text-xs text-emerald-700" role="status">
          {downloadNote}
        </p>
      )}
    </div>
  );
}
