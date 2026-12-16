# Análise de Código e Dados — `milhaum`

> Gerado pelo **Archaeologist** (`/reversa`, nível `essencial`) a partir da inspeção direta de `prisma/schema.prisma`, `src/modules/{auth,marketplaces,management,dropshipping}`, `src/lib/*` e `src/app/*`.

---

## 1. Visão Arquitetural Geral

O sistema `milhaum` é uma aplicação monolítica modular em **Next.js 15 (App Router)** com **TypeScript**, **Prisma ORM** sobre **PostgreSQL (Neon)** e validação de contratos via **Zod**.

- **Modularização de domínio (`src/modules/`):** 4 módulos independentes montados por factories (`createAuthModule`, `createMarketplacesModule`, `createManagementModule`, `createDropshippingModule`), desacoplados por interfaces de repositório (`AuthRepository`, `MarketplaceRepository`, `ManagementRepository`, `DropshippingRepository`) com implementações Prisma.
- **Infraestrutura transversal (`src/lib/`):** configuração validada por schema (`env.ts`), criptografia (`passwords.ts`, `tokens.ts`), guarda de sessão (`require-session.ts`, `load-shell-context.ts`, `cookies.ts`), envelope padronizado de erro (`error-response.ts`), envio transacional de e-mail (`resend.ts`) e armazenamento de objetos com abstração para Blob (`object-storage.ts` + `image-validation.ts`).
- **Módulos ainda em estágio de placeholder (`src/app/`):** `/vendas`, `/vendas/curva-abc` e `/analitico` renderizam `ModulePlaceholder`, sem lógica de domínio em `src/modules/`.

---

## 2. Análise por Módulo

### 2.1 Módulo `auth` (`src/modules/auth/`)

- **Propósito:** Registro, login local com proteção contra força bruta, sessão opaca em cookie HTTP-only com refresh deslizante, Google OAuth 2.0 com PKCE, recuperação de senha por e-mail, completude de perfil e trilha de auditoria.
- **Arquivos principais:**
  - `src/modules/auth/types.ts` — DTOs (`PublicUserDto`, `ProfileCompletenessDto`, `ProfileDetailDto`), registros, tipos de eventos de auditoria e contrato `AuthRepository`.
  - `src/modules/auth/auth.service.ts` — `AuthService.register`, `AuthService.login`.
  - `src/modules/auth/session.service.ts` — `SessionService` (`SESSION_COOKIE_NAME = "milhaum_session"`, TTL de 30 dias, janela deslizante de 1 hora).
  - `src/modules/auth/profile.service.ts` — `ProfileService` (`getCompleteness`, `getProfile`, `updateProfile`) e mappers `toPublicUserDto` / `toProfileDetailDto`.
  - `src/modules/auth/google-oauth.service.ts` — `GoogleOAuthService` + `HttpGoogleOAuthClient` (PKCE S256, timeout 10s, vinculação automática por e-mail verificado).
  - `src/modules/auth/password-reset.service.ts` — `PasswordResetService` (`requestReset` com resposta genérica anti-enumeração e TTL de 30 min; `confirmReset` transacional revogando todas as sessões).
  - `src/modules/auth/rate-limit.service.ts` — `RateLimitService` (login: máximo 5 falhas em janela de 15 min, bloqueio de 15 min por e-mail e IP; reset: cooldown de 60s, máx. 3 solicitações em 60 min).
  - `src/modules/auth/validators.ts` — Normalização e validação de CPF (dígitos verificadores), CEP (8 dígitos), telefone (10–13 dígitos), data de nascimento (> 1900 e < hoje UTC) e schemas Zod.
  - `src/lib/crypto/passwords.ts` — `scrypt` (64 bytes, salt 16 bytes) + `timingSafeEqual`, `generateOpaqueToken`, `sha256Hex`.
  - `src/lib/auth/require-session.ts` — `getServerSession`, `requirePageSession` (redireciona para `/login`), `requireApiSession` (HTTP 401).

---

### 2.2 Módulo `marketplaces` (`src/modules/marketplaces/`)

