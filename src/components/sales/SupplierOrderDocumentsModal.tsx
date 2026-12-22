"use client";

import { useEffect, useState } from "react";
import type {
  PublicSalesOrderItemDto,
  PublicSupplierOrderDto,
  SupplierPixPreviewDto,
} from "@/modules/sales/types";

interface SupplierOrderDocumentsModalProps {
  orderId: string;
  item: PublicSalesOrderItemDto;
  supplierOrder: PublicSupplierOrderDto;
  onClose: () => void;
  onUpdated: (supplierOrder: PublicSupplierOrderDto) => void;
}

function formatBrl(value: number): string {
  return value.toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

export function SupplierOrderDocumentsModal({
  orderId,
  item,
  supplierOrder,
  onClose,
  onUpdated,
}: SupplierOrderDocumentsModalProps) {
  const [pixPreview, setPixPreview] = useState<SupplierPixPreviewDto | null>(
    null
  );
  const [pixCopied, setPixCopied] = useState(false);

  const [shippingLabelUrl, setShippingLabelUrl] = useState<string | null>(
    supplierOrder.shippingLabelUrl
  );
  const [paymentReceiptUrls, setPaymentReceiptUrls] = useState<string[]>(
    supplierOrder.paymentReceiptUrls
  );
  const [sendViaWhatsapp, setSendViaWhatsapp] = useState<boolean>(
    supplierOrder.sendViaWhatsapp
  );
  const [uploadingField, setUploadingField] = useState<
    "receipt" | "label" | null
  >(null);
  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function loadPix() {
      const res = await fetch(
        `/api/sales/orders/${orderId}/items/${item.id}/supplier-pix`
      );
      if (res.ok) {
        const data = (await res.json()) as { pix: SupplierPixPreviewDto };
        if (active) setPixPreview(data.pix);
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
    setErrorMessage(null);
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
        setErrorMessage(
          body?.error?.message ?? "Não foi possível enviar o documento."
        );
        return;
      }

      if (target === "receipt") {
        setPaymentReceiptUrls((prev) => [...prev.slice(0, 4), body.url as string]);
      } else {
        setShippingLabelUrl(body.url as string);
      }
    } catch {
      setErrorMessage("Erro de rede ao enviar o documento.");
    } finally {
      setUploadingField(null);
    }
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (saving || uploadingField) return;
    setSaving(true);
    setErrorMessage(null);
    try {
      const res = await fetch(
        `/api/sales/supplier-orders/${supplierOrder.id}/documents`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            shippingLabelUrl,
            paymentReceiptUrls,
            sendViaWhatsapp,
          }),
        }
      );
      const body = await res.json();
      if (!res.ok) {
        setErrorMessage(
          body?.error?.message ?? "Não foi possível atualizar os documentos."
        );
        return;
      }
      onUpdated(body.supplierOrder as PublicSupplierOrderDto);
    } catch {
      setErrorMessage("Erro de rede ao atualizar os documentos.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="supplier-docs-title"
    >
      <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2
              id="supplier-docs-title"
              className="text-lg font-semibold text-slate-900"
            >
              Etiqueta, Comprovantes e PIX do Fabricante
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              {item.title} · SKU: {supplierOrder.variantSku} · Qtd:{" "}
              {supplierOrder.quantity}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            ✕
          </button>
        </div>

        {pixPreview ? (
          <div className="mt-4 flex flex-col gap-3 rounded-xl border border-emerald-200 bg-emerald-50/50 p-3.5 sm:flex-row sm:items-center">
            <img
              src={pixPreview.qrCodeDataUrl}
              alt="QR Code PIX"
              className="h-28 w-28 rounded-lg border border-emerald-200 bg-white p-1"
            />
            <div className="min-w-0 flex-1 space-y-1 text-xs">
              <p className="font-semibold text-emerald-950">
                Marca: {pixPreview.brand ?? "Padrão"} · Valor:{" "}
                {formatBrl(pixPreview.pixAmount)}
              </p>
              <p className="truncate font-mono text-emerald-900">
                Chave PIX: {pixPreview.pixKey}
              </p>
              <button
                type="button"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(pixPreview.pixPayload);
                    setPixCopied(true);
                    setTimeout(() => setPixCopied(false), 2000);
                  } catch {
                    // ignore
                  }
                }}
                className="mt-1 rounded-lg border border-emerald-300 bg-white px-2.5 py-1 text-xs font-semibold text-emerald-900 hover:bg-emerald-100"
              >
                {pixCopied ? "PIX copiado!" : "Copiar PIX Copia e Cola"}
              </button>
            </div>
          </div>
        ) : null}

        <form onSubmit={(e) => void handleSave(e)} className="mt-4 space-y-4">
          <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-medium text-slate-800">
            <input
              type="checkbox"
              checked={sendViaWhatsapp}
              onChange={(e) => setSendViaWhatsapp(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-slate-900"
            />
            <span>Desejo enviar documentos pelo WhatsApp</span>
          </label>

          <div className="space-y-3">
            <div className="rounded-xl border border-slate-200 p-3 text-xs">
              <p className="font-semibold text-slate-900">
                Etiqueta de despacho (PDF, PNG, JPG ou WebP)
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
                className="mt-2 block w-full text-[11px] text-slate-600 file:mr-2 file:rounded-lg file:border-0 file:bg-slate-900 file:px-2.5 file:py-1 file:text-xs file:font-semibold file:text-white"
              />
              {shippingLabelUrl ? (
                <div className="mt-2 flex items-center justify-between rounded bg-emerald-50 px-2.5 py-1.5 text-emerald-800">
                  <a
                    href={shippingLabelUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="truncate underline"
                  >
                    Visualizar etiqueta anexada
                  </a>
                  <button
                    type="button"
                    onClick={() => setShippingLabelUrl(null)}
                    className="font-semibold text-red-600"
                  >
                    Remover
                  </button>
                </div>
              ) : (
                <p className="mt-1.5 text-[11px] text-amber-700">
                  Etiqueta ainda não enviada.
                </p>
              )}
            </div>

            <div className="rounded-xl border border-slate-200 p-3 text-xs">
              <p className="font-semibold text-slate-900">
                Comprovante(s) de pagamento PIX (PDF, PNG, JPG ou WebP)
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
                className="mt-2 block w-full text-[11px] text-slate-600 file:mr-2 file:rounded-lg file:border-0 file:bg-slate-700 file:px-2.5 file:py-1 file:text-xs file:font-semibold file:text-white"
              />
              {paymentReceiptUrls.length > 0 ? (
                <ul className="mt-2 space-y-1">
                  {paymentReceiptUrls.map((url, idx) => (
                    <li
                      key={url}
                      className="flex items-center justify-between rounded bg-emerald-50 px-2.5 py-1.5 text-emerald-800"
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
              ) : (
                <p className="mt-1.5 text-[11px] text-slate-500">
                  {sendViaWhatsapp
                    ? "Marcado para envio via WhatsApp."
                    : "Nenhum comprovante anexado."}
                </p>
              )}
            </div>
          </div>

          {errorMessage ? (
            <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {errorMessage}
            </p>
          ) : null}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              disabled={saving}
              onClick={onClose}
              className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700"
            >
              Fechar
            </button>
            <button
              type="submit"
              disabled={saving || uploadingField !== null}
              className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
            >
              {saving ? "Salvando..." : "Salvar documentos"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
