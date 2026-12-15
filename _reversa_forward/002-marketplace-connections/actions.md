# Actions: Conexões de Marketplaces (Contas e OAuth)

> Identificador: `002-marketplace-connections`
> Data: `2026-12-14`
> Roadmap: `_reversa_forward/002-marketplace-connections/roadmap.md`

## Resumo

| Métrica | Valor |
|---------|-------|
| Total de ações | 33 |
| Paralelizáveis (`[//]`) | 23 |
| Maior cadeia de dependência | 12 |

## Fase 1, Preparação

| ID | Descrição | Dependências | Paralelismo | Arquivo alvo | Confidência | Status |
|----|-----------|--------------|-------------|--------------|-------------|--------|
| T001 | Atualizar `.env.example` e `src/lib/env.ts` com `MARKETPLACE_ENCRYPTION_KEY`, flags de canal e credenciais OAuth | - | [//] | `src/lib/env.ts` | 🟢 | [X] |
| T002 | Implementar helper de criptografia autenticada AES-256-GCM (`v1:<iv>:<tag>:<cipher>`) para tokens | T001 | [//] | `src/lib/crypto/tokens.ts` | 🟢 | [X] |
| T003 | Adicionar enums e modelos `MarketplaceConnection`, `MarketplaceOAuthState` e `MarketplaceAuditLog` em `prisma/schema.prisma` | - | [//] | `prisma/schema.prisma` | 🟢 | [X] |
| T004 | Criar tipos de domínio, DTOs públicos e validadores Zod do módulo `marketplaces` | - | [//] | `src/modules/marketplaces/types.ts` | 🟢 | [X] |

## Fase 2, Testes

| ID | Descrição | Dependências | Paralelismo | Arquivo alvo | Confidência | Status |
|----|-----------|--------------|-------------|--------------|-------------|--------|
| T005 | Criar testes unitários da criptografia AES-256-GCM de tokens e validação estrita de chave em produção | T002 | [//] | `tests/unit/marketplace-token-crypto.test.ts` | 🟢 | [X] |
| T006 | Criar testes unitários dos adaptadores OAuth/HMAC-SHA256 (ML, Shopee, TikTok) e resiliência (10 s, retries, 429) | T004 | [//] | `tests/unit/marketplace-adapters.test.ts` | 🟢 | [X] |
| T007 | Criar testes unitários do fluxo OAuth (`state` 10 min, uso único), unicidade global (`RN-06`) e trava `DEMO` vs `ACTIVE` | T004 | [//] | `tests/unit/marketplace-oauth.test.ts` | 🟢 | [X] |
| T008 | Criar testes unitários da renovação de tokens (*single-flight*, `REAUTH_REQUIRED`) e desconexão com preservação | T004 | [//] | `tests/unit/marketplace-token-manager.test.ts` | 🟡 | [X] |
| T009 | Criar testes de contrato dos endpoints `/api/marketplaces/*` (listagem, connect, callback, apelido, disconnect, refresh) | T004 | [//] | `tests/integration/marketplaces-api.test.ts` | 🟢 | [X] |

## Fase 3, Núcleo

| ID | Descrição | Dependências | Paralelismo | Arquivo alvo | Confidência | Status |
|----|-----------|--------------|-------------|--------------|-------------|--------|
| T010 | Implementar helper HTTP resiliente (timeout 10 s, até 2 retries para 5xx/rede, `Retry-After` em 429) | T004 | [//] | `src/modules/marketplaces/http-resilience.ts` | 🟡 | [X] |
| T011 | Implementar `MercadoLivreOAuthAdapter` (autorização PKCE, troca de token, refresh e consulta `/users/me`) | T001, T010 | [//] | `src/modules/marketplaces/adapters/mercado-livre.adapter.ts` | 🟢 | [X] |
| T012 | Implementar `ShopeeOAuthAdapter` (assinatura HMAC-SHA256, `auth_partner`, troca/refresh e `get_shop_info`) | T001, T010 | [//] | `src/modules/marketplaces/adapters/shopee.adapter.ts` | 🟢 | [X] |
| T013 | Implementar `TikTokShopOAuthAdapter` (autorização, troca/refresh de token e consulta de lojas autorizadas) | T001, T010 | [//] | `src/modules/marketplaces/adapters/tiktok-shop.adapter.ts` | 🟢 | [X] |
| T014 | Criar registro de adaptadores e leitura de feature flags por canal (`ENABLE_ML`, `ENABLE_SHOPEE`, `ENABLE_TIKTOK_SHOP`) | T001, T011, T012, T013 | - | `src/modules/marketplaces/adapters/registry.ts` | 🟢 | [X] |
| T015 | Implementar `PrismaMarketplaceRepository` e `InMemoryMarketplaceRepository` para testes isolados | T003, T004 | [//] | `src/modules/marketplaces/prisma-marketplace.repository.ts` | 🟢 | [X] |
| T016 | Implementar `MarketplaceAuditService` registrando eventos de conexão/refresh/desconexão sem tokens usando `anonymizeIp` | T015 | - | `src/modules/marketplaces/audit.service.ts` | 🟡 | [X] |
| T017 | Implementar `MarketplaceTokenManager` (margem 5 min, lock *single-flight* por conexão e transição `REAUTH_REQUIRED`) | T002, T008, T014, T015, T016 | - | `src/modules/marketplaces/token-manager.service.ts` | 🟡 | [X] |
| T018 | Implementar `MarketplaceOAuthService` (state 10 min uso único, troca de tokens, `RN-06` e trava `assertActiveSubscription`) | T002, T007, T014, T015, T016 | - | `src/modules/marketplaces/oauth.service.ts` | 🟢 | [X] |
| T019 | Implementar `MarketplaceConnectionService` (listagem segura, edição de `customLabel`, desconexão e `MarketplaceSyncHook`) | T007, T015, T016 | - | `src/modules/marketplaces/connection.service.ts` | 🟢 | [X] |
| T020 | Criar módulo de composição `src/modules/marketplaces/index.ts` exportando serviços e tipos públicos | T017, T018, T019 | - | `src/modules/marketplaces/index.ts` | 🟢 | [X] |

## Fase 4, Integração

| ID | Descrição | Dependências | Paralelismo | Arquivo alvo | Confidência | Status |
|----|-----------|--------------|-------------|--------------|-------------|--------|
| T021 | Criar Route Handler `GET /api/marketplaces` retornando canais, contagem `REAUTH_REQUIRED` e conexões sem tokens | T009, T020 | [//] | `src/app/api/marketplaces/route.ts` | 🟢 | [X] |
| T022 | Criar Route Handler `POST /api/marketplaces/[channel]/connect` com trava `ACTIVE` e criação de `state` | T009, T020 | [//] | `src/app/api/marketplaces/[channel]/connect/route.ts` | 🟢 | [X] |
| T023 | Criar Route Handler `GET /api/marketplaces/[channel]/callback` validando sessão/`state`, cancelamento, conflito `RN-06` e redirects | T009, T020 | [//] | `src/app/api/marketplaces/[channel]/callback/route.ts` | 🟢 | [X] |
| T024 | Criar Route Handler `PATCH /api/marketplaces/connections/[id]` para edição de `customLabel` com checagem de posse | T009, T020 | [//] | `src/app/api/marketplaces/connections/[id]/route.ts` | 🟢 | [X] |
| T025 | Criar Route Handler `POST /api/marketplaces/connections/[id]/disconnect` exigindo confirmação e limpando tokens | T009, T020 | [//] | `src/app/api/marketplaces/connections/[id]/disconnect/route.ts` | 🟢 | [X] |
| T026 | Criar Route Handler `POST /api/marketplaces/connections/[id]/refresh` para renovação sob demanda | T009, T020 | [//] | `src/app/api/marketplaces/connections/[id]/refresh/route.ts` | 🟡 | [X] |
| T027 | Construir componente reutilizável `MarketplaceFilterBar` para filtros globais de Marketplace e Conta | T004 | [//] | `src/components/marketplaces/MarketplaceFilterBar.tsx` | 🟡 | [X] |
| T028 | Construir página `/configuracoes/marketplaces` com cards de canais, lista de lojas, edição de apelido e modal de desconexão | T021, T022, T023, T024, T025, T026 | - | `src/app/configuracoes/marketplaces/page.tsx` | 🟢 | [X] |
| T029 | Atualizar `AppShell` e `DashboardHomeClient` com link `Marketplaces`, banner global `REAUTH_REQUIRED` e atalho no painel | T021, T028 | - | `src/components/auth/AppShell.tsx` | 🟢 | [X] |

## Fase 5, Polimento

| ID | Descrição | Dependências | Paralelismo | Arquivo alvo | Confidência | Status |
|----|-----------|--------------|-------------|--------------|-------------|--------|
| T030 | Refinar estados de loading anti-duplo clique, estado vazio e mensagens OAuth em 360–1440 px | T028, T029 | [//] | `src/components/marketplaces/MarketplaceSettingsClient.tsx` | 🟡 | [X] |
| T031 | Gerar e validar migração `0002_marketplace_connections` com índice parcial único (`marketplace_connections_active_seller_uniq`) | T003 | [//] | `prisma/migrations` | 🟢 | [X] |
| T032 | Executar verificação completa (`typecheck`, `test`, `build`) e aplicar migração no PostgreSQL se configurado | T005, T006, T029, T030, T031 | - | `tests/integration/marketplaces-api.test.ts` | 🟢 | [X] |
| T033 | Atualizar `onboarding.md` com resultados finais de validação e instruções definitivas de verificação | T032 | - | `_reversa_forward/002-marketplace-connections/onboarding.md` | 🟢 | [X] |

## Notas de execução

- **2026-12-14:** Todas as 33 ações concluídas. A migração `prisma/migrations/0002_marketplace_connections/migration.sql` (com índice parcial único `marketplace_connections_active_seller_uniq`) foi aplicada com sucesso no PostgreSQL **Neon** (`npx.cmd prisma migrate deploy` + `npx.cmd prisma migrate status`).
- **Verificações executadas após última edição de código:** `npm.cmd run typecheck` (0 erros), `npm.cmd test` (10/10 arquivos, 30/30 testes passando) e `npm.cmd run build` (21/21 rotas compiladas com sucesso).

## Histórico de alterações

| Data | Alteração | Autor |
|------|-----------|-------|
| 2026-12-14 | Versão inicial gerada por `/reversa-to-do` | reversa |
| 2026-12-14 | Todas as 33 ações implementadas e marcadas `[X]` por `/reversa-coding` | reversa |