- **Propósito:** Conexão OAuth multi-loja de sellers com Mercado Livre, Shopee e TikTok Shop; armazenamento cifrado de tokens em repouso; renovação automática deduplicada; gerenciamento de apelidos, desconexão e sinalização de reautorização.
- **Arquivos principais:**
  - `src/modules/marketplaces/types.ts` — Tipos de canal (`MERCADO_LIVRE`, `SHOPEE`, `TIKTOK_SHOP`), status (`ACTIVE`, `SYNCING`, `REAUTH_REQUIRED`, `DISCONNECTED`), contratos `MarketplaceOAuthAdapter`, `MarketplaceRepository`, `MarketplaceSyncHook` e schemas Zod (`updateConnectionLabelSchema`, `disconnectConnectionSchema`).
  - `src/modules/marketplaces/oauth.service.ts` — `MarketplaceOAuthService` (`startConnect` exigindo `accessTier === "ACTIVE"`, state opaco com hash SHA-256 e TTL de 10 min, PKCE para Mercado Livre; `handleCallback` com bloqueio RN-06 contra loja ativa já vinculada a outro usuário).
  - `src/modules/marketplaces/connection.service.ts` — `MarketplaceConnectionService` (`getOverview`, `updateLabel`, `disconnect`) e `NoopMarketplaceSyncHook`.
  - `src/modules/marketplaces/token-manager.service.ts` — `MarketplaceTokenManager` (margem de renovação `REFRESH_MARGIN_MS = 5 min`, deduplicação `inFlightRefreshes`, controle otimista por `expectedUpdatedAt` para serverless, transição para `REAUTH_REQUIRED` em `MarketplaceTokenRevokedError`).
  - `src/modules/marketplaces/http-resilience.ts` — `fetchWithMarketplaceResilience` (timeout 10s, até 2 retries `[250ms, 750ms]` para 5xx/rede/timeout e respeito a `Retry-After` até 5s em HTTP 429).
  - `src/modules/marketplaces/adapters/` — `mercado-livre.adapter.ts`, `shopee.adapter.ts` (assinatura HMAC-SHA256), `tiktok-shop.adapter.ts` (assinatura HMAC-SHA256) e `registry.ts` (`ENABLE_ML`, `ENABLE_SHOPEE`, `ENABLE_TIKTOK_SHOP`).
  - `src/lib/crypto/tokens.ts` — Cifragem AES-256-GCM versionada (`v1:<iv>:<tag>:<cipher>`) e `hashOAuthState`.

---

### 2.3 Módulo `management` (`src/modules/management/`)

- **Propósito:** Catálogo de produtos próprios (`InternalProduct`) com variações multi-eixo e SKUs únicos, importação/atualização em massa via planilhas `.xlsx`/`.csv`, upload validado de imagens (Vercel Blob / armazenamento local) e construtor de anúncios multicanal (`CatalogListing`) compondo itens próprios (`OWN`) e de fornecedores (`DROPSHIPPING`), simples (1 item) ou kits (N itens).
- **Arquivos principais:**
  - `src/modules/management/types.ts` — Contratos, DTOs (`PublicInternalProductDto`, `PublicCatalogListingDto`), schemas Zod e helpers (`formatVariantLabel`, `sanitizeSpreadsheetTextCell`, `escapeFormulaCellForExport`).
  - `src/modules/management/product.service.ts` — `ProductService` (CRUD de produtos próprios, geração cartesiana de variações via `buildVariantsFromAxes`, unicidade case-insensitive de `internalSku` e `variantSku`, exclusão lógica `softDeleteProductAndUnlink` exigindo `confirmUnlink` se houver anúncios vinculados).
  - `src/modules/management/product-import.service.ts` — `ProductImportService` (`generateTemplate` em `.xlsx`/`.csv` com `ExcelJS`; `previewImport` com limite 5 MB, parsing localizado de decimais PT-BR, validação de produto pai x variação e detecção de duplicidade; `confirmImport` transacional com política de duplicidade e prevenção de CSV/Formula Injection).
  - `src/modules/management/listing.service.ts` — `ListingService` (criação/edição/exclusão de anúncios; suporte a itens `OWN` e `DROPSHIPPING`; cálculo automático de `costPrice`/`extraCost` total em kits; herança automática 1→N vs criação explícita; máximo de 8 imagens; estados `NOT_CONNECTED`/`CONNECTED` mockados e gancho `NoopListingPublicationHook`).
  - `src/lib/storage/object-storage.ts` & `image-validation.ts` — `ObjectStorageProvider` (pastas `"products"` e `"dropshipping"`), validação por magic bytes (JPG/PNG/WebP até 5 MB) e proteção anti-SSRF para URLs externas.

---

### 2.4 Módulo `dropshipping` (`src/modules/dropshipping/`)

