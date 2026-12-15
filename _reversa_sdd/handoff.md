# Handoff de Sessão — Projeto milhaum

> Passagem de serviço consolidada em 2026-12-15T17:22:00-03:00 para retomada em sessão futura.

---

## 1. Estado Atual do Projeto

- **Workspace:** `c:\Users\hstrg\projetos\milhaum` (branch `main`, sincronizado com `origin/main` `https://github.com/contatomilhaum/milhaum-drop.git`, deploy Vercel ativo).
- **Pipeline `/reversa-new` (modo `guiado`):** **Concluído** (`stage: "done"`, `completed_stages: ["ideator", "researcher", "drafter", "spec-sdd"]` em `.reversa/state.json`).
- **Organização das specs:** `granularity = "use-case"`, `layout = "feature-folder"` persistido em `.reversa/config.toml`.
- **Features concluídas e convergidas (`/reversa-sync`):**
  1. **`001-user-authentication`:** Concluída (`33/33` ações `[X]`), migração `0001_init_user_authentication`, adendo vigente em `_reversa_sdd/addenda/001-user-authentication.md`.
  2. **`002-marketplace-connections`:** Concluída (`33/33` ações `[X]`), migração `0002_marketplace_connections`, adendo vigente em `_reversa_sdd/addenda/002-marketplace-connections.md`.
  3. **`003-product-listing-management`:** Concluída (`50/50` ações `[X]`, incluindo reaberturas de variações/galeria/embalagem e status de conexão), migrações `0003`, `0004` e `0005`, adendo vigente em `_reversa_sdd/addenda/003-product-listing-management.md`.
- **Banco de dados e testes:** Todas as 5 migrações (`0001` a `0005`) aplicadas e verificadas no PostgreSQL **Neon** (`neondb`, `Database schema is up to date!`). Suíte completa validada com `npm.cmd run typecheck` (0 erros), `npm.cmd test` (15 arquivos, 49 testes passando) e `npm.cmd run build` (sucesso em produção).
- **Armazenamento de imagens:** Upload direto integrado com **Vercel Blob** (`BLOB_READ_WRITE_TOKEN` configurado no projeto Vercel; fallback local em desenvolvimento).
- **Política de edição (`.reversa/reversa-config.json`):** `allowLegacyEdits: true` com `allowedPaths: ["src/**", "prisma/**", "public/**", "tests/**", "package.json", "package-lock.json", "tsconfig.json", "next.config.*", "postcss.config.*", "tailwind.config.*", "vitest.config.*", ".env.example", ".gitignore", "next-env.d.ts"]`.
- **Próximo item do MVP:** `004-dropshipping-catalog` (via `/reversa-forward` ou `/reversa-requirements dropshipping-catalog`).

---

## 2. Decisões Consolidadas

1. **Formato e Arquitetura do Produto:** Aplicação **Web Responsiva + PWA** (`src/app/manifest.ts`, `public/sw.js` sem cache de `/api/*`), construída em **Next.js 15 (App Router) + TypeScript + Tailwind CSS**, **PostgreSQL (Neon) + Prisma ORM (`prisma@^6`)**, **Vercel Blob** (imagens), **ExcelJS** (`.xlsx`/`.csv`), **Resend API** (e-mail transacional) e **Vitest + Zod**, hospedada na **Vercel**.
   - **Separação em camadas:** `src/app/` (UI e Route Handlers finos) → `src/modules/<domínio>/` (serviços de domínio puros e validadores) → `src/lib/` (repositórios Prisma, crypto, storage).
   - **Isolamento Client/Server:** `src/modules/management/types.ts` importa validação pura (`@/lib/storage/image-validation`) sem dependências `node:*` (`fs`, `path`, `crypto`) para permitir importação direta em Client Components.
