# Roadmap: Página Individual de Produto do Catálogo de Dropshipping

> Identificador: `005-dropshipping-product-detail`
> Data: `2026-12-16`
> Requirements: `_reversa_forward/005-dropshipping-product-detail/requirements.md`
> Confidência: 🟢 CONFIRMADO, 🟡 INFERIDO, 🔴 LACUNA

## 1. Resumo da abordagem

A feature `005-dropshipping-product-detail` estende o módulo `src/modules/dropshipping/` e a interface `/dropshipping` entregues em `004-dropshipping-catalog`, adicionando a página individual `/dropshipping/[id]` para inspeção completa de cada produto do **Catálogo de Fabricantes**. Conforme definido nos esclarecimentos `1a`, `2b`, `3d` e `4a`: (1) os cards de `/dropshipping` (Catálogo e `Meus Favoritos`) passam a navegar na mesma aba para `/dropshipping/[id]` com botão `"Voltar para Catálogo"`; (2) remove-se o campo `imageUrl` exclusivo por variação (`SupplierVariantInventory`), mantendo todas as fotos (inclusive as de variações) consolidadas na galeria principal do `SupplierProduct` (`mainImageUrl` / `imageUrls`); (3) `/dropshipping/[id]` apresenta carrossel interativo de imagens com miniaturas, botão para baixar as imagens do carrossel em tamanho original, descrição completa, ficha técnica/embalagem, tabela de variações e ações `"Adicionar aos anúncios"` + coração com alternância direta de `Meus Favoritos` (sem modal).

## 2. Princípios aplicados

> Nota: O projeto não possui `.reversa/principles.md` cadastrado. Aplicam-se as diretrizes consolidadas em `_reversa_sdd/handoff.md` e `AGENTS.md`.

| Princípio | Como a feature se relaciona | Status |
|---|---|---|
| Separação em camadas (`src/app/` → `src/modules/` → `src/lib/`) | Consulta de detalhes, validação UUID, verificação de `active = true` e leitura de favorito vivem em `DropshippingCatalogService` e `PrismaDropshippingRepository`, mantendo `src/app/dropshipping/[id]/page.tsx` e `GET /api/dropshipping/products/[id]` finos. | respeita |
| Segurança de mídia e sessão (`_reversa_sdd/addenda/004-dropshipping-catalog.md`) | Rota exige sessão autenticada (`requireShellSession` / `requireApiSession`), rejeita produtos inativos (`active = false`) e valida URLs antes de renderizar ou acionar download no navegador. | respeita |
| Fronteira de escopo (`requirements.md#4` `RN-03`) | Página individual mantém apenas curadoria (`Meus Favoritos`), download de fotos e `"Adicionar aos anúncios"`, sem criação direta de pedido ao fabricante. | respeita |

## 3. Decisões técnicas

