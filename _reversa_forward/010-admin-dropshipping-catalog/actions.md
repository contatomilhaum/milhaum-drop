# Actions: Painel Administrador — Gestão de Produtos do Dropshipping

> Identificador: `010-admin-dropshipping-catalog`
> Data: `2026-12-22`
> Roadmap: `_reversa_forward/010-admin-dropshipping-catalog/roadmap.md`

## Resumo

| Métrica | Valor |
|---------|-------|
| Total de ações | 20 |
| Concluídas (`[X]`) | 20 |
| Paralelizáveis (`[//]`) | 15 |
| Maior cadeia de dependência | 5 (`T001 → T006 → T010 → T011 → T020`) |

## Fase 1, Preparação

| ID | Descrição | Dependências | Paralelismo | Arquivo alvo | Confidência | Status |
|----|-----------|--------------|-------------|--------------|-------------|--------|
| T001 | Criar contratos, DTOs, schemas Zod, interface `AdminDropshippingRepository` e `maskPixKey` | - | `[//]` | `src/modules/admin/dropshipping.types.ts` | 🟢 | `[X]` |
| T002 | Criar repositório em memória `InMemoryAdminDropshippingRepository` | T001 | `[//]` | `tests/helpers/in-memory-admin-dropshipping-repository.ts` | 🟢 | `[X]` |

## Fase 2, Testes

| ID | Descrição | Dependências | Paralelismo | Arquivo alvo | Confidência | Status |
|----|-----------|--------------|-------------|--------------|-------------|--------|
| T003 | Escrever testes unitários de `AdminDropshippingService` | T002, T006 | `[//]` | `tests/unit/admin-dropshipping-service.test.ts` | 🟢 | `[X]` |
| T004 | Escrever testes unitários de `AdminSupplierPixService` | T002, T007 | `[//]` | `tests/unit/admin-supplier-pix.test.ts` | 🟢 | `[X]` |
| T005 | Escrever testes unitários de `AdminDropshippingImportService` | T002, T008 | `[//]` | `tests/unit/admin-dropshipping-import.test.ts` | 🟢 | `[X]` |

## Fase 3, Núcleo

| ID | Descrição | Dependências | Paralelismo | Arquivo alvo | Confidência | Status |
|----|-----------|--------------|-------------|--------------|-------------|--------|
| T006 | Implementar `AdminDropshippingService` | T001 | `[//]` | `src/modules/admin/dropshipping.service.ts` | 🟢 | `[X]` |
| T007 | Implementar `AdminSupplierPixService` | T001 | `[//]` | `src/modules/admin/supplier-pix.service.ts` | 🟢 | `[X]` |
| T008 | Implementar `AdminDropshippingImportService` | T001 | `[//]` | `src/modules/admin/dropshipping-import.service.ts` | 🟢 | `[X]` |
| T009 | Implementar `PrismaAdminDropshippingRepository` | T001 | `[//]` | `src/modules/admin/prisma-admin-dropshipping.repository.ts` | 🟢 | `[X]` |
| T010 | Expandir factory `createAdminModule()` | T006, T007, T008, T009 | - | `src/modules/admin/index.ts` | 🟢 | `[X]` |

## Fase 4, Integração

