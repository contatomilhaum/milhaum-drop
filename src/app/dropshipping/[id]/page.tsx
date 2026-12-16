import Link from "next/link";
import { AppShell } from "@/components/auth/AppShell";
import { ProductDetailClient } from "@/components/dropshipping/ProductDetailClient";
import { requireShellSession } from "@/lib/auth/load-shell-context";
import { AppError } from "@/lib/http/error-response";
import { createDropshippingModule } from "@/modules/dropshipping";

export const dynamic = "force-dynamic";

export default async function DropshippingProductDetailPage(props: {
  params: Promise<{ id: string }>;
}) {
  const { publicUser, reauthRequiredCount } = await requireShellSession();
  const { id } = await props.params;
  const { catalogService } = createDropshippingModule();

  let product = null;
  let errorMessage: string | null = null;

  try {
    product = await catalogService.getProductDetail(publicUser.id, id);
  } catch (err) {
    if (
      err instanceof AppError &&
      (err.status === 400 || err.status === 404)
    ) {
      errorMessage = err.message;
    } else {
      throw err;
    }
  }

  return (
    <AppShell user={publicUser} reauthRequiredCount={reauthRequiredCount}>
      {product ? (
        <ProductDetailClient initialProduct={product} />
      ) : (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
          <p className="text-xs font-semibold uppercase tracking-wider text-amber-600">
            Dropshipping
          </p>
          <h1 className="mt-2 text-xl font-bold text-slate-900">
            Produto não encontrado
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            {errorMessage ??
              "Este produto não está disponível ou foi desativado no Catálogo de Fabricantes."}
          </p>
          <Link
            href="/dropshipping"
            className="mt-5 inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800"
          >
            ← Voltar para Catálogo
          </Link>
        </div>
      )}
    </AppShell>
  );
}