| ID | Decisão | Justificativa | Alternativas descartadas | Confidência |
|---|---|---|---|---|
| D-01 | Criar rota App Router dinâmica `/dropshipping/[id]` (`src/app/dropshipping/[id]/page.tsx`) como Server Component carregando `catalogService.getProductDetail(userId, id)` e renderizando `ProductDetailClient.tsx` (com estado `notFound` amigável quando ausente/inválido) | Entrega carregamento inicial rápido (`< 300 ms`), suporta deep linking direto na mesma aba (`1a`) e trata IDs inválidos/inativos com tela amigável + botão `"Voltar para Catálogo"` (`RF-06`). | Abrir modal gigante sobre a listagem; página client-only com spinner inicial | 🟢 |
| D-02 | Remover `imageUrl` de `SupplierVariantInventory` (migração `0007`, preservando eventuais valores não-nulos migrando-os para `supplier_products.image_urls` antes do `DROP COLUMN`) e consolidar imagens apenas em `SupplierProduct` (`mainImageUrl` + `imageUrls`) | Atende literalmente `2b`: garante fonte única de mídia por produto sem imagens exclusivas por variação no banco, no DTO e na tabela de variações. | Manter coluna morta no banco ignorando na UI; manter imagem separada por variação | 🟢 |
| D-03 | Implementar carrossel acessível em componente dedicado `ProductImageCarousel.tsx` com imagem principal, setas anterior/próxima, miniaturas clicáveis e utilitário de download em tamanho original (`downloadCarouselImages`) | Atende `RF-02` e `3d` sem adicionar bibliotecas externas pesadas; usa `fetch` + `Blob` + `<a download>` (com fallback seguro para `window.open` em nova aba se houver bloqueio CORS de domínio externo) e suporta baixar imagem atual ou todas as imagens da galeria. | Adicionar dependência npm de carrossel; usar apenas `<a download>` simples que falha em URLs cross-origin do Vercel Blob | 🟢 |
| D-04 | Atualizar `SupplierProductCard.tsx` com links `<Link href="/dropshipping/[id]">` na imagem, no título e em link `"Ver detalhes"` abrindo na mesma aba (`1a`) | Torna o acesso aos detalhes intuitivo sem conflitar com o botão principal `"Adicionar aos anúncios"` nem com o botão coração. | Tornar o card inteiro um `<Link>` com botões aninhados (HTML inválido) | 🟢 |
| D-05 | Expor `GET /api/dropshipping/products/[id]` para consultas via API/testes e reutilizar `POST/DELETE /api/dropshipping/my-listings*` para alternância direta do coração em `ProductDetailClient.tsx` (`4a`) | Reutiliza endpoints e auditoria existentes de `004-dropshipping-catalog` sem duplicar rotas de mutação. | Criar endpoint paralelo `/api/dropshipping/favorites` quebrando contratos existentes | 🟢 |
| D-06 | Incluir imagens de demonstração leves (`public/uploads/dropshipping/sample-*.png`) nos produtos iniciais do seed (`catalog-seed.ts`) com backfill seguro apenas para os SKUs do seed ainda sem imagens | Permite validar imediatamente o carrossel e o download em tamanho original na Vercel sem depender de migração externa prévia. | Deixar todos os produtos iniciais sem foto impedindo teste visual do carrossel | 🟡 |

## 4. Premissas

> Todas as lacunas `[DÚVIDA]` de `requirements.md` foram esclarecidas na sessão `2026-12-16`.

| Premissa | Origem (`requirements.md` seção) | Risco se errada |
|---|---|---|
| Nenhuma premissa aberta originada de `[DÚVIDA]` | `## 10. Lacunas` (zerada) | n/a |
| O endpoint `GET /api/management/listings` / `ListingService` em `003`/`004` passa a usar exclusivamente `mainImageUrl`/`imageUrls` do `SupplierProduct` quando `sourceType === "DROPSHIPPING"` | `## 9. Esclarecimentos` (`2b`) | Nenhum: `004` já priorizava galeria do produto e nunca usou foto exclusiva por variação de dropshipping. |

## 5. Delta arquitetural

> Evolução direta sobre `004-dropshipping-catalog` (`_reversa_sdd/addenda/004-dropshipping-catalog.md`).

| Componente | Arquivo de origem no legado | Tipo de mudança | Resumo |
|---|---|---|---|
| Persistência e Migração `0007` | `prisma/schema.prisma` e `_reversa_sdd/sdd/dropshipping-catalog.md#9` | contrato-alterado | Remoção da coluna `image_url` de `supplier_variant_inventory` (migrando eventuais valores para `supplier_products.image_urls`) conforme decisão `2b`. |
| Domínio `dropshipping` (`types.ts`, `prisma-dropshipping.repository.ts`, `catalog.service.ts`, `catalog-seed.ts`) | `src/modules/dropshipping/*` | contrato-alterado | Novo método `getProductDetail(userId, id)`, remoção de `imageUrl` de variantes do catálogo, consolidação de galeria única e imagens de amostra no seed. |
| Domínio `management` (`listing.service.ts`) | `src/modules/management/listing.service.ts` | regra-alterada | Ajuste no mapeamento de `linkedProducts` (`DROPSHIPPING`) para ler `imageUrl` diretamente de `dropProd.mainImageUrl ?? dropProd.imageUrls[0]`. |
| Endpoint `GET /api/dropshipping/products/[id]` | `_reversa_sdd/sdd/dropshipping-catalog.md#61` | contrato-novo | Novo Route Handler autenticado retornando detalhes completos do produto ativo e status de favorito do usuário. |
| Rota `/dropshipping/[id]` e componentes | `src/app/dropshipping/` e `src/components/dropshipping/` | componente-novo | Nova página `/dropshipping/[id]`, `ProductDetailClient.tsx`, `ProductImageCarousel.tsx` (com download original) e links nos cards (`SupplierProductCard.tsx`). |

