# Handoff de Sessão — Projeto milhaum

> Passagem de serviço consolidada em 2026-12-16T16:02:00-03:00 para retomada em sessão futura.

---

## 1. Estado Atual do Projeto

- **Workspace:** `c:\Users\hstrg\projetos\milhaum` (branch `main`, remoto `origin` `https://github.com/contatomilhaum/milhaum-drop.git`, deploy Vercel ativo).
- **Pipeline `/reversa-new` (modo `guiado`):** **Concluído** (`stage: "done"`).
- **Organização das specs:** `granularity = "use-case"`, `layout = "feature-folder"`, `doc_level = "essencial"`, `doc_language = "Português"`.
- **Features concluídas e convergidas (`/reversa-sync`):**
  1. **`001-user-authentication`:** Concluída (`33/33` ações `[X]`), migração `0001_init_user_authentication`.
  2. **`002-marketplace-connections`:** Concluída (`33/33` ações `[X]`), migração `0002_marketplace_connections`.
  3. **`003-product-listing-management`:** Concluída (`50/50` ações `[X]`), migrações `0003`, `0004` e `0005`.
  4. **`004-dropshipping-catalog` + Emenda `E001`:** Concluída (`27/27` + emenda), migração `0006_dropshipping_catalog`.
  5. **`005-dropshipping-product-detail`:** Concluída (`20/20` ações `[X]`), migração `0007_dropshipping_unified_gallery`.
- **Re-extração completa `/reversa` (2026-12-16):** **Concluída** (`phase: "concluido"`, `completed: ["reconhecimento", "escavacao", "interpretacao", "geracao", "revisao"]`). Todos os 5 adendos (`_reversa_sdd/addenda/001..005.md`) foram marcados como `Superado pela re-extração de 2026-12-16.` e a verificação de regressão + triagem humana (`Opção 1`) foi concluída com **0 regressões vermelhas** e **0 pendências amarelas**.
- **Banco de dados e testes:** Migrações `0001` a `0007` em `prisma/migrations/` (aplicadas no PostgreSQL **Neon** na entrega `005`). Última verificação na suíte: `npm.cmd run typecheck` (0 erros) e `npm.cmd test` (`18` arquivos, `56` testes aprovados).
- **Armazenamento de imagens:** `ObjectStorageProvider` com **Vercel Blob** em produção (`products/` e `dropshipping/` via `BLOB_READ_WRITE_TOKEN`) e `LocalDiskStorageProvider` em dev/test (`public/uploads/`, incluindo 11 imagens de seed em `public/uploads/dropshipping/samples/`).
- **Política de edição (`.reversa/reversa-config.json`):** `allowLegacyEdits: true` com `allowedPaths: ["src/**", "prisma/**", "public/**", "tests/**", "package.json", "package-lock.json", "tsconfig.json", "next.config.*", "postcss.config.*", "tailwind.config.*", "vitest.config.*", ".env.example", ".gitignore", "next-env.d.ts"]`.
- **Próximos itens do MVP:** `sales-abc-orders` (`Vendas > Meus Pedidos` e `Curva ABC`) e `analytics-dashboard` (`Dashboard Analítico`), além das integrações reais (`NoopMarketplaceSyncHook` e `NoopListingPublicationHook`).

---

## 2. Decisões Consolidadas

1. **Arquitetura:** Aplicação **Web Responsiva + PWA** (`Next.js 15.5.4` App Router, `React 19.1.1`, `TypeScript 5.9.2`, `Tailwind CSS 4.1.13`), **PostgreSQL (Neon) + Prisma ORM (`6.16.2`)**, **Zod**, **ExcelJS**, **Resend API**, **Vercel Blob REST API** e **Vitest (`3.2.4`)**.
2. **Autenticação e Perfil (`001`):** Novos usuários iniciam com `accessTier = "DEMO"`; sessão opaca de 30 dias em cookie `HttpOnly` (`milhaum_session`) com sliding refresh a cada 1h; rate limit 5 falhas/15 min; recuperação de senha (30 min, 3 req/h, cooldown 60s) sem criar senha local para contas Google-only; `CompletarPerfil` exige CPF único válido, telefone, nascimento e endereço completo.
3. **Marketplaces (`002`):** OAuth 2.0 por loja para **Mercado Livre** (PKCE S256), **Shopee** (HMAC-SHA256) e **TikTok Shop** (HMAC-SHA256) em `/configuracoes/integracoes`; exige `accessTier = "ACTIVE"` (`403 SUBSCRIPTION_REQUIRED` para `DEMO`); trava de loja ativa exclusiva (`RN-06` / `409 STORE_ALREADY_CONNECTED`); tokens em repouso `AES-256-GCM`; refresh deduplicado + lock otimista; gancho `NoopMarketplaceSyncHook`.
4. **Gerenciamento (`003`):**
   - **Produtos (`/gerenciamento/produtos`):** CRUD + variações (`ProductVariant` com `buildVariantsFromAxes`), SKUs únicos ativos (soft-delete com `confirmUnlink` se vinculado a anúncios) e importação `.xlsx`/`.csv` até 5 MB (`UPSERT`/`SKIP`, proteção Formula Injection, upload magic bytes + anti-SSRF).
   - **Anúncios (`/gerenciamento/anuncios`):** Composição híbrida `1..N` (`OWN` e/ou `DROPSHIPPING`), herança para 1 item e soma ponderada automática em kits, galeria de até 8 imagens e status direto `NOT_CONNECTED` / `CONNECTED` via `setConnectionStatus` (`NoopListingPublicationHook`).
