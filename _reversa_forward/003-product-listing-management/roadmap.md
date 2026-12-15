# Roadmap: Gerenciamento de Produtos Próprios e Anúncios

> Identificador: `003-product-listing-management`
> Data: `2026-12-15`
> Requirements: `_reversa_forward/003-product-listing-management/requirements.md`
> Confidência: 🟢 CONFIRMADO, 🟡 INFERIDO, 🔴 LACUNA

## 1. Resumo da abordagem

A feature `003-product-listing-management` evolui a fundação entregue em `001-user-authentication` e `002-marketplace-connections` (Next.js 15 App Router + TypeScript + Tailwind CSS + PostgreSQL/Prisma) introduzindo o domínio isolado `src/modules/management/` para as duas etapas do módulo **Gerenciamento**: (1) cadastro manual e em lote (`.xlsx`/`.csv`) de **Produtos** (`InternalProduct`) sem vínculo com marketplaces, com suporte a imagem por URL externa ou upload direto em object storage; e (2) criação e gestão de **Anúncios** (`CatalogListing`) compostos por lista de produtos próprios e lista de produtos de dropshipping (já modelada no banco e preparada na UI para `004-dropshipping-catalog`), aplicando herança automática editável quando houver 1 único produto vinculado e preenchimento manual quando houver mais de 1 produto. Conforme definido no esclarecimento `3c`, os Anúncios concluem em estado interno pronto (`DRAFT` / `READY_FOR_INTEGRATION`) com contrato de extensão (`ListingPublicationHook`) preparado para a etapa dedicada de publicação multi-canal, sem chamadas externas às APIs dos marketplaces nem fluxo contrário de importação nesta entrega.

## 2. Princípios aplicados

> Nota: O projeto não possui `.reversa/principles.md` cadastrado. Aplicam-se as diretrizes arquiteturais consolidadas em `_reversa_sdd/handoff.md` e `AGENTS.md`.

| Princípio | Como a feature se relaciona | Status |
|---|---|---|
| Separação em camadas (`src/app/` → `src/modules/` → `src/lib/db/`) | Toda validação de SKUs, parsing/sanitização de planilhas, regra de herança 1 vs. N produtos e persistência vive em `src/modules/management/`, mantendo Route Handlers e páginas Next.js finos. | respeita |
| Jornada em 2 etapas sem vínculo prematuro (`requirements.md#4`) | `InternalProduct` e a tela `/gerenciamento/produtos` não possuem referência a marketplaces; a associação ao catálogo de dropshipping e futura integração ocorrem exclusivamente na entidade `CatalogListing` (`/gerenciamento/anuncios`). | respeita |
| Isolamento por usuário e proteção de mídia/arquivos (`_reversa_sdd/sdd/product-listing-management.md#12`) | Todas as queries e mutações filtram estritamente por `userId`; planilhas sofrem sanitização anti-formula injection e uploads validam magic bytes e limite de 5 MB antes de gravar no storage. | respeita |
| Fronteira de escopo (`requirements.md#9`) | Estrutura de dropshipping criada no schema e sinalizada na UI sem implementar o catálogo `004`; contrato de publicação pronto sem chamadas externas de API e sem fluxo contrário de importação. | respeita |

## 3. Decisões técnicas