2. **Persona e Meta:** **Arthur — Novo empreendedor digital** (outro emprego principal, nível iniciante a intermediário, opera à noite/fins de semana e consulta fechamento no celular durante o dia). Meta de negócio: **20 usuários pagantes em 3 meses**.
3. **Decisões fechadas em `001-user-authentication`:**
   - **Regime de acesso (`RF-09`):** Usuário inicia em **modo demonstração** (`accessTier = DEMO`), podendo operar cadastros internos (Produtos e Anúncios), mas ações reais externas em marketplaces exigem assinatura `ACTIVE`.
   - **Trava `CompletarPerfil` (`RF-05`, `RF-06`):** Campos obrigatórios completos — **CPF** (11 dígitos, módulo 11 e único), **Telefone**, **Data de nascimento** e **Endereço completo com CEP** (`addressComplement` opcional).
   - **Sessão e Segurança:** Cookie `HttpOnly; SameSite=Lax` com token opaco (hash SHA-256 em `sessions`), validade deslizante de 30 dias, bloqueio de força bruta (5 falhas em 15 min → bloqueio 15 min) e contas Google-only sem senha local.
4. **Decisões fechadas em `002-marketplace-connections`:**
   - Conexão OAuth 2.0 no nível de conta/loja em `/configuracoes/integracoes` para **Mercado Livre** (PKCE), **Shopee** (HMAC-SHA256) e **TikTok Shop** (HMAC-SHA256), sem fluxo OAuth simulado na UI.
   - Tokens cifrados em repouso com AES-256-GCM (`v1:<iv>:<tag>:<cipher>`), renovação automática *single-flight*, alerta global `REAUTH_REQUIRED`, bloqueio de loja ativa duplicada entre usuários distintos (`RN-06`) e gancho `MarketplaceSyncHook`.
5. **Decisões fechadas em `003-product-listing-management`:**
   - **Jornada em 2 etapas:**
     1. **Produtos (`/gerenciamento/produtos`):** Cadastro manual ou importação em lote (`.xlsx`/`.csv` até 5 MB com `UPSERT`/`SKIP` explícito e suporte a linhas filhas via `sku_pai` + `variacao_atributos`), **sem vínculo com marketplaces**. Suporta **Variações/Opções** (`ProductVariant`, com foco em custos adicionais/herdados por variação, sem upload de imagem por variação) e rótulos de embalagem (`Altura Embalagem (cm)`, `Largura Embalagem (cm)`, `Comprimento Embalagem (cm)`).
     2. **Anúncios (`/gerenciamento/anuncios`):** Montagem a partir de produtos próprios (com estrutura de `dropshipping_product_ids` já modelada e seletor marcado "Em breve" para `004-dropshipping-catalog`). Regra de herança **1 vs. >1 produtos**: com 1 único produto, marca/NCM/peso/dimensões herdam automaticamente com edição permitida; com >1 item (**Kit/Combo** formado automaticamente ao adicionar múltiplos itens), usuário preenche os atributos do anúncio e soma os custos. Na seleção de produtos para o anúncio, o produto permanece sempre visível na lista para permitir montar kits com múltiplas variações do mesmo produto. Suporta galeria ordenada de até **8 imagens** (sem herança da foto do produto) e seleção de variações com preço de venda e estoque individuais ou em lote.
   - **Status e Conexão:** Todo Anúncio nasce diretamente como **`Não conectado`** (`NOT_CONNECTED`, sem `Rascunho`/`Pronto para integrar`). O botão **`Conectar`** opera em mockup nesta entrega (`POST /api/management/listings/[id]/connect`) alternando para **`Conectado`** (`CONNECTED`) e acionando `NoopListingPublicationHook`, enquanto a publicação real multi-canal fica para etapa dedicada; importação reversa de anúncios externos permanece fora do MVP.
