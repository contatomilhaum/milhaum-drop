# Arquitetura do Sistema — `milhaum`

> Gerado pelo **Arquiteto** (`/reversa`, nível `essencial`). Consolida visão arquitetural, contexto C4 resumido, ERD completo (embutido conforme `doc_level: "essencial"`), integrações e dívidas técnicas.

---

## 1. Stack Tecnológica e Topologia

- **Runtime e Framework:** Next.js `^15.5.4` (App Router, Server Components + Route Handlers REST), React `^19.1.1`, TypeScript `^5.9.2`. 🟢 CONFIRMADO
- **Estilização:** Tailwind CSS `^4.1.13`. 🟢 CONFIRMADO
- **Persistência:** Prisma `^6.16.2` (`@prisma/client`) conectado ao PostgreSQL (Neon), com migrations versionadas (`0001` a `0007`). 🟢 CONFIRMADO
- **Validação e Documentos:** Zod `^3.25.76` (contratos de entrada e variáveis de ambiente) e ExcelJS `^4.4.0` (geração/leitura de planilhas `.xlsx` e parse CSV próprio). 🟢 CONFIRMADO
- **Testes:** Vitest `^3.2.4` (`18` arquivos de teste unitário/integração em memória). 🟢 CONFIRMADO

### Arquitetura Interna (Monólito Modular)
1. **Camada de Apresentação (`src/app/` + `src/components/`):** Páginas Server Component protegidas por `requireShellSession()` + Client Components interativos (`AppShell`, formulários e modais) e Route Handlers em `src/app/api/**` retornando envelopes padronizados via `toErrorResponse`.
2. **Camada de Domínio (`src/modules/`):** Quatro módulos isolados (`auth`, `marketplaces`, `management`, `dropshipping`), cada um montado por factory (`create*Module()`) com injeção de repositório (`Prisma*Repository`) e serviços puros testáveis sem banco real.
3. **Camada Transversal (`src/lib/`):** Segurança criptográfica (`scrypt`, `AES-256-GCM`, `SHA-256`), controle de sessão, storage de imagens com fallback dev/prod e envio de e-mail.

Ver diagrama C4 Contexto detalhado em [c4-context.md](file:///c:/Users/hstrg/projetos/milhaum/_reversa_sdd/c4-context.md).

---

## 2. Diagrama Entidade-Relacionamento (ERD Embutido)

```mermaid
erDiagram
    User ||--o{ Session : "possui"
    User ||--o{ PasswordResetToken : "solicita"
    User ||--o{ AuthAuditLog : "gera"
    User ||--o{ MarketplaceConnection : "conecta"
    User ||--o{ MarketplaceOAuthState : "inicia"
    User ||--o{ MarketplaceAuditLog : "gera"
    User ||--o{ InternalProduct : "cadastra"
    User ||--o{ CatalogListing : "cria"
    User ||--o{ ManagementAuditLog : "gera"
    User ||--o{ UserSavedCatalogItem : "favorita"
    User ||--o{ DropshippingAuditLog : "gera"

    InternalProduct ||--o{ ProductVariant : "possui"
    InternalProduct ||--o{ CatalogListingItem : "compoe (OWN)"
    ProductVariant ||--o{ CatalogListingItem : "selecionada em"

    CatalogListing ||--|{ CatalogListingItem : "contem (1..N)"

    SupplierProduct ||--o{ SupplierVariantInventory : "possui"
    SupplierProduct ||--o{ UserSavedCatalogItem : "salvo em Meus Favoritos"
    SupplierProduct ||--o{ CatalogListingItem : "compoe (DROPSHIPPING)"
    SupplierVariantInventory ||--o{ CatalogListingItem : "selecionada em"
```

### Observações Estruturais do Modelo de Dados
- **Polimorfismo de Origem em Anúncios (`CatalogListingItem`):** Cada item do anúncio discrimina `sourceType` (`OWN` vs `DROPSHIPPING`), referenciando `(productId, variantId)` ou `(supplierProductId, supplierVariantId)`. 🟢 CONFIRMADO
- **Catálogo Global vs. Dados por Seller:** `SupplierProduct` e `SupplierVariantInventory` são globais; o vínculo com o seller ocorre por `UserSavedCatalogItem` (curadoria "Meus Favoritos") e `CatalogListingItem` (anúncios criados). 🟢 CONFIRMADO
- **Galeria Unificada em Dropshipping (Migration `0007`):** Imagens de variação anteriormente separadas foram consolidadas em `SupplierProduct.imageUrls` (junto de `mainImageUrl`), removendo `imageUrl` de `SupplierVariantInventory`. 🟢 CONFIRMADO

---

## 3. Integrações Externas e Resiliência

| Integração | Mecanismo de Segurança | Resiliência / Limites | Estado |
| :--- | :--- | :--- | :---: |
| **Mercado Livre / Shopee / TikTok** | Tokens cifrados em repouso (`AES-256-GCM` v1), state OAuth `SHA-256` (10 min), assinatura HMAC-SHA256 | Timeout 10s, 2 retries (`250ms`, `750ms`), respeito a `Retry-After` <= 5s, refresh deduplicado | 🟢 CONFIRMADO |
| **Google OAuth** | PKCE `S256` + validação `emailVerified` | Timeout 10s; fallback de erro orienta login por e-mail/senha | 🟢 CONFIRMADO |
| **Resend (E-mail)** | `idempotencyKey` por minuto + cota 60s/3 por hora | Falha silenciosa ou logável dependendo de `RESEND_API_KEY` | 🟢 CONFIRMADO |
| **Vercel Blob** | Validação por magic bytes (JPG/PNG/WebP <= 5 MB), anti-SSRF em URLs | Timeout 15s; `LocalDiskStorageProvider` em dev/test | 🟢 CONFIRMADO |

---

## 4. Dívidas Técnicas e Pontos de Atenção

1. **Hooks `Noop` de Publicação e Sincronização:** `NoopMarketplaceSyncHook` e `NoopListingPublicationHook` ainda são placeholders; publicar anúncios e sincronizar pedidos exigirá adaptadores reais por marketplace e fila/job assíncrono para respeitar timeouts serverless. 🟢 CONFIRMADO
2. **Módulos de Vendas e Analítico em Placeholder:** As rotas `/vendas`, `/vendas/curva-abc` e `/analitico` ainda não possuem backend implementado, apesar dos contratos de fronteira `SupplierOrder*` já definidos em `src/modules/dropshipping/types.ts`. 🟢 CONFIRMADO
3. **Ausência de Testes E2E de Browser / UI:** Os 18 arquivos de teste atuais cobrem serviços de domínio com repositórios em memória e rotas/criptografia; fluxos completos com Prisma real e componentes React não possuem suíte automatizada E2E. 🟢 CONFIRMADO
4. **Crescimento de Mídia (Blob → Cloudflare R2):** O armazenamento atual de dropshipping usa Vercel Blob na pasta `dropshipping/`; migração planejada para Cloudflare R2 em escala exigirá novo `ObjectStorageProvider` e script de migração de URLs. 🟡 INFERIDO
5. **Reconstrução de Rate Limiting em Banco Relacional:** `RateLimitBucket` usa consultas/upserts por requisição em PostgreSQL em vez de store em memória distribuída (Redis), suficiente no MVP mas sujeito a contenção sob alta carga. 🟡 INFERIDO
