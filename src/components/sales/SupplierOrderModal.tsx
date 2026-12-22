"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type {
  PublicSalesOrderItemDto,
  PublicSupplierOrderDto,
  SupplierPixPreviewDto,
} from "@/modules/sales/types";

interface SupplierOrderModalProps {
  orderId: string;
  item: PublicSalesOrderItemDto;
  onClose: () => void;
  onCreated: (supplierOrder: PublicSupplierOrderDto) => void;
}

function formatBrl(value: number): string {
  return value.toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

export function SupplierOrderModal({
  orderId,
  item,
  onClose,
  onCreated,
}: SupplierOrderModalProps) {
  const [pixPreview, setPixPreview] = useState<SupplierPixPreviewDto | null>(
    null
  );
  const [pixLoading, setPixLoading] = useState(true);
  const [pixCopied, setPixCopied] = useState(false);

  const [recipientName, setRecipientName] = useState("");
  const [zipCode, setZipCode] = useState("");
  const [street, setStreet] = useState("");
  const [number, setNumber] = useState("");
  const [complement, setComplement] = useState("");
  const [neighborhood, setNeighborhood] = useState("");
  const [city, setCity] = useState("");
  const [state, setState] = useState("");

  const [sendViaWhatsapp, setSendViaWhatsapp] = useState(false);
  const [paymentReceiptUrls, setPaymentReceiptUrls] = useState<string[]>([]);
  const [shippingLabelUrl, setShippingLabelUrl] = useState<string | null>(null);
  const [uploadingField, setUploadingField] = useState<
    "receipt" | "label" | null
  >(null);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorInfo, setErrorInfo] = useState<{
    code?: string;
    message: string;
  } | null>(null);

  useEffect(() => {
    let active = true;
    async function loadPix() {
      try {
        const res = await fetch(
          `/api/sales/orders/${orderId}/items/${item.id}/supplier-pix`
        );
        if (res.ok) {
          const data = (await res.json()) as { pix: SupplierPixPreviewDto };
          if (active) setPixPreview(data.pix);
        }
      } finally {
        if (active) setPixLoading(false);
      }
    }
    void loadPix();
    return () => {
      active = false;
    };
  }, [orderId, item.id]);

  async function uploadDocument(
    file: File,
    target: "receipt" | "label"
  ): Promise<void> {
    setErrorInfo(null);
    setUploadingField(target);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/sales/supplier-orders/upload", {
        method: "POST",
        body: formData,
      });
      const body = await res.json();
      if (!res.ok) {
        setErrorInfo({
          code: body?.error?.code,
          message:
            body?.error?.message ?? "Não foi possível enviar o documento.",
        });
        return;
      }

      if (target === "receipt") {
        setPaymentReceiptUrls((prev) => [...prev.slice(0, 4), body.url as string]);
      } else {
        setShippingLabelUrl(body.url as string);
      }
    } catch {
      setErrorInfo({ message: "Erro de rede ao enviar o documento." });
    } finally {
      setUploadingField(null);
    }
  }

  async function handleCopyPix() {
    if (!pixPreview) return;
    try {
      await navigator.clipboard.writeText(pixPreview.pixPayload);
      setPixCopied(true);
      setTimeout(() => setPixCopied(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (isSubmitting || uploadingField) return;
    setErrorInfo(null);

    if (!sendViaWhatsapp && paymentReceiptUrls.length === 0) {
      setErrorInfo({
        message:
          "Envie pelo menos um comprovante de pagamento ou marque 'Desejo enviar documentos pelo WhatsApp'.",
      });
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch(
        `/api/sales/orders/${orderId}/items/${item.id}/supplier-order`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            sendViaWhatsapp,
            paymentReceiptUrls,
            shippingLabelUrl,
            recipientSummary: {
              recipientName,
              zipCode,
              street,
              number,
              complement: complement.trim() || null,
              neighborhood,
              city,
              state,
            },
          }),
        }
      );
      const body = await res.json();
      if (!res.ok) {
        setErrorInfo({
          code: body?.error?.code,
          message:
            body?.error?.message ??
            "Não foi possível registrar o pedido ao fabricante.",
        });
        return;
      }
      onCreated(body.supplierOrder as PublicSupplierOrderDto);
    } catch {
      setErrorInfo({
        message: "Erro de rede ao registrar pedido ao fabricante.",
      });
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="supplier-order-title"
    >
      <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2
              id="supplier-order-title"
              className="text-lg font-semibold text-slate-900"
            >
              Criar pedido ao fabricante (Dropshipping)
            </h2>
            <p className="mt-1 text-xs text-slate-600">
              {item.title} · Qtd: <strong>{item.quantity}</strong> · SKU:{" "}
              <strong>{item.externalSku ?? "—"}</strong>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            ✕
          </button>
        </div>

        {/* Bloco PIX por Marca do Produto */}
        <section className="mt-4 rounded-2xl border border-emerald-200 bg-emerald-50/50 p-4">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
            <div className="flex shrink-0 flex-col items-center">
              {pixLoading ? (
                <div className="flex h-36 w-36 items-center justify-center rounded-xl border border-emerald-200 bg-white text-xs text-slate-500">
                  Gerando QR Code...
                </div>
              ) : pixPreview ? (
                <img
                  src={pixPreview.qrCodeDataUrl}
                  alt="QR Code PIX do fabricante"
                  className="h-36 w-36 rounded-xl border border-emerald-200 bg-white p-1.5"
                />
              ) : (
                <div className="flex h-36 w-36 items-center justify-center rounded-xl border border-red-200 bg-white p-2 text-center text-xs text-red-600">
                  PIX indisponível
                </div>
              )}
            </div>

            <div className="min-w-0 flex-1 space-y-1.5 text-xs">
              <p className="font-semibold text-emerald-950">
                PIX para pagamento direto ao fabricante (sem taxa na plataforma)
              </p>
              {pixPreview ? (
                <>
                  <p className="text-emerald-900">
                    Marca: <strong>{pixPreview.brand ?? "Padrão"}</strong> ·
                    Chave PIX: <strong className="font-mono">{pixPreview.pixKey}</strong>
                  </p>
                  <p className="text-sm font-bold text-emerald-900">
                    Valor: {formatBrl(pixPreview.pixAmount)}
                  </p>
                  <div className="pt-1">
                    <button
                      type="button"
                      onClick={() => void handleCopyPix()}
                      className="rounded-lg border border-emerald-300 bg-white px-3 py-1.5 text-xs font-semibold text-emerald-900 hover:bg-emerald-100"
                    >
                      {pixCopied
                        ? "Código PIX copiado!"
                        : "Copiar PIX Copia e Cola"}
                    </button>
                  </div>
                </>
              ) : null}
            </div>
          </div>
        </section>

        <form onSubmit={(e) => void handleSubmit(e)} className="mt-4 space-y-4">
          {/* Endereço do destinatário */}
          <div className="space-y-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Dados de entrega do destinatário
            </p>
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Nome do destinatário
              </label>
              <input
                type="text"
                required
                value={recipientName}
                onChange={(e) => setRecipientName(e.target.value)}
                placeholder="Nome completo do comprador"
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-900"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  CEP
                </label>
                <input
                  type="text"
                  required
                  value={zipCode}
                  onChange={(e) => setZipCode(e.target.value)}
                  placeholder="01001000"
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-900"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  UF
                </label>
                <input
                  type="text"
                  required
                  maxLength={2}
                  value={state}
                  onChange={(e) => setState(e.target.value.toUpperCase())}
                  placeholder="SP"
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm uppercase text-slate-900 outline-none focus:border-slate-900"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700">
                  Logradouro
                </label>
                <input
                  type="text"
                  required
                  value={street}
                  onChange={(e) => setStreet(e.target.value)}
                  placeholder="Rua / Avenida"
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-900"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Número
                </label>
                <input
                  type="text"
                  required
                  value={number}
                  onChange={(e) => setNumber(e.target.value)}
                  placeholder="100"
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-900"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Complemento
                </label>
                <input
                  type="text"
                  value={complement}
                  onChange={(e) => setComplement(e.target.value)}
                  placeholder="Opcional"
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-900"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Bairro
                </label>
                <input
                  type="text"
                  required
                  value={neighborhood}
                  onChange={(e) => setNeighborhood(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-900"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Cidade
                </label>
                <input
                  type="text"
                  required
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-900"
                />
              </div>
            </div>
          </div>

          {/* Documentos: Comprovante de pagamento + Etiqueta de despacho + WhatsApp */}
          <div className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-700">
                Etiqueta de despacho e Comprovante de pagamento (PDF, PNG, JPG
                ou WebP)
              </p>
            </div>

            <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-medium text-slate-800">
              <input
                type="checkbox"
                checked={sendViaWhatsapp}
                onChange={(e) => setSendViaWhatsapp(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-slate-900"
              />
              <span>
                Desejo enviar documentos pelo WhatsApp (permite finalizar sem
                anexar documentos agora)
              </span>
            </label>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-slate-200 bg-white p-3 text-xs">
                <p className="font-semibold text-slate-900">
                  Comprovante(s) de pagamento PIX{" "}
                  {sendViaWhatsapp ? (
                    <span className="font-normal text-slate-500">
                      (opcional via WhatsApp)
                    </span>
                  ) : (
                    <span className="text-red-600">*</span>
                  )}
                </p>
                <input
                  type="file"
                  accept="application/pdf,image/png,image/jpeg,image/webp"
                  disabled={uploadingField !== null}
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) void uploadDocument(file, "receipt");
                    e.target.value = "";
                  }}
                  className="mt-2 block w-full text-[11px] text-slate-600 file:mr-2 file:rounded-lg file:border-0 file:bg-slate-900 file:px-2.5 file:py-1 file:text-xs file:font-semibold file:text-white"
                />
                {uploadingField === "receipt" ? (
                  <p className="mt-1.5 text-[11px] text-slate-500">
                    Enviando comprovante...
                  </p>
                ) : null}
                {paymentReceiptUrls.length > 0 ? (
                  <ul className="mt-2 space-y-1">
                    {paymentReceiptUrls.map((url, idx) => (
                      <li
                        key={url}
                        className="flex items-center justify-between gap-2 rounded bg-emerald-50 px-2 py-1 text-[11px] text-emerald-800"
                      >
                        <a
                          href={url}
                          target="_blank"
                          rel="noreferrer"
                          className="truncate underline"
                        >
                          Comprovante #{idx + 1}
                        </a>
                        <button
                          type="button"
                          onClick={() =>
                            setPaymentReceiptUrls((prev) =>
                              prev.filter((_, i) => i !== idx)
                            )
                          }
                          className="font-semibold text-red-600"
                        >
                          Remover
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-3 text-xs">
                <p className="font-semibold text-slate-900">
                  Etiqueta de despacho{" "}
                  <span className="font-normal text-slate-500">
                    (opcional — pode enviar depois)
                  </span>
                </p>
                <input
                  type="file"
                  accept="application/pdf,image/png,image/jpeg,image/webp"
                  disabled={uploadingField !== null}
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) void uploadDocument(file, "label");
                    e.target.value = "";
                  }}
                  className="mt-2 block w-full text-[11px] text-slate-600 file:mr-2 file:rounded-lg file:border-0 file:bg-slate-700 file:px-2.5 file:py-1 file:text-xs file:font-semibold file:text-white"
                />
                {uploadingField === "label" ? (
                  <p className="mt-1.5 text-[11px] text-slate-500">
                    Enviando etiqueta...
                  </p>
                ) : null}
                {shippingLabelUrl ? (
                  <div className="mt-2 flex items-center justify-between gap-2 rounded bg-emerald-50 px-2 py-1 text-[11px] text-emerald-800">
                    <a
                      href={shippingLabelUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="truncate underline"
                    >
                      Etiqueta anexada
                    </a>
                    <button
                      type="button"
                      onClick={() => setShippingLabelUrl(null)}
                      className="font-semibold text-red-600"
                    >
                      Remover
                    </button>
                  </div>
                ) : null}
              </div>
            </div>
          </div>

          {errorInfo ? (
            <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">
              <p>{errorInfo.message}</p>
              {errorInfo.code === "PROFILE_INCOMPLETE_CPF" ? (
                <Link
                  href="/perfil"
                  className="mt-1.5 inline-block font-semibold underline"
                >
                  Completar meu perfil agora →
                </Link>
              ) : null}
            </div>
          ) : null}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={onClose}
              className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isSubmitting || uploadingField !== null}
              className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
            >
              {isSubmitting ? "Reservando estoque..." : "Confirmar pedido"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