| ID | Decisão | Justificativa | Alternativas descartadas | Confidência |
|---|---|---|---|---|
| D-01 | Criar domínio isolado `src/modules/management/` com `ProductService`, `ProductImportService`, `ListingService`, `ManagementAuditService` e `PrismaManagementRepository` (plus `InMemoryManagementRepository` em `tests/helpers/`) | Mantém o mesmo padrão testável e desacoplado de `src/modules/auth/` e `src/modules/marketplaces/`, permitindo validar todas as regras de negócio sem depender de banco ativo nos testes unitários/contrato. | Lógica acoplada nos Route Handlers; misturar modelos de produto no módulo `marketplaces` | 🟢 |
| D-02 | Modelar `CatalogListing` (`catalog_listings`) com colunas `own_product_ids UUID[]` e `dropshipping_product_ids UUID[]` sincronizadas transacionalmente com a tabela relacional `catalog_listing_items` | Atende literalmente à arquitetura descrita pelo usuário (tabela Anúncios contendo listas de produtos próprios e de dropshipping) sem abrir mão de integridade referencial, busca reversa rápida por produto vinculado e suporte futuro a quantidade por item em kits. | Apenas array sem tabela de junção (impede integridade FK e consulta reversa eficiente); apenas tabela de junção sem listas explícitas | 🟢 |
| D-03 | Implementar regra de herança 1 vs. N produtos em domínio compartilhado: com 1 `InternalProduct` vinculado, campos `brand`, `ncm`, `weightKg`, `heightCm`, `widthCm`, `lengthCm` do `CatalogListing` herdam do produto quando nulos/iniciais e aceitam sobrescrita editável no Produto ou no Anúncio; com > 1 produto vinculado, exigem preenchimento no Anúncio e calculam `totalCost` somado | Materializa o esclarecimento `2d` de forma determinística tanto no back-end (antes de salvar/marcar pronto) quanto na UI (pré-preenchimento dinâmico ao selecionar 1 produto e liberação ao adicionar o 2º). | Campos somente leitura no Anúncio; obrigatoriedade rígida de todos os atributos no cadastro inicial do Produto | 🟢 |
| D-04 | Soft delete (`deletedAt`) em `InternalProduct` com índice parcial único `(user_id, internal_sku) WHERE deleted_at IS NULL` e confirmação explícita quando houver Anúncios vinculados | Permite ao usuário recadastrar um SKU excluído anteriormente, protege snapshots/histórico futuro de pedidos (`RN-07`) e evita que exclusão acidental quebre Anúncios sem aviso explícito. | Hard delete em cascata silenciosa; `UNIQUE` global impedindo reutilizar SKU após exclusão | 🟡 |
| D-05 | Parsing e geração de planilhas `.xlsx` e `.csv` via `exceljs` + parser CSV dedicado com pré-validação em 2 etapas (`/import/preview` → `/import/confirm` com `duplicatePolicy: "UPSERT" | "SKIP"`) | Atende `4a` e `RNF-01` (500 linhas < 10 s), valida cabeçalhos e erros linha a linha sem persistir sujeira em caso de falha, aplica sanitização contra formula injection (`=`, `+`, `-`, `@`, `\t`, `\r` em células textuais) e evita vulnerabilidades antigas do pacote `xlsx`. | Importação em 1 única etapa sem pré-visualização; dependência `xlsx` 0.18.x com advisories conhecidas | 🟢 |
| D-06 | Abstração `ObjectStorageProvider` (`src/lib/storage/object-storage.ts`) com `VercelBlobStorageProvider` via HTTP REST (`BLOB_READ_WRITE_TOKEN`) para produção e `LocalDiskStorageProvider` (`public/uploads/products/`) como fallback apenas em `development` | Cumpre `5b` com zero lock-in e sem adicionar SDK pesado; garante upload funcional imediatamente no Neon/Vercel quando `BLOB_READ_WRITE_TOKEN` estiver configurada e permite testar localmente durante `npm.cmd run dev` falhando fechado em produção se a variável faltar. | Aceitar apenas URL externa; acoplar SDK proprietário único sem fallback local para desenvolvimento | 🟢 |
| D-07 | Criar interface `ListingPublicationHook` (implementação padrão `NoopListingPublicationHook`) e estado `DRAFT` / `READY_FOR_INTEGRATION` em `CatalogListing` | Cumpre `3c` mantendo a fronteira limpa com a etapa dedicada de publicação para Mercado Livre, Shopee e TikTok Shop, espelhando o padrão `NoopMarketplaceSyncHook` de `002-marketplace-connections`. | Disparar chamadas HTTP reais aos marketplaces nesta entrega; criar mock de publicação na UI | 🟢 |

## 4. Premissas

