# Handoff de Sessão — Projeto milhaum

> Passagem de serviço consolidada em 2026-12-22T15:14:41-03:00 para retomada em sessão futura.

---

## 1. Estado Atual do Projeto

- **Workspace:** `c:\Users\hstrg\projetos\milhaum` (branch `main`, remoto `origin` `https://github.com/contatomilhaum/milhaum-drop.git`, deploy Vercel ativo em `https://milhaum.vercel.app/`).
- **Pipeline `/reversa-new` (modo `guiado`):** **Concluído** (`stage: "done"`).
- **Organização das specs:** `granularity = "use-case"`, `layout = "feature-folder"`, `doc_level = "essencial"`, `doc_language = "Português"`.
- **Features concluídas e convergidas (`/reversa-sync`):**
  1. **`001-user-authentication`:** Concluída (`33/33` ações `[X]`), migração `0001_init_user_authentication`.
  2. **`002-marketplace-connections`:** Concluída (`33/33` ações `[X]`), migração `0002_marketplace_connections`.
  3. **`003-product-listing-management`:** Concluída (`50/50` ações `[X]`), migrações `0003`, `0004` e `0005`.
  4. **`004-dropshipping-catalog` + Emenda `E001`:** Concluída (`27/27` + emenda), migração `0006_dropshipping_catalog`.
  5. **`005-dropshipping-product-detail`:** Concluída (`20/20` ações `[X]`), migração `0007_dropshipping_unified_gallery`.
  6. **`006-sales-abc-orders`:** Concluída (`28/28` ações `[X]`), migração `0008_sales_abc_orders`, adendo vigente em `_reversa_sdd/addenda/006-sales-abc-orders.md`.
  7. **`007-sales-manual-variants-and-supplier-pix`:** Concluída, convergida e publicada em `main` (commits `4656152`, `d7eb0ab`), migração `0009_supplier_order_pix_and_docs`, adendo vigente em `_reversa_sdd/addenda/007-sales-manual-variants-and-supplier-pix.md`.
  8. **`008-analytics-dashboard`:** Concluída (`23/23` ações `[X]`), convergida e publicada em `main` (commits `a3a178d`, `f6f869e`), migração `0010_analytics_indexes_and_audit` **aplicada no Neon**, adendo vigente em `_reversa_sdd/addenda/008-analytics-dashboard.md`; exportação `.xlsx`/`.csv` validada funcionando em produção.
- **Mercado Livre em Produção (2026-12-17):** Aplicação **aprovada no Mercado Livre DevCenter**; variáveis (`ENABLE_ML="true"`, `ML_CLIENT_ID`, `ML_CLIENT_SECRET`, `APP_URL="https://milhaum.vercel.app"`, `MARKETPLACE_ENCRYPTION_KEY`) e Redirect URI (`https://milhaum.vercel.app/api/marketplaces/mercado-livre/callback`) configuradas na **Vercel** e **validadas funcionando em produção**.
- **Re-extração completa `/reversa` (2026-12-16):** **Concluída** (`phase: "concluido"`, `completed: ["reconhecimento", "escavacao", "interpretacao", "geracao", "revisao"]`). Os adendos `001..005.md` foram marcados como `Superado pela re-extração de 2026-12-16.`, e `006..008.md` seguem vigentes sobre a extração.
- **Banco de dados:** `10` migrações (`0001` a `0010`) presentes em `prisma/migrations/` e aplicadas no Neon (`Database schema is up to date!`).
- **Armazenamento de imagens e documentos:** `ObjectStorageProvider` com **Vercel Blob** em produção (`products/`, `dropshipping/` e comprovantes/etiquetas de fornecedor via `BLOB_READ_WRITE_TOKEN`) e `LocalDiskStorageProvider` em dev/test (`public/uploads/`, incluindo 11 imagens de seed em `public/uploads/dropshipping/samples/`).
- **Política de edição (`.reversa/reversa-config.json`):** `allowLegacyEdits: true` com `allowedPaths: ["src/**", "prisma/**", "public/**", "tests/**", "package.json", "package-lock.json", "tsconfig.json", "next.config.*", "postcss.config.*", "tailwind.config.*", "vitest.config.*", ".env.example", ".gitignore", "next-env.d.ts"]`.
- **Estado de validação:** `typecheck` limpo, suíte Vitest **`25/25` arquivos (`86/86` testes)** verde e `next build` aprovado (`39/39` rotas geradas).
- **Próximos itens:** implementação real de sincronização/publicação/pedidos e webhooks na API do **Mercado Livre** (`NoopMarketplaceSyncHook`, `MarketplaceOrderSyncPort` e `NoopListingPublicationHook`, já destravada pela aprovação oficial), credenciamento de **Shopee** e **TikTok Shop**, fluxo de ativação/billing (`DEMO` → `ACTIVE`) e avaliação de migração de mídia para Cloudflare R2.