6. **Escopo restante do MVP (componentes 4 a 6):**
   - `dropshipping-catalog` (Módulo Dropshipping): Catálogo de fabricantes, lista "Meus Anúncios", tabela expansível de variações/estoque por SKU, trava de perfil (`CompletarPerfil`), criação de pedido ao fabricante e envio para marketplaces, integrando-se à estrutura `dropshipping_product_ids` preparada em `003`.
   - `sales-abc-orders` (Módulo Vendas): Listagem multicanal de pedidos, detalhamento financeiro item a item, `+ Adicionar custo eventual` e **Curva ABC** (A, B, C, Z).
   - `analytics-dashboard` (Módulo Analítico): Dashboard (4 KPIs, botão de privacidade/olho e gráfico "Resumo de Receitas"), Desempenho por Anúncio (30/60/90/120 dias), Produtos Internos analíticos (com exportação) e Resumo comparativo mensal por marketplace.
7. **Não-objetivos (Fora do MVP):** Módulo Financeiro completo (contas a pagar/receber), Módulo de Ads/MPA, Emissor de NF-e, Amazon e outros canais fora de Mercado Livre/Shopee/TikTok Shop, importação reversa de anúncios já existentes no marketplace e apps nativos nas lojas.
8. **Arquitetura de Navegação e Menu Lateral (`AppShell`):**
   - **Painel** (`/`)
   - **Vendas** (`/vendas`) → **Curva ABC** (`/vendas/curva-abc`)
   - **Analítico** (`/analitico`)
   - **Gerenciamento** → **Produtos** (`/gerenciamento/produtos`) | **Anúncios** (`/gerenciamento/anuncios`)
   - **Dropshipping** (`/dropshipping`)
   - **Configurações** → **Meu Perfil** (`/perfil`) | **Integrações** (`/configuracoes/integracoes`, com redirecionamento a partir de `/configuracoes/marketplaces`)

---

## 3. Artefatos Produzidos e Validados

### 3.1 Extração e Adendos (`_reversa_sdd/`)
| Artefato | Descrição | Status / Vigência |
|---|---|---|
| `_reversa_sdd/newproject-brief.md` | Brief inicial + síntese das telas de referência | Concluído |
| `_reversa_sdd/ideation.md` | Brainstorm (problema, valor, alternativas, público, métrica, premissas) | Concluído |
| `_reversa_sdd/personas.md` | Persona `Arthur - Novo empreendedor digital` + jornada | Concluído |
| `_reversa_sdd/prd.md` | PRD completo (9 seções) | Concluído |
| `_reversa_sdd/sdd/user-authentication.md` | Spec de autenticação, Google OAuth e trava tardia de perfil | Implementada |
| `_reversa_sdd/sdd/marketplace-connections.md` | Spec de conexões OAuth por conta (ML, Shopee, TikTok Shop) | Implementada |
| `_reversa_sdd/sdd/product-listing-management.md` | Spec do módulo Gerenciamento (produtos próprios e anúncios) | Implementada |
| `_reversa_sdd/sdd/dropshipping-catalog.md` | Spec do módulo Dropshipping (próxima feature) | 100.0/100 ⭐ |
| `_reversa_sdd/sdd/sales-abc-orders.md` | Spec do módulo Vendas e Curva ABC | 100.0/100 ⭐ |
| `_reversa_sdd/sdd/analytics-dashboard.md` | Spec do módulo Analítico e Dashboard | 100.0/100 ⭐ |
| `_reversa_sdd/addenda/001-user-authentication.md` | Adendo vigente da entrega `001` | Vigente desde 2026-12-14 |
| `_reversa_sdd/addenda/002-marketplace-connections.md` | Adendo vigente da entrega `002` | Vigente desde 2026-12-14 |
| `_reversa_sdd/addenda/003-product-listing-management.md` | Adendo vigente da entrega `003` (inclui deltas `0004` e `0005`) | Vigente desde 2026-12-15 |

