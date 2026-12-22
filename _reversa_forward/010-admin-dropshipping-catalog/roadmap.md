# Roadmap: Painel Administrador — Gestão de Produtos do Dropshipping

> Identificador: `010-admin-dropshipping-catalog`
> Data: `2026-12-22`
> Requirements: `_reversa_forward/010-admin-dropshipping-catalog/requirements.md`
> Confidência: 🟢 CONFIRMADO, 🟡 INFERIDO, 🔴 LACUNA

## 1. Resumo da abordagem

A feature expande o módulo `src/modules/admin/` já entregue em `009-admin-panel-users` com três sub-serviços coesos: `AdminDropshippingService` (listagem, criação, edição preservando IDs de variações, ativação/inativação e exclusão física bloqueada se houver qualquer pedido, anúncio ou favorito), `AdminSupplierPixService` (CRUD de fornecedores/marcas e chaves PIX na tabela existente `supplier_brand_pix_keys`, reutilizando `normalizeBrandKey` de `src/modules/sales/pix.ts`), e `AdminDropshippingImportService` (download de modelo `.xlsx`/`.csv`, pré-visualização com `CRIAR`/`ATUALIZAR`/`ERRO`, neutralização de Formula Injection reutilizando `sanitizeSpreadsheetTextCell`/`escapeFormulaCellForExport` e confirmação transacional via `ExcelJS`). O upload de imagens ganha endpoint administrativo dedicado (`/api/admin/dropshipping/uploads/image`) usando `ObjectStorageProvider` na pasta `"dropshipping"`. Na interface, `/admin/dropshipping` oferece 3 abas (**Catálogo**, **Importar planilha**, **Cadastrar fornecedor**), com sublink exclusivo no menu **Administrador** de `AppShell.tsx` e atalho ativo em `/admin/page.tsx`. **Nenhuma migração SQL é necessária.**

## 2. Princípios aplicados

> O arquivo `.reversa/principles.md` não existe neste repositório. Os itens abaixo refletem os padrões confirmados em `_reversa_sdd/architecture.md` e nos adendos vigentes (`006`, `007`, `009`).

| Princípio | Como a feature se relaciona | Status |
|-----------|------------------------------|--------|
| Reuso de helpers e contratos existentes | Reaproveita `normalizeBrandKey` (`sales/pix.ts`), `ObjectStorageProvider` (`lib/storage`), `sanitizeSpreadsheetTextCell`/`escapeFormulaCellForExport` (`management/types.ts`) e `requireAdminPageSession`/`requireAdminApiSession` (`lib/auth/require-admin.ts`). | respeita |
| Monólito modular com factories e repositórios em memória | Estende `src/modules/admin/` com interface `AdminDropshippingRepository`, implementação `PrismaAdminDropshippingRepository` e `InMemoryAdminDropshippingRepository`. | respeita |
| Zero dependências externas novas | Reutiliza `exceljs`, `zod`, `@prisma/client` e `vitest` já instalados. | respeita |
| Integridade referencial e auditoria sem segredos | Exclusão física exige `0` pedidos, `0` anúncios e `0` favoritos (`HTTP 409`); chaves PIX nunca são gravadas integralmente em `admin_audit_logs.metadata`. | respeita |

## 3. Decisões técnicas

| ID | Decisão | Justificativa | Alternativas descartadas | Confidência |
|----|---------|----------------|--------------------------|-------------|
| D-01 | Não criar migração SQL: operar integralmente sobre `supplier_products`, `supplier_variant_inventory`, `supplier_brand_pix_keys` e `admin_audit_logs`. | Todas as colunas, restrições `UNIQUE` e índices necessários já existem após a migração `0011`. | Criar nova tabela `suppliers` separada (duplicaria `supplier_brand_pix_keys` e exigiria refatorar o módulo de Vendas). | 🟢 |
| D-02 | Estender `src/modules/admin/` (criando `dropshipping.types.ts`, `dropshipping.service.ts`, `dropshipping-import.service.ts`, `supplier-pix.service.ts` e `prisma-admin-dropshipping.repository.ts`). | Mantém toda lógica privilegiada (`role === "ADMIN"`) e auditoria `admin_audit_logs` centralizadas no domínio `admin`, deixando `dropshipping` focado na visão do seller. | Adicionar métodos admin dentro de `DropshippingCatalogService` (misturaria contexto seller e admin). | 🟢 |
| D-03 | Na edição de produto, reconciliar variações por `id` (mantendo o UUID existente para variações editadas e criando novas para itens sem `id`), bloqueando remoção de variação com `SupplierOrder` vinculado (`HTTP 409 VARIANT_HAS_ORDERS`). | Preserva integridade histórica dos pedidos e anúncios existentes (`RN-05`, `RN-06`). | Apagar e recriar todas as variações (quebraria FK `Restrict` de `supplier_orders`). | 🟢 |
| D-04 | Exclusão física de `SupplierProduct` dentro de transação verificando `supplierOrderCount === 0 && listingItemCount === 0 && savedFavoriteCount === 0`. | Cumpre rigorosamente a decisão `1b` (`RN-06`/`RF-07`) evitando corrida entre exclusão e favoritamento/pedido simultâneo. | Deletar com cascade ou `SetNull` (expressamente rejeitado na sessão de esclarecimentos). | 🟢 |
| D-05 | Reaproveitar `normalizeBrandKey` (`src/modules/sales/pix.ts`) na aba **Cadastrar fornecedor** e mascarar `pixKey` em `admin_audit_logs.metadata` (`maskPixKey`). | Garante compatibilidade imediata com a busca de PIX no módulo de Vendas (`007`) e evita vazamento de chave PIX completa nos logs (`RN-07`, `RN-08`). | Implementar normalização divergente (causaria falha no match de PIX em Vendas). | 🟢 |
| D-06 | Importação em massa em duas etapas (`/import/preview` → `/import/confirm`) usando `ExcelJS` e limite `MAX_SPREADSHEET_BYTES` (`5 MB`), seguindo o padrão do módulo `management`. | Evita gravações parciais, neutraliza Formula Injection (`RN-09`) e permite revisar erros linha a linha antes de confirmar. | Upload com gravação direta sem preview. | 🟢 |
| D-07 | Endpoint administrativo dedicado `POST /api/admin/dropshipping/uploads/image` (exigindo `ADMIN`, forçando `folder = "dropshipping"` e gravando auditoria em `admin_audit_logs`). | Impede vendedores comuns de gravarem na pasta global `dropshipping/` e registra auditoria administrativa completa (`RN-07`). | Reutilizar apenas `/api/management/uploads/image` (que é acessível a qualquer usuário `USER`). | 🟢 |