- **Propósito:** Exposição do catálogo global de fabricantes (`SupplierProduct`), consulta individual detalhada (`/dropshipping/[id]` com galeria unificada de imagens e download no tamanho original), curadoria pessoal do seller em **"Meus Favoritos"** (`UserSavedCatalogItem`), integração com o construtor de anúncios do módulo `management` e definição de contratos de fronteira para pedidos futuros (`SupplierOrder*`).
- **Arquivos principais:**
  - `src/modules/dropshipping/types.ts` — DTOs (`PublicSupplierProductDto`, `PublicSupplierProductDetailDto`, `DropshippingCatalogPageDto`, `AvailableSupplierProductForListingDto`), contratos `DropshippingRepository`, `SupplierOrderFulfillmentBoundary` e schemas Zod de paginação/busca (`catalogQuerySchema`, `myListingsQuerySchema` com `pageSize = 10`).
  - `src/modules/dropshipping/catalog.service.ts` — `DropshippingCatalogService`:
    - `listCatalog`: listagem global com busca (`q`) por nome, fabricante ou SKU/variante, paginação e marcação `isSavedInMyListings` / `savedAt` por usuário.
    - `listMyListings`: listagem paginada (10/página) dos favoritos do usuário (`UserSavedCatalogItem`) com *clamping* de página para não retornar página vazia após remoção.
    - `addToMyListings` / `removeFromMyListings`: favoritar/desfavoritar produto ativo no catálogo.
    - `getProductDetail`: retorno completo do produto ativo para `/dropshipping/[id]` (`mainImageUrl`, `imageUrls`, `description`, dimensões, variações sem `imageUrl` próprio — imagens das variações unificadas em `imageUrls` após migration `0007`).
    - `listAvailableForListingBuilder`: fornece catálogo ativo para seleção no `ListingFormModal`.
  - `src/modules/dropshipping/catalog-seed.ts` — Seed idempotente do catálogo inicial de fabricantes (`ensureSeeded`).
  - `src/modules/dropshipping/prisma-dropshipping.repository.ts` — Consultas Prisma, paginação, controle de `active`, ordenação por `updatedAt`/`createdAt` e registro em `DropshippingAuditLog`.

---

## 3. Dicionário de Dados Resumido (`prisma/schema.prisma`)

> Em conformidade com `doc_level: "essencial"`, apresenta-se a visão consolidada das entidades persistidas (18 modelos e 6 enums em PostgreSQL).

### Enums
- `AccessTier`: `DEMO`, `ACTIVE`
- `MarketplaceChannel`: `MERCADO_LIVRE`, `SHOPEE`, `TIKTOK_SHOP`
- `MarketplaceConnectionStatus`: `ACTIVE`, `SYNCING`, `REAUTH_REQUIRED`, `DISCONNECTED`
- `CatalogListingStatus`: `NOT_CONNECTED`, `CONNECTED`
- `ManagementItemSource`: `OWN`, `DROPSHIPPING`
- `SupplierVariantAvailability`: `IN_STOCK`, `OUT_OF_STOCK`

### Entidades

| Modelo | Tabela | Módulo | Chave / Índices Principais | Papel no Sistema |
| :--- | :--- | :--- | :--- | :--- |
| `User` | `users` | `auth` | `id` (UUID), `email` (unique), `google_sub` (unique), `cpf` (unique) | Conta de usuário, credenciais locais/Google, tier (`DEMO`/`ACTIVE`) e perfil completo |
| `Session` | `sessions` | `auth` | `id`, `token_hash` (unique), `[user_id]` | Sessões HTTP opacas com expiração e last_seen |
| `PasswordResetToken` | `password_reset_tokens` | `auth` | `id`, `token_hash` (unique), `[user_id]` | Tokens de uso único com `used_at` e `expires_at` (30 min) |
| `RateLimitBucket` | `rate_limit_buckets` | `auth` | `key` (PK) | Contadores de falha de login por e-mail/IP |
| `PasswordResetQuota` | `password_reset_quotas` | `auth` | `email_hash` (PK) | Cooldown (60s) e janela (3 req/h) para reset |
| `AuthAuditLog` | `auth_audit_logs` | `auth` | `id`, `[user_id, created_at]` | Auditoria de autenticação, reset, Google e perfil |
| `MarketplaceConnection` | `marketplace_connections` | `marketplaces` | `id`, unique `[user_id, marketplace, external_seller_id]` | Lojas conectadas por usuário com tokens cifrados AES-256-GCM |
| `MarketplaceOAuthState` | `marketplace_oauth_states` | `marketplaces` | `id`, `state_hash` (unique), `[user_id, marketplace]` | State OAuth PKCE de uso único (10 min) |
| `MarketplaceAuditLog` | `marketplace_audit_logs` | `marketplaces` | `id`, `[user_id, created_at]` | Auditoria de OAuth, refresh, conflito e desconexão |
| `InternalProduct` | `internal_products` | `management` | `id`, `[user_id, deleted_at]`, `[user_id, internal_sku]` | Produto próprio do seller com custo, NCM, dimensões e soft-delete |
| `ProductVariant` | `product_variants` | `management` | `id`, `[product_id]` | Variações de produto próprio (`variant_sku`, `attributes` JSON) |
| `CatalogListing` | `catalog_listings` | `management` | `id`, `[user_id, deleted_at]`, `[user_id, marketplace_sku]` | Anúncio multicanal (`images` max 8, status, target_channel) |
| `CatalogListingItem` | `catalog_listing_items` | `management` | `id`, `[listing_id]`, `[product_id]`, `[supplier_product_id]` | Composição 1..N do anúncio (`source_type`: `OWN` \| `DROPSHIPPING`) |
| `ManagementAuditLog` | `management_audit_logs` | `management` | `id`, `[user_id, created_at]` | Auditoria de produtos, planilhas e anúncios |
| `SupplierProduct` | `supplier_products` | `dropshipping` | `id`, `supplier_sku` (unique), `active` | Produto global do catálogo de fabricantes (`main_image_url`, `image_urls`, `description`, `base_cost_price`) |
| `SupplierVariantInventory` | `supplier_variant_inventory` | `dropshipping` | `id`, `variant_sku` (unique), `[supplier_product_id]` | Estoque por variação do fabricante (sem `image_url` próprio desde `0007`) |
| `UserSavedCatalogItem` | `user_saved_catalog_items` | `dropshipping` | `id`, unique `[user_id, supplier_product_id]` | Lista pessoal "Meus Favoritos" do usuário |
| `DropshippingAuditLog` | `dropshipping_audit_logs` | `dropshipping` | `id`, `[user_id, created_at]` | Auditoria de catálogo, favoritos e visualizações |