### 3.2 Código-fonte e Migrações Entregues até `003`
- **Banco (`prisma/migrations/`):** `0001_init_user_authentication`, `0002_marketplace_connections`, `0003_product_listing_management`, `0004_product_variants_and_listing_gallery`, `0005_listing_connection_status`.
- **Módulos de domínio (`src/modules/`):** `auth/*`, `marketplaces/*`, `management/*` (`types.ts`, `audit.service.ts`, `prisma-management.repository.ts`, `product.service.ts`, `product-import.service.ts`, `listing.service.ts`).
- **Infraestrutura (`src/lib/`):** banco/env (`src/lib/env.ts`, `src/lib/db/*`), criptografia/auth (`src/lib/security/*`), armazenamento de imagens (`src/lib/storage/image-validation.ts`, `src/lib/storage/object-storage.ts` com Vercel Blob + anti-SSRF).
- **Rotas API (`src/app/api/`):** `auth/*`, `profile/*`, `marketplaces/*`, `management/products/*` (CRUD, template `.xlsx`/`.csv`, preview/confirm), `management/uploads/image`, `management/listings/*` (CRUD + `POST /api/management/listings/[id]/connect`).
- **Interfaces (`src/app/` e `src/components/`):** Login/Cadastro/Recuperação, Perfil, Integrações (`AppShell` + `MarketplaceFilterBar`), Produtos (`/gerenciamento/produtos`) e Anúncios (`/gerenciamento/anuncios`).
- **Verificações após última edição:** `npm.cmd run typecheck` (0 erros), `npm.cmd test` (15 arquivos, 49 testes aprovados), `npm.cmd run build` (compilação completa Next.js 15).

---

## 4. Pendências em Aberto para Resolver nas Próximas Features

1. **Catálogo de Dropshipping (`004-dropshipping-catalog`):** Definir fonte dos produtos/estoques dos fabricantes (base própria vs. sincronização externa), fluxo de seleção em Anúncios preenchendo `dropshipping_product_ids` na tabela `catalog_listings`, trava `CompletarPerfil` e envio do pedido ao fabricante + marketplaces.
2. **Publicação real em Marketplaces (pós-mockup `Conectar`):** Conectar o gancho `ListingPublicationHook` aos adaptadores de publicação de Mercado Livre, Shopee e TikTok Shop criados em `002-marketplace-connections`, respeitando assinatura `ACTIVE` e mapeamento de categorias/atributos obrigatórios.
3. **Vendas e Analítico (`sales-abc-orders`, `analytics-dashboard`):** Validar regras de alíquota de imposto, custo eventual e limiares da Curva ABC.
4. **Ambiente de Produção (Vercel):** Variáveis já configuradas até `003` incluem banco Neon, OAuth/Resend e `BLOB_READ_WRITE_TOKEN`; ao adicionar integração real de publicação/vendas para ML, Shopee e TikTok Shop, garantir as chaves OAuth oficiais de cada marketplace no painel da Vercel.

---

## 5. Como Retomar na Próxima Sessão

1. Leia `.reversa/state.json`, `_reversa_sdd/addenda/001-user-authentication.md`, `_reversa_sdd/addenda/002-marketplace-connections.md`, `_reversa_sdd/addenda/003-product-listing-management.md` e `_reversa_sdd/sdd/dropshipping-catalog.md`.
2. Execute `/reversa-forward` (ou `/reversa-requirements dropshipping-catalog`). Ordem do MVP:
   1. `user-authentication` *(concluída e convergida)*
   2. `marketplace-connections` *(concluída e convergida)*
   3. `product-listing-management` *(concluída e convergida)*
   4. `dropshipping-catalog` *(próxima)*
   5. `sales-abc-orders`
   6. `analytics-dashboard`
   *(Opcional: use `/reversa-forward-autonomous` se quiser encadear sem paradas).*
3. **Dica de ambiente Windows:** no PowerShell, utilize `npm.cmd` e `npx.cmd` (a política de execução bloqueia `.ps1`) e `; if ($LASTEXITCODE -eq 0)` em vez de `&&`.
4. **Política de escrita (`.reversa/reversa-config.json`):** caso futuras features precisem de novos caminhos fora dos globs atuais, lembre de liberar em `allowedPaths` antes do `/reversa-coding`.