| ID | Descrição | Dependências | Paralelismo | Arquivo alvo | Confidência | Status |
|----|-----------|--------------|-------------|--------------|-------------|--------|
| T011 | Criar Route Handlers `GET/POST /api/admin/dropshipping/products` | T010 | `[//]` | `src/app/api/admin/dropshipping/products/route.ts` | 🟢 | `[X]` |
| T012 | Criar Route Handlers `GET/PATCH/DELETE /api/admin/dropshipping/products/[id]` e `PATCH /active` | T010 | `[//]` | `src/app/api/admin/dropshipping/products/[id]/route.ts`, `src/app/api/admin/dropshipping/products/[id]/active/route.ts` | 🟢 | `[X]` |
| T013 | Criar Route Handler `POST /api/admin/dropshipping/uploads/image` | T010 | `[//]` | `src/app/api/admin/dropshipping/uploads/image/route.ts` | 🟢 | `[X]` |
| T014 | Criar Route Handlers de importação (`template`, `preview`, `confirm`) | T010 | `[//]` | `src/app/api/admin/dropshipping/import/template/route.ts`, `src/app/api/admin/dropshipping/import/preview/route.ts`, `src/app/api/admin/dropshipping/import/confirm/route.ts` | 🟢 | `[X]` |
| T015 | Criar Route Handlers de fornecedores PIX | T010 | `[//]` | `src/app/api/admin/dropshipping/suppliers/route.ts`, `src/app/api/admin/dropshipping/suppliers/[id]/route.ts` | 🟢 | `[X]` |
| T016 | Atualizar `AppShell.tsx` e `/admin/page.tsx` | - | `[//]` | `src/components/auth/AppShell.tsx`, `src/app/admin/page.tsx` | 🟢 | `[X]` |
| T017 | Criar `AdminDropshippingProductModal.tsx` | T001 | `[//]` | `src/components/admin/dropshipping/AdminDropshippingProductModal.tsx` | 🟢 | `[X]` |
| T018 | Criar `AdminDropshippingImportTab.tsx` e `AdminSuppliersTab.tsx` | T001 | `[//]` | `src/components/admin/dropshipping/AdminDropshippingImportTab.tsx`, `src/components/admin/dropshipping/AdminSuppliersTab.tsx` | 🟢 | `[X]` |
| T019 | Criar `/admin/dropshipping/page.tsx` e `AdminDropshippingClient.tsx` | T016, T017, T018 | - | `src/app/admin/dropshipping/page.tsx`, `src/components/admin/dropshipping/AdminDropshippingClient.tsx` | 🟢 | `[X]` |

## Fase 5, Polimento

| ID | Descrição | Dependências | Paralelismo | Arquivo alvo | Confidência | Status |
|----|-----------|--------------|-------------|--------------|-------------|--------|
| T020 | Criar testes de integração `/api/admin/dropshipping/**` | T011, T012, T014, T015 | `[//]` | `tests/integration/admin-dropshipping-api.test.ts` | 🟢 | `[X]` |

## Notas de execução

- Nenhuma migração SQL necessária; todas as 20 ações foram concluídas dentro de `allowedPaths`.

## Emendas

| ID | Descrição | Dependências | Paralelismo | Arquivo alvo | Confidência | Status |
|----|-----------|--------------|-------------|--------------|-------------|--------|
| E001 | Mover vínculo da chave PIX do campo **Marca** para **Fornecedor** no modal `AdminDropshippingProductModal.tsx` e priorizar `supplierName` em `SupplierOrderService.resolvePixData` (com fallback para `brand`) | T017 | - | `src/components/admin/dropshipping/AdminDropshippingProductModal.tsx`, `src/modules/sales/supplier-order.service.ts` | 🟢 | `[X]` |
| E002 | Substituir campo **Cidade do recebedor** por **Endereço logístico** (`logistic_address VARCHAR(300)`, migração `0013`) na aba **Cadastrar fornecedor**, preservando `merchant_city` como fallback `"BRASIL"` para compatibilidade com EMVCo PIX | T018 | - | `prisma/schema.prisma`, `prisma/migrations/0013_supplier_logistic_address/migration.sql`, `src/modules/admin/*`, `src/components/admin/dropshipping/AdminSuppliersTab.tsx` | 🟢 | `[X]` |

## Histórico de alterações

| Data | Alteração | Autor |
|------|-----------|-------|
| 2026-12-22 | Versão inicial gerada por `/reversa-to-do` | reversa |
| 2026-12-22 | Execução completa por `/reversa-coding` (`20/20`) | reversa |
| 2026-12-22 | Emenda `E001`: vínculo PIX movido de Marca para Fornecedor | reversa |