---

## 2. Decisões Consolidadas

1. **Arquitetura:** Aplicação **Web Responsiva + PWA** (`Next.js 15.5.x` App Router, `React 19.1.1`, `TypeScript 5.9.2`, `Tailwind CSS 4.1.13`), **PostgreSQL (Neon) + Prisma ORM (`6.16.2` / client `6.19.3`)**, **Zod**, **ExcelJS**, **QRCode**, **Resend API**, **Vercel Blob REST API** e **Vitest (`3.2.x`)**.
2. **Autenticação e Perfil (`001`):** Novos usuários iniciam com `accessTier = "DEMO"`; sessão opaca de 30 dias em cookie `HttpOnly` (`milhaum_session`) com sliding refresh a cada 1h; rate limit 5 falhas/15 min; recuperação de senha (30 min, 3 req/h, cooldown 60s) sem criar senha local para contas Google-only; `CompletarPerfil` exige CPF único válido, telefone, nascimento e endereço completo.
3. **Marketplaces (`002`):** OAuth 2.0 por loja para **Mercado Livre** (PKCE S256 — **aprovado e validado em produção na Vercel**), **Shopee** (HMAC-SHA256) e **TikTok Shop** (HMAC-SHA256) em `/configuracoes/integracoes`; exige `accessTier = "ACTIVE"` (`403 SUBSCRIPTION_REQUIRED` para `DEMO`); trava de loja ativa exclusiva (`RN-06` / `409 STORE_ALREADY_CONNECTED`); tokens em repouso `AES-256-GCM`; refresh deduplicado + lock otimista; gancho `NoopMarketplaceSyncHook`.
4. **Gerenciamento (`003`):**
   - **Produtos (`/gerenciamento/produtos`):** CRUD + variações (`ProductVariant` com `buildVariantsFromAxes`), SKUs únicos ativos (soft-delete com `confirmUnlink` se vinculado a anúncios) e importação `.xlsx`/`.csv` até 5 MB (`UPSERT`/`SKIP`, proteção Formula Injection, upload magic bytes + anti-SSRF).
   - **Anúncios (`/gerenciamento/anuncios`):** Composição híbrida `1..N` (`OWN` e/ou `DROPSHIPPING`), herança para 1 item e soma ponderada automática em kits, galeria de até 8 imagens e status direto `NOT_CONNECTED` / `CONNECTED` via `setConnectionStatus` (`NoopListingPublicationHook`).
5. **Dropshipping (`004`, `E001`, `005`):**
   - **Catálogo e Favoritos (`/dropshipping`):** Base própria PostgreSQL + mídia isolada na pasta `dropshipping/` (Vercel Blob no MVP, futura migração para Cloudflare R2 em escala). Lista pessoal **`Meus Favoritos`** (10 itens/página com clamping ao remover via `RemoverAnuncioModal`).
   - **Ações no Card e Detalhes:** Sem botão `"Criar Pedido"` no catálogo; botão principal **`Adicionar aos anúncios`** redireciona para `/gerenciamento/anuncios?dropshippingProductId=<id>`, e botão secundário em **coração** alterna `Meus Favoritos`.
   - **Página Individual (`/dropshipping/[id]`):** Abre na mesma aba com botão `← Voltar para Catálogo`, carrossel `ProductImageCarousel` com download de imagem(ns) em tamanho original, descrição completa, ficha técnica/embalagem e galeria unificada na migração `0007`.
6. **Vendas, Curva ABC, Venda Manual e PIX ao Fabricante (`006`, `007`):**
   - **Vendas (`/vendas` e `/vendas/curva-abc`):** Listagem paginada de pedidos com cálculo financeiro em centavos, custos eventuais, alíquota de imposto por conta com *fallback* global, classificação `Curva ABC` (`A`/`B`/`C`/`Z`) e despacho ao fabricante com travas `ACTIVE` + `CompletarPerfil` (`CPF`) e reserva atômica de estoque.
   - **Venda Manual (`006`, `007`):** Disponível para anúncios `NOT_CONNECTED` em `/gerenciamento/anuncios`, selecionando variações/quantidades vendidas; geração de QR Code PIX + Copia e Cola por marca (`supplier_brand_pix_keys`), upload de comprovante/etiqueta (`PDF`, `PNG`, `JPG`, `WebP` até 5 MB) ou envio via WhatsApp (sem formulário de endereço — dados conforme etiqueta de despacho).