## 4. Premissas

> Nenhuma `[DÚVIDA]` permaneceu aberta após a sessão de esclarecimentos de `2026-12-22`.

| Premissa | Origem (`requirements.md` seção) | Risco se errada |
|----------|----------------------------------|-----------------|
| `n/a` — sem premissas pendentes | Seções 9 e 10 | — |

## 5. Delta arquitetural

| Componente | Arquivo de origem no legado | Tipo de mudança | Resumo |
|------------|------------------------------|-----------------|--------|
| `src/modules/admin/` | `_reversa_sdd/addenda/009-admin-panel-users.md#impacto-por-artefato-da-extração` | componente-novo | Adiciona sub-serviços e repositório de gestão do catálogo global de Dropshipping, importação em massa `.xlsx`/`.csv` e fornecedores/chaves PIX. |
| `src/app/api/admin/dropshipping/**` | `_reversa_sdd/inventory.md#4-pontos-de-entrada-e-configurações` | contrato-novo | Novos Route Handlers REST para catálogo CRUD, status, upload de imagem, importação (template/preview/confirm) e fornecedores PIX. |
| `src/app/admin/dropshipping/page.tsx` e `src/components/admin/dropshipping/*` | `_reversa_sdd/inventory.md#4-pontos-de-entrada-e-configurações` | componente-novo | Página com 3 abas (**Catálogo**, **Importar planilha**, **Cadastrar fornecedor**), modal/drawer de produto com galeria e variações, e confirmação de exclusão segura. |
| `src/components/auth/AppShell.tsx` e `src/app/admin/page.tsx` | `_reversa_sdd/addenda/009-admin-panel-users.md#impacto-por-artefato-da-extração` | regra-alterada | Ativa sublink **Produtos do Dropshipping** → `/admin/dropshipping` no grupo **Administrador** e torna o card correspondente clicável em `/admin`. |

## 6. Delta no modelo de dados

- Resumo das mudanças: **Nenhuma alteração de schema nem migração SQL necessária.** Todas as entidades (`supplier_products`, `supplier_variant_inventory`, `supplier_brand_pix_keys`, `admin_audit_logs`) já existem no banco.
- Detalhe completo em: `_reversa_forward/010-admin-dropshipping-catalog/data-delta.md`

## 7. Delta de contratos externos

| Contrato | Tipo | Arquivo de detalhe |
|----------|------|--------------------|
| API Administrativa de Dropshipping (`/api/admin/dropshipping/**`) | HTTP REST JSON / Multipart | `_reversa_forward/010-admin-dropshipping-catalog/interfaces/admin-dropshipping-api.md` |
| Modelo de Planilha de Importação (`.xlsx` / `.csv`) | Arquivo Tabular | `_reversa_forward/010-admin-dropshipping-catalog/interfaces/admin-dropshipping-import-template.md` |

## 8. Plano de migração

`n/a` — nenhuma migração de banco de dados necessária.

## 9. Riscos e mitigações

| Risco | Impacto | Probabilidade | Mitigação |
|-------|---------|---------------|-----------|
| Exclusão física de produto concorrente com novo favorito/pedido. | alto | baixo | Verificação das 3 contagens (`supplierOrders`, `listingItems`, `savedFavorites`) e exclusão dentro da mesma transação. |
| Quebra de integridade ao editar produto com variações já pedidas. | alto | médio | Reconciliação por `id` de variação e bloqueio explícito (`409 VARIANT_HAS_ORDERS`) ao tentar remover variação vinculada a pedido. |
| Injeção de fórmula em planilhas `.xlsx`/`.csv` (exportação/importação). | médio | médio | Reuso de `sanitizeSpreadsheetTextCell` na leitura e `escapeFormulaCellForExport` na geração do modelo. |
| Vazamento de chave PIX completa nos logs de auditoria. | médio | baixo | Mascaramento obrigatório (`maskPixKey`) antes de persistir em `admin_audit_logs.metadata`. |
| Upload de arquivo malicioso ou maior que `5 MB`. | alto | baixo | Validação por magic bytes (`validateProductImageBuffer`) + limite `MAX_IMAGE_BYTES` (`5 MB`) + limite de `8` imagens por produto. |

## 10. Critério de pronto

- [ ] Todas as ações do `actions.md` marcadas `[X]`
- [ ] `npm run typecheck` sem erros
- [ ] `npm test` verde (suíte existente + novos testes unitários e de integração de Dropshipping admin, importação e fornecedores PIX)
- [ ] `npm run build` aprovado
- [ ] `legacy-impact.md` e `regression-watch.md` gerados

## 11. Histórico de alterações

| Data | Alteração | Autor |
|------|-----------|-------|
| 2026-12-22 | Versão inicial gerada por `/reversa-plan` | reversa |