---

## 4. Fluxos de Controle Principais (Formato Texto)

### Fluxo A — Autenticação e Sessão Deslizante (`auth`)
```text
[Login/Cadastro] -> valida Zod -> check RateLimitBucket (5 falhas / 15m)
  ├─ Credenciais válidas / Google OAuth OK
  │    -> cria Session (token SHA-256, cookie httpOnly, TTL 30d)
  │    -> grava AuthAuditLog
  └─ Falha de senha
       -> incrementa RateLimitBucket (bloqueia 15m se > 5) -> HTTP 401/429
[Qualquer rota protegida] -> requirePageSession / requireApiSession
  -> valida tokenHash -> se idade > 1h, renova expiresAt (+30d)
```

### Fluxo B — Conexão OAuth e Refresh de Marketplace (`marketplaces`)
```text
[Conectar Loja] -> exige accessTier === "ACTIVE" (senão HTTP 403 SUBSCRIPTION_REQUIRED)
  -> gera state (hash SHA-256, TTL 10m) + PKCE (ML) -> redireciona para OAuth externo
[Callback OAuth] -> consome state único -> troca code -> busca perfil do seller
  -> verifica RN-06 (mesma loja ativa em outro userId -> HTTP 409 CONFLICT_BLOCKED)
  -> cifra tokens (AES-256-GCM v1) -> upsert MarketplaceConnection (ACTIVE)
[Uso de Token] -> MarketplaceTokenManager.getValidAccessToken
  -> se falta <= 5m -> deduplica via inFlightRefreshes -> refresh + optimistic lock (updatedAt)
  -> se revogado -> marca REAUTH_REQUIRED e exige reconexão
```

### Fluxo C — Produtos Próprios, Importação e Anúncios (`management`)
```text
[Produto Próprio] -> define SKU + custo + opcionalmente eixos de variação
  -> gera combinações (buildVariantsFromAxes) -> valida unicidade de SKUs ativos do usuário
  -> persistência + soft-delete (exige confirmUnlink se linkedListingsCount > 0)
[Importação Planilha] -> previewImport (.xlsx/.csv <= 5MB, sanitiza fórmulas, identifica novos/existentes)
  -> confirmImport (aplica política SKIP/UPDATE em transação)
[Anúncio] -> seleciona 1..N itens (OWN e/ou DROPSHIPPING) -> calcula custo agregado/kit
  -> se herança 1-para-1, preenche SKU/título/imagem quando omitidos -> salva até 8 imagens
```

### Fluxo D — Catálogo Dropshipping, Detalhes e Favoritos (`dropshipping`)
```text
[/dropshipping] -> Tabs "Catálogo Geral" | "Meus Favoritos" (10/página)
  ├─ Card: clique em imagem/título/"Ver detalhes" -> navega mesma aba para /dropshipping/[id]
  ├─ Card/Detalhe: clique no Coração -> POST/DELETE /api/dropshipping/my-listings (toggle favorito)
  └─ Card/Detalhe: clique em "Adicionar aos anúncios" -> redireciona para /gerenciamento/anuncios?dropshippingProductId=<id>
[/dropshipping/[id]] -> exibe ProductImageCarousel (galeria unificada + download original em blob)
  -> exibe variações sem imagem exclusiva, descrição completa e especificações
```
