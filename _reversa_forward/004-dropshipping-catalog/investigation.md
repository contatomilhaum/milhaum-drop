# Investigation: Catálogo de Dropshipping e Integração com Anúncios

> Identificador: `004-dropshipping-catalog`
> Data: `2026-12-16`
> Requirements: `_reversa_forward/004-dropshipping-catalog/requirements.md`

## 1. Análise do Codebase Atual (Pontos de Acoplamento)

### 1.1 `src/lib/storage/object-storage.ts`
- Hoje implementa `ObjectStorageProvider` com `VercelBlobStorageProvider` (REST API `https://blob.vercel-storage.com/${key}`, `BLOB_READ_WRITE_TOKEN`, timeout 15 s), `LocalDiskStorageProvider` (fallback em `development` gravando em `public/uploads/${key}`) e `UnconfiguredStorageProvider` (falha fechada em `production`).
- `buildSafeObjectKey(userId, mimeType)` gera atualmente `products/${safeUser}/${randomUUID()}.${ext}`.
- **Oportunidade de evolução (`1a`):** adicionar campo opcional `folder?: "products" | "dropshipping"` em `UploadImageInput` (default `"products"`). Assim, todas as imagens do catálogo de dropshipping ficam isoladas em `dropshipping/<scope>/<uuid>.<ext>`, facilitando inventário de espaço (1,4 GB do WIX) e futura migração em bloco ou troca de provedor para **Cloudflare R2** (via novo `CloudflareR2StorageProvider` implementando `ObjectStorageProvider`).

### 1.2 `prisma/schema.prisma` e `src/modules/management/` (Entrega `003`)
- `CatalogListing` já possui `dropshippingProductIds String[] @default([]) @map("dropshipping_product_ids") @db.Uuid`.
- `CatalogListingItem` já possui:
  - `sourceType ManagementItemSource` (`OWN` | `DROPSHIPPING`)
  - `dropshippingProductId String? @map("dropshipping_product_id") @db.Uuid`
  - `quantity`, `salePrice`, `stockQuantity`, `sortOrder`
- **Gap atual em `003`:**
  1. `createListingSchema` em `src/modules/management/types.ts` (linhas 666–675) exige `ownProducts.min(1)` e restringe `dropshippingProductIds.max(0, "Seleção de produtos de dropshipping será liberada após o módulo Dropshipping.")`.
  2. `ListingService` (`src/modules/management/listing.service.ts`) e `PrismaManagementRepository` (`src/modules/management/prisma-management.repository.ts`) gravam `dropshippingProductIds: []` e ignoram itens `DROPSHIPPING` no `toPublicDto` e no `resolveListingAttributes`.
  3. `ListingFormModal.tsx` (linhas 664–735) mostra a aba `"Dropshipping (Em breve)"` com aviso estático.
- **Evolução limpa (`2a` + `3a`):**
  - Adicionar `supplierVariantId` em `CatalogListingItem` e FK para `SupplierProduct` e `SupplierVariantInventory`.
  - Permitir `ownProducts` e/ou `dropshippingProducts` (exigindo ao menos 1 item somando os dois) em `createListingSchema` e `updateListingSchema`.
  - Generalizar `resolveListingAttributes` para aceitar uma abstração `AttributeInheritableProduct` (atendida tanto por `InternalProductRecord` quanto por `SupplierProductRecord`, incluindo `description` opcional do produto de fabricante quando `1` único item).
  - Atualizar `ListingFormModal.tsx` e `src/app/gerenciamento/anuncios/page.tsx` para receber `availableDropshippingProducts` e `?dropshippingProductId=<id>` na URL.