5. **Dropshipping (`004`, `E001`, `005`):**
   - **Catálogo e Favoritos (`/dropshipping`):** Base própria PostgreSQL + mídia isolada na pasta `dropshipping/` (Vercel Blob no MVP, futura migração para Cloudflare R2 em escala). Lista pessoal renomeada para **`Meus Favoritos`** (10 itens/página com clamping ao remover via `RemoverAnuncioModal`).
   - **Ações no Card e Detalhes:** Sem botão `"Criar Pedido"` no catálogo; botão principal **`Adicionar aos anúncios`** redireciona para `/gerenciamento/anuncios?dropshippingProductId=<id>`, e botão secundário em **coração** alterna `Meus Favoritos`.
   - **Página Individual (`/dropshipping/[id]`):** Abre na mesma aba com botão `← Voltar para Catálogo`, carrossel `ProductImageCarousel` com download de imagem(ns) em tamanho original, descrição completa, ficha técnica/embalagem e variações sem `imageUrl` exclusivo (todas as imagens unificadas em `SupplierProduct.mainImageUrl` e `imageUrls` na migração `0007`).
   - **Fronteira futura:** Contratos `SupplierOrder*` e `SupplierOrderFulfillmentBoundary` preparados em `src/modules/dropshipping/types.ts` para o módulo `Vendas > Meus Pedidos`.

---

## 3. Artefatos Produzidos pela Re-extração (`/reversa`)

### 3.1 Documentação Estrutural e Revisão (`_reversa_sdd/`)
- **Inventário e Código:** `_reversa_sdd/inventory.md`, `_reversa_sdd/dependencies.md`, `_reversa_sdd/code-analysis.md`, `.reversa/context/surface.json`, `.reversa/context/modules.json`.
- **Domínio e Arquitetura:** `_reversa_sdd/domain.md`, `_reversa_sdd/state-machines.md`, `_reversa_sdd/architecture.md`, `_reversa_sdd/c4-context.md`.
- **Revisão e Confiança:** `_reversa_sdd/confidence-report.md` (**96,8%** — 206 🟢, 6 🟡, 4 🔴), `_reversa_sdd/gaps.md`, `_reversa_sdd/questions.md`.
- **Units SDD (`granularity = "use-case"`, `requirements.md` + `design.md` + `tasks.md` cada):**
  - `_reversa_sdd/autenticacao-e-sessao/`
  - `_reversa_sdd/recuperacao-de-senha-e-perfil/`
  - `_reversa_sdd/conexao-de-marketplaces/`
  - `_reversa_sdd/gestao-de-produtos-proprios/`
  - `_reversa_sdd/construtor-de-anuncios/`
  - `_reversa_sdd/catalogo-e-favoritos-dropshipping/`

### 3.2 Regressão e Adendos
- **Adendos históricos (todos superados pela re-extração de 2026-12-16):** `_reversa_sdd/addenda/001..005.md`.
- **Watch lists atualizadas e triadas:** `_reversa_forward/001..005/regression-watch.md` (0 🔴 vermelhos, 0 🟡 amarelos abertos após triagem `Opção 1`).

---

## 4. Lacunas e Próximas Decisões (`_reversa_sdd/questions.md`)

1. **Billing / Ativação (`DEMO` → `ACTIVE`):** Definir gateway/fluxo para promover contas de demonstração para assinatura ativa.
2. **Sincronização pós-OAuth (`NoopMarketplaceSyncHook`):** Definir se a carga inicial de pedidos/anúncios será síncrona ou via fila assíncrona.
3. **Publicação real (`NoopListingPublicationHook`):** Definir mapeamento de categorias/atributos por canal ao publicar `CatalogListing`.
4. **Módulos restantes (`sales-abc-orders` e `analytics-dashboard`) + R2:** Definir prioridade de entrega entre `Vendas > Meus Pedidos / Curva ABC`, `Dashboard Analítico` e migração de mídia de `dropshipping/` para Cloudflare R2.

---

## 5. Como Retomar na Próxima Sessão

1. Leia `.reversa/state.json`, `_reversa_sdd/architecture.md`, `_reversa_sdd/domain.md` e `_reversa_sdd/questions.md`.
2. Caso ainda não tenha feito `git push origin main` após o commit local desta sessão, envie as alterações para acionar o deploy na Vercel (as migrações `0006` e `0007` já estão no schema Neon).
3. Para implementar os módulos restantes (`sales-abc-orders` ou `analytics-dashboard`), execute `/reversa-forward` (ou `/reversa-forward-autonomous`); para gerar o mini-site visual da documentação extraída, execute `/reversa-docs`.
4. **Dica Windows/PowerShell:** utilize `npm.cmd`, `npx.cmd` e `;` no lugar de `&&`.