> Todas as lacunas `[DÚVIDA]` de `requirements.md` foram esclarecidas na sessão `2026-12-15`.

| Premissa | Origem (`requirements.md` seção) | Risco se errada |
|---|---|---|
| Nenhuma premissa aberta originada de `[DÚVIDA]` | `## 10. Lacunas` (zerada) | n/a |
| `BLOB_READ_WRITE_TOKEN` será configurada na Vercel/produção para persistência durável de imagens enviadas por upload (enquanto em desenvolvimento local sem token o fallback em disco local atende testes manuais) | `## 9. Esclarecimentos` (`5b`) | Em produção sem `BLOB_READ_WRITE_TOKEN`, o upload direto retorna erro orientando configuração ou uso de URL externa, sem impactar cadastro via URL. |
| A coluna/lista `dropshipping_product_ids` na tabela `catalog_listings` receberá vínculo formal de chave estrangeira ou validação contra o catálogo de dropshipping quando `004-dropshipping-catalog` for implementada | `## 9. Esclarecimentos` (`1a`) | Baixo: nesta entrega o seletor de dropshipping fica preparado e bloqueado para seleção na UI, aceitando apenas produtos próprios reais. |

## 5. Delta arquitetural

> Projeto greenfield com módulos `001-user-authentication` e `002-marketplace-connections` já entregues (`_reversa_sdd/addenda/001-user-authentication.md` e `002-marketplace-connections.md`). Lista apenas os deltas sobre o estado atual do código e das specs em `_reversa_sdd/`.

| Componente | Arquivo de origem no legado | Tipo de mudança | Resumo |
|---|---|---|---|
| Domínio `management` | `_reversa_sdd/sdd/product-listing-management.md#6-requisitos-funcionais` | componente-novo | Novo módulo `src/modules/management/` com serviços de Produto, Importação em lote, Anúncio (1 vs. N produtos), Auditoria, Repositório Prisma e gancho `ListingPublicationHook`. |
| Armazenamento de objetos e Env | `src/lib/env.ts` e `src/lib/storage/` | componente-novo | Novo `src/lib/storage/object-storage.ts` com validação de magic bytes (JPG/PNG/WebP <= 5 MB), provedor Vercel Blob REST + fallback dev local, e `BLOB_READ_WRITE_TOKEN` em `src/lib/env.ts`. |
| Persistência e Migração `0003` | `prisma/schema.prisma` e `_reversa_sdd/sdd/product-listing-management.md#9` | contrato-alterado | Adição dos modelos `InternalProduct`, `CatalogListing`, `CatalogListingItem`, `ManagementAuditLog`, enum `CatalogListingStatus` e relações em `User`. |
| Contratos HTTP `/api/management/*` | `_reversa_sdd/sdd/product-listing-management.md#61` | contrato-novo | Novos Route Handlers para CRUD de Produtos, download de modelo/preview/confirmação de planilha, upload de imagem e CRUD/prontidão de Anúncios. |
| Páginas `/gerenciamento/produtos` e `/gerenciamento/anuncios` | `src/app/gerenciamento/produtos/page.tsx` e `src/app/gerenciamento/anuncios/page.tsx` | regra-alterada | Substituição dos `ModulePlaceholder` pelas interfaces responsivas completas (`ProductsManagementClient` e `ListingsManagementClient`) com modais de produto, importação e criação/edição de anúncio. |
| Fluxo contrário de associação (`RF-04` original da spec) | `_reversa_sdd/sdd/product-listing-management.md#61` (`RF-04`) | componente-extinto | Removido do escopo do MVP conforme decisão da sessão `2026-12-15` (sem modal `Associar anúncios` puxando anúncios existentes nos marketplaces). |

## 6. Delta no modelo de dados

