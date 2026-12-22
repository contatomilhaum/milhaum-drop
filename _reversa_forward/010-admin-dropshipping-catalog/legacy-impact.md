# Legacy Impact: Painel Administrador — Gestão de Produtos do Dropshipping

> Identificador: `010-admin-dropshipping-catalog`
> Data: `2026-12-22`
> Cenário: `legado`
> Política de edição do legado (`.reversa/reversa-config.json`): `allowLegacyEdits: true`, `allowedPaths` inclui `src/**` e `tests/**`.

## 1. Tabela de arquivos afetados

| Arquivo afetado | Componente | Tipo | Severidade | Justificativa |
|-----------------|------------|------|------------|---------------|
| `src/modules/admin/dropshipping.types.ts`, `dropshipping.service.ts`, `dropshipping-import.service.ts`, `supplier-pix.service.ts`, `prisma-admin-dropshipping.repository.ts`, `index.ts` | `_reversa_sdd/architecture.md#1-stack-tecnológica-e-topologia` | `componente-novo` | HIGH | Estende o módulo `admin` com gestão do catálogo global de Dropshipping, importação em massa `.xlsx`/`.csv` e cadastro de fornecedores/chaves PIX. |
| `src/app/api/admin/dropshipping/**` (10 Route Handlers) | `_reversa_sdd/inventory.md#4-pontos-de-entrada-e-configurações` | `delta-de-contrato-externo` | HIGH | Endpoints protegidos por `requireAdminApiSession` para CRUD de produtos, toggle `active`, upload em `"dropshipping"`, importação e fornecedores PIX. |
| `src/app/admin/dropshipping/page.tsx`, `src/components/admin/dropshipping/*` | `_reversa_sdd/inventory.md#4-pontos-de-entrada-e-configurações` | `componente-novo` | MEDIUM | Tela administrativa com 3 abas (**Catálogo**, **Importar planilha**, **Cadastrar fornecedor**). |
| `src/components/auth/AppShell.tsx`, `src/app/admin/page.tsx` | `_reversa_sdd/inventory.md#4-pontos-de-entrada-e-configurações` | `regra-alterada` | LOW | Adiciona sublink exclusivo **Produtos do Dropshipping** → `/admin/dropshipping` e ativa o card em `/admin`. |
| `tests/helpers/in-memory-admin-dropshipping-repository.ts`, `tests/unit/admin-{dropshipping-service,supplier-pix,dropshipping-import}.test.ts`, `tests/integration/admin-dropshipping-api.test.ts` | `_reversa_sdd/architecture.md#4-dívidas-técnicas-e-pontos-de-atenção` | `componente-novo` | LOW | Cobertura automatizada de regras de negócio, importação segura, PIX e autorização. |

## 2. Diff conceitual por componente

- **Módulo `admin`:** Expandido com `dropshippingService`, `dropshippingImportService` e `supplierPixService`, reaproveitando `normalizeBrandKey` (`sales/pix.ts`), `sanitizeSpreadsheetTextCell`/`escapeFormulaCellForExport` (`management/types.ts`) e `createObjectStorageProvider` (`lib/storage/object-storage.ts`).
- **Banco de dados:** Sem alteração estrutural nem migração SQL. Opera sobre `supplier_products`, `supplier_variant_inventory`, `supplier_brand_pix_keys` e `admin_audit_logs`.
- **Menu lateral e `/admin`:** Sublink **Produtos do Dropshipping** visível somente para `ADMIN`.

## 3. Preservadas

- `RN-DRP-01`: vendedor não cria pedido direto em `/dropshipping`.
- `RN-DRP-02`: galeria unificada de até `8` imagens sem `imageUrl` por variação.
- `RN-MGT-04`: importação segura de planilhas até `5 MB` com neutralização de Formula Injection.
- `RN-AUTH-01`..`05`, `009` RBAC (`W001`, `W002`, `W003`).

## 4. Modificadas

- `_reversa_sdd/domain.md#3-regras-de-negócio-principais`: `RN-DRP-02` e `RN-MGT-04` passam a ser aplicadas também no catálogo administrativo de Dropshipping, acrescidas de bloqueio estrito de exclusão física quando houver pedidos, anúncios ou favoritos (`RN-06`).
- `_reversa_sdd/addenda/007-sales-manual-variants-and-supplier-pix.md`: `supplier_brand_pix_keys` passa a ser gerenciada pela aba **Cadastrar fornecedor** em `/admin/dropshipping` (`RN-08`).