7. **Analítico (`008`):**
   - **Navegação (`AppShell`):** Grupo `Analítico` expandido com 4 sublinks no padrão de `Vendas > Curva ABC`: **`Visão Geral`** (`/analitico`), **`Resumo Financeiro`** (`/analitico/resumo-financeiro`), **`Desempenho por Anúncio`** (`/analitico/desempenho-anuncios`) e **`Desempenho por Produto`** (`/analitico/desempenho-produtos`).
   - **Regras e arquitetura (`src/modules/analytics/`):** Consultas agregadas diretas sobre `sales_orders` e `sales_order_items` com 4 índices compostos analíticos e tabela `analytics_audit_logs` (migração `0010`); agrupamento temporal em **`America/Sao_Paulo` (BRT)** sem alterar `resolvePeriodRange` UTC de `sales`; inclusão integral de pedidos `MARKETPLACE` + `MANUAL` e produtos `OWN` + `DROPSHIPPING` separados apenas por filtros (`"Venda Manual"`, `"Produtos Internos"`, `"Dropshipping"`); período padrão **`Últimos 7 dias`** em **Visão Geral**; gráficos em SVG responsivo nativo em React 19 (zoom/reset e tooltip touch/hover com 6 indicadores); modo de privacidade (botão olho) persistido em `sessionStorage`.
   - **Exportação segura (`.xlsx` e `.csv`):** Em **Desempenho por Produto**, com escolha de formato, limite de `5.000` linhas, timeout `15 s`, proteção contra CSV Formula Injection, sem dados pessoais de compradores, rota `force-dynamic` com `Content-Length`/`nosniff`, `revokeObjectURL` adiado (`1,5 s`) e auditoria em `try/catch` para nunca bloquear o download.

---

## 3. Artefatos Produzidos pela Re-extração (`/reversa`) e Adendos Vigentes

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
- **Adendos históricos (superados pela re-extração de 2026-12-16):** `_reversa_sdd/addenda/001..005.md`.
- **Adendos vigentes pós re-extração:** `_reversa_sdd/addenda/006-sales-abc-orders.md`, `_reversa_sdd/addenda/007-sales-manual-variants-and-supplier-pix.md` e `_reversa_sdd/addenda/008-analytics-dashboard.md`.
- **Watch lists atualizadas:** `_reversa_forward/001..005/regression-watch.md` (triados) e `_reversa_forward/006..008/regression-watch.md` (`006`/`007`: `W001`–`W004`; `008`: `W001`–`W003`).

---

## 4. Lacunas e Próximas Decisões (`_reversa_sdd/questions.md`)

1. **Sincronização pós-OAuth e Publicação Real no Mercado Livre (`NoopMarketplaceSyncHook`, `MarketplaceOrderSyncPort`, `NoopListingPublicationHook`):** Com o app do Mercado Livre já aprovado e conectado em produção, implementar a sincronização real de pedidos/anúncios, publicação de `CatalogListing` e webhooks.
2. **Billing / Ativação (`DEMO` → `ACTIVE`):** Definir gateway/fluxo para promover contas de demonstração para assinatura ativa.
3. **Credenciamento Shopee e TikTok Shop:** Solicitar aprovação e configurar chaves de parceiro na Vercel (`ENABLE_SHOPEE`, `ENABLE_TIKTOK_SHOP`).
4. **Cloudflare R2:** Avaliar futura migração de mídia de `dropshipping/` do Vercel Blob para Cloudflare R2 em escala.

---

## 5. Como Retomar na Próxima Sessão

1. Leia `.reversa/state.json`, `_reversa_sdd/architecture.md`, `_reversa_sdd/domain.md`, `_reversa_sdd/addenda/006-sales-abc-orders.md`, `_reversa_sdd/addenda/007-sales-manual-variants-and-supplier-pix.md`, `_reversa_sdd/addenda/008-analytics-dashboard.md` e `_reversa_sdd/questions.md`.
2. Todas as 4 frentes originais do MVP (**Vendas**, **Analítico**, **Gerenciamento** e **Dropshipping**) estão entregues, migradas no Neon (`0001`–`0010`) e publicadas em `main` (último commit de código: `f6f869e`).
3. Para iniciar a próxima evolução (recomendado: integração real com a API do **Mercado Livre** para sincronização de pedidos/anúncios, publicação e webhooks), execute `/reversa-forward` (ou `/reversa-requirements <descrição>`). Caso deseje consolidar os adendos `006`–`008` numa nova extração completa, execute `/reversa`.
4. **Dica Windows/PowerShell:** utilize `npm.cmd`, `npx.cmd` e `;` (ou `; if ($?) { ... }`) no lugar de `&&`.