- **Resumo das mudanças:** Criação do enum `CatalogListingStatus` (`DRAFT`, `READY_FOR_INTEGRATION`, `ARCHIVED`) e `ManagementItemSource` (`OWN`, `DROPSHIPPING`), e das tabelas `internal_products` (com índice parcial único de SKU ativo por usuário), `catalog_listings` (contendo `own_product_ids`, `dropshipping_product_ids`, dados comerciais e atributos herdáveis/editáveis), `catalog_listing_items` (junção relacional ordenada com suporte a quantidades) e `management_audit_logs`.
- **Detalhe completo em:** `_reversa_forward/003-product-listing-management/data-delta.md`

## 7. Delta de contratos externos

| Contrato | Tipo | Arquivo de detalhe |
|---|---|---|
| Endpoints internos `/api/management/*` (Produtos, Planilhas, Imagens e Anúncios) | HTTP (REST JSON / Multipart / Download) | `_reversa_forward/003-product-listing-management/interfaces/management-http-api.md` |
| Contrato de Object Storage (Vercel Blob REST) e `ListingPublicationHook` | HTTP externo / Contrato interno de extensão | `_reversa_forward/003-product-listing-management/interfaces/object-storage-and-hooks.md` |

## 8. Plano de migração

1. Instalar dependência `exceljs` em `package.json` (`npm.cmd install exceljs`) para leitura e geração segura de arquivos `.xlsx`.
2. Atualizar `prisma/schema.prisma` com os novos enums, modelos e relações em `User`.
3. Criar a migração `0003_product_listing_management` incluindo o índice parcial único `internal_products_active_sku_uniq` (`WHERE "deleted_at" IS NULL`) e aplicar no PostgreSQL (Neon) com `npx.cmd prisma migrate deploy`.
4. Atualizar `.env.example` com `BLOB_READ_WRITE_TOKEN=""` e configurar em `.env`/Vercel quando habilitar o provedor externo de mídia.
5. Nenhum backfill de dados é necessário porque as tabelas placeholder de Gerenciamento ainda não existiam nas entregas `001` e `002`.

## 9. Riscos e mitigações

| Risco | Impacto | Probabilidade | Mitigação |
|---|---|---|---|
| Planilhas maliciosas ou malformadas com CSV/Excel formula injection ou colunas trocadas | alto | média | Sanitizar células textuais iniciadas por `=`, `+`, `-`, `@`, `\t`, `\r`, validar cabeçalhos obrigatórios no `/import/preview`, limitar arquivo a 5 MB e processar em transação única no `/import/confirm`. |
| Inconsistência entre `own_product_ids`/`dropshipping_product_ids` e `catalog_listing_items` durante edição simultânea | médio | baixa | Toda criação, edição e exclusão de vínculo atualiza ambos dentro da mesma transação Prisma no repositório. |
| Falha ou demora em upload de imagem no provedor de Object Storage | médio | média | Validar magic bytes e tamanho (<= 5 MB) antes de enviar ao storage; aplicar timeout de 15 s no fetch do Blob e retornar erro recuperável sem limpar o formulário do produto. |
| Divergência silenciosa após edição de Produto vinculado a Anúncio unitário | baixo | média | Exibir indicador claro no formulário do Anúncio quando há 1 único produto vinculado, permitindo editar diretamente no Anúncio ou sincronizar valores padrão do Produto com 1 clique. |
| Usuário em ambiente local sem `BLOB_READ_WRITE_TOKEN` tentando testar upload | baixo | alta | Prover fallback seguro em `development` para `public/uploads/products/` (com política de `.reversa/reversa-config.json` já liberando `public/**`) e manter falha fechada em `production`. |

## 10. Critério de pronto

- [ ] Todas as ações do `actions.md` marcadas `[X]`
- [ ] `npm.cmd run typecheck`, `npm.cmd test` e `npm.cmd run build` verdes após última edição de código
- [ ] Migração `0003_product_listing_management` aplicada com sucesso via `npx.cmd prisma migrate deploy`
- [ ] `legacy-impact.md` e `regression-watch.md` gerados pelo `/reversa-coding`

## 11. Histórico de alterações

| Data | Alteração | Autor |
|---|---|---|
| 2026-12-15 | Versão inicial gerada por `/reversa-plan` | reversa |