### 1.3 `src/app/dropshipping/page.tsx` e `src/components/auth/DashboardHomeClient.tsx`
- `src/app/dropshipping/page.tsx` é hoje um `ModulePlaceholder` apontando para os requisitos antigos (incluindo menção a pedido direto no fabricante).
- `src/components/auth/DashboardHomeClient.tsx` possui um cartão de teste de trava de perfil (`Testar trava de pedido Dropshipping`) criado na entrega `001-user-authentication` para demonstrar o modal `CompletarPerfilModal`. Esse gatilho de teste em `DashboardHomeClient` pode ser preservado ou ajustado apenas na legenda se necessário — não há necessidade de quebrar testes de `001`.
- Em `/dropshipping`, o fluxo aprovado em `4e` elimina qualquer botão de `"Criar Pedido"` na página do produto de Dropshipping, concentrando a jornada em:
  1. **Catálogo de Fabricantes:** explorar produtos próprios da base, expandir variações (`"Ver variações"`), buscar por nome ou `SKU`, adicionar/remover em `"Meus Anúncios"`.
  2. **Meus Anúncios:** gerenciar curadoria pessoal (`10` itens por página, busca `Enter` + `"Limpar"`, estados vazios contextuais, sanfona `"Ver variações"`, exclusão segura com modal `RemoverAnuncio` e ajuste automático de paginação, e ação principal `"Criar Anúncio"` redirecionando para `/gerenciamento/anuncios?dropshippingProductId=<id>`).

### 1.4 Migração futura dos 1,4 GB de imagens do WIX (`1a`)
- **Caminho recomendado avaliado durante o `/reversa-clarify`:**
  - **Fase 1 (MVP — esta entrega `004`):** Base própria no PostgreSQL (Neon) + armazenamento no Vercel Blob sob prefixo `dropshipping/`. Para os `1,4 GB` originais do WIX, um utilitário de ingestão (`catalog-import` / script CLI) permite carregar produtos + variações e fazer upload das imagens otimizadas (ex.: conversão prévia para WebP reduzindo 1,4 GB típico de fotos de catálogo para ~300–600 MB, cabendo dentro da cota de 1 GB do plano Hobby ou com custo mínimo no Pro).
  - **Fase 2 (Escala):** Implementar `CloudflareR2StorageProvider` (S3-compatível, 10 GB grátis/mês e egresso gratuito) na mesma interface `ObjectStorageProvider` e migrar os objetos do prefixo `dropshipping/` em lote atualizando os URLs em `supplier_products` e `supplier_variant_inventory`.

## 2. Alternativas Avaliadas

| Tema | Alternativa A (Escolhida) | Alternativa B | Motivo da escolha |
|---|---|---|---|
| Persistência do catálogo de fabricantes | Tabelas próprias `supplier_products` + `supplier_variant_inventory` no PostgreSQL com seed idempotente e ingestão em `dropshipping/` | Consulta síncrona em tempo real à API do WIX (`StoreCatalog`) | Elimina dependência de assinatura do WIX, garante latência `< 300 ms` e independência operacional (`1a`). |
| Vínculo Dropshipping → Anúncios | Habilitar `dropshipping_product_ids` + `CatalogListingItem` (`sourceType = DROPSHIPPING`) em `Gerenciamento > Anúncios` (`003`) | Copiar item de Dropshipping para `InternalProduct` | Evita duplicidade de cadastros, preserva atualização centralizada de custo/estoque do fabricante e conclui a modelagem iniciada na `003` (`2a`). |
| Fluxo de Pedido ao Fabricante | Remover `"Criar Pedido"` de `/dropshipping`; definir contrato de fronteira para `Vendas > Meus Pedidos` (`005-sales-abc-orders`) | Manter modal `CriarPedido` dentro de `/dropshipping` | Atende explicitamente à decisão `4e` do usuário, mantendo `Dropshipping` focado em vitrine + criação de Anúncios e concentrando pedidos em `Vendas > Meus Pedidos`. |

## 3. Referências
- `_reversa_sdd/sdd/dropshipping-catalog.md`
- `_reversa_sdd/addenda/001-user-authentication.md`
- `_reversa_sdd/addenda/002-marketplace-connections.md`
- `_reversa_sdd/addenda/003-product-listing-management.md`
- `src/lib/storage/object-storage.ts`
- `src/modules/management/listing.service.ts`
- `src/modules/management/types.ts`
- `prisma/schema.prisma`