## 6. Delta no modelo de dados

- **Resumo das mudanças:** Remoção da coluna `image_url` do modelo `SupplierVariantInventory` (`supplier_variant_inventory`), precedida na migração `0007_dropshipping_unified_gallery` por um `UPDATE` seguro que copia qualquer `variant.image_url` não nulo para `supplier_products.image_urls` caso ainda não esteja presente.
- **Detalhe completo em:** `_reversa_forward/005-dropshipping-product-detail/data-delta.md`

## 7. Delta de contratos externos

| Contrato | Tipo | Arquivo de detalhe |
|---|---|---|
| Endpoint `GET /api/dropshipping/products/[id]` e remoção de `variant.imageUrl` nos DTOs de Dropshipping | HTTP (REST JSON) | `_reversa_forward/005-dropshipping-product-detail/interfaces/dropshipping-product-detail-http.md` |

## 8. Plano de migração

1. Atualizar `prisma/schema.prisma` removendo `imageUrl` de `SupplierVariantInventory`.
2. Criar a migração `0007_dropshipping_unified_gallery`:
   - Copiar quaisquer `image_url` não nulas de `supplier_variant_inventory` para `supplier_products.image_urls` evitando duplicidade;
   - Executar `ALTER TABLE "supplier_variant_inventory" DROP COLUMN "image_url";`.
3. Aplicar a migração no PostgreSQL (Neon) com `npx.cmd prisma migrate deploy` e regenerar Prisma Client (`npx.cmd prisma generate`).
4. Gerar imagens de amostra leves em `public/uploads/dropshipping/` e atualizar `catalog-seed.ts` (com backfill apenas para SKUs do seed sem imagens).

## 9. Riscos e mitigações

| Risco | Impacto | Probabilidade | Mitigação |
|---|---|---|---|
| Bloqueio CORS no browser ao baixar imagem hospedada em domínio externo de terceiros | médio | média | Tentar `fetch(..., { mode: "cors" })` → `Blob` → `<a download>`; em falha CORS/rede, abrir a imagem em tamanho original via `window.open(url, "_blank", "noopener,noreferrer")` e informar o usuário. |
| Acesso a `/dropshipping/[id]` com string não-UUID causando erro 500 no PostgreSQL | médio | média | Validar `id` com `supplierProductIdParamSchema` antes de consultar o Prisma e renderizar tela amigável `Produto não encontrado` (`404` na API) com botão `"Voltar para Catálogo"`. |
| Quebra de testes existentes da entrega `004` que passavam `imageUrl` em `UpsertSupplierVariantInput` | baixo | alta | Atualizar helpers/testes de `004` (`dropshipping-catalog.test.ts`, `management-listings.test.ts`, `dropshipping-api.test.ts`) removendo `imageUrl` das variantes e adicionando cobertura para `getProductDetail` e migração para galeria única. |

## 10. Critério de pronto

- [ ] Todas as ações do `actions.md` marcadas `[X]`
- [ ] `npm.cmd run typecheck`, `npm.cmd test` e `npm.cmd run build` verdes após a última edição
- [ ] Migração `0007_dropshipping_unified_gallery` aplicada e validada com `npx.cmd prisma migrate status` no PostgreSQL (Neon)
- [ ] `legacy-impact.md` e `regression-watch.md` gerados pelo `/reversa-coding`

## 11. Histórico de alterações

| Data | Alteração | Autor |
|---|---|---|
| 2026-12-16 | Versão inicial gerada por `/reversa-plan` | reversa |
