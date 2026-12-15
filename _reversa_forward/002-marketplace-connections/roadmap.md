# Roadmap: Conexões de Marketplaces (Contas e OAuth)

> Identificador: `002-marketplace-connections`
> Data: `2026-12-14`
> Requirements: `_reversa_forward/002-marketplace-connections/requirements.md`
> Confidência: 🟢 CONFIRMADO, 🟡 INFERIDO, 🔴 LACUNA

## 1. Resumo da abordagem

A feature `002-marketplace-connections` evolui a fundação estabelecida em `001-user-authentication` (Next.js App Router + TypeScript + Tailwind CSS + PostgreSQL/Prisma) introduzindo o domínio isolado `src/modules/marketplaces/` para conexão OAuth 2.0 por conta/loja de **Mercado Livre**, **Shopee** e **TikTok Shop**. Os tokens de acesso e renovação são cifrados em repouso via **AES-256-GCM** (`src/lib/crypto/tokens.ts`) usando chave gerenciada por variável de ambiente, e os estados anti-CSRF (`MarketplaceOAuthState`, validade 10 min, uso único) e vínculos (`MarketplaceConnection`) são persistidos no PostgreSQL. A entrega respeita a trava `assertActiveSubscription` (`DEMO` vs. `ACTIVE`) já existente em `src/modules/auth/profile.service.ts`, aplica unicidade global de loja ativa via índice parcial único no banco, implementa renovação automática com proteção de concorrência (*single-flight* por conexão), e expõe interface responsiva em `/configuracoes/marketplaces` além de alerta global e seletor reutilizável no `AppShell`, mantendo o gancho de sincronização inicial pronto sem buscar pedidos/anúncios nesta etapa.

## 2. Princípios aplicados

> Nota: O projeto não possui `.reversa/principles.md` cadastrado. Aplicam-se as diretrizes arquiteturais consolidadas em `_reversa_sdd/handoff.md` e `AGENTS.md`.

| Princípio | Como a feature se relaciona | Status |
|-----------|------------------------------|--------|
| Separação em camadas (`src/app/` → `src/modules/` → `src/lib/db/`) | Toda lógica OAuth, criptografia de tokens, refresh com lock e validação de posse vive em `src/modules/marketplaces/`, mantendo Route Handlers e componentes Next.js finos. | respeita |
| Proteção de dados e segredos em repouso (`_reversa_sdd/sdd/marketplace-connections.md#12`) | Tokens cifrados com AES-256-GCM antes da persistência; DTOs públicos omitem tokens e segredos de clientes OAuth nunca saem do servidor. | respeita |
| Trava `DEMO` vs. `ACTIVE` (`_reversa_sdd/addenda/001-user-authentication.md`) | Conexão e reconexão OAuth reutilizam `ProfileService.assertActiveSubscription`, permitindo apenas visualização em modo demonstração. | respeita |
| Escopo estrito sem antecipar módulos futuros (`requirements.md#9`) | Conclui conexão em `ACTIVE` com `lastSyncAt = null` e interface `MarketplaceSyncHook` desacoplada, sem buscar pedidos/anúncios nem expor fluxo OAuth simulado na UI. | respeita |

## 3. Decisões técnicas

| ID | Decisão | Justificativa | Alternativas descartadas | Confidência |
|----|---------|---------------|--------------------------|-------------|
| D-01 | Cifrar `access_token` e `refresh_token` com **AES-256-GCM** nativo (`node:crypto`) usando `MARKETPLACE_ENCRYPTION_KEY` (32 bytes) e formato versionado `v1:<iv>:<tag>:<ciphertext>` | Autentica integridade e confidencialidade sem dependências externas, permite rotação futura de chave pelo prefixo de versão e falha fechado em `production` se a chave faltar. | Texto plano no banco; KMS externo obrigatório no MVP; biblioteca terceirizada de criptografia | 🟢 |
| D-02 | Persistir `MarketplaceOAuthState` no PostgreSQL com `stateHash` (SHA-256), `userId`, `marketplace`, `codeVerifier` (PKCE), `expiresAt` (+10 min) e consumo atômico via `usedAt` | Garante uso único e resistência a múltiplas instâncias serverless na Vercel sem depender de Redis nem de cookies sujeitos a bloqueio cross-site no retorno de terceiros. | Armazenar `state` apenas em memória; armazenar apenas em cookie sem registro server-side | 🟢 |
| D-03 | Implementar adaptadores oficiais por canal (`MercadoLivreOAuthAdapter`, `ShopeeOAuthAdapter`, `TikTokShopOAuthAdapter`) atrás de interface comum `MarketplaceOAuthAdapter` | Respeita diferenças reais de protocolo (PKCE no Mercado Livre, assinatura HMAC-SHA256 `sign` na Shopee Open Platform v2 e TikTok Shop v2) mantendo o serviço orquestrador único e testável via suíte automatizada. | Fluxo OAuth genérico único sem assinatura HMAC; endpoint simulado na UI (descartado na sessão `2026-12-14`) | 🟢 |
| D-04 | Garantir unicidade global de loja ativa via **índice parcial único PostgreSQL** `(marketplace, external_seller_id) WHERE status <> 'DISCONNECTED'` somado a `@@unique([userId, marketplace, externalSellerId])` | Impede race conditions de dois usuários conectarem a mesma loja simultaneamente (`RN-06`), permitindo ao mesmo tempo que um usuário desconectado preserve seu registro histórico (`DISCONNECTED`) sem bloquear futura transferência após desconexão. | Validação apenas em código (sujeita a condição de corrida); `UNIQUE(marketplace, external_seller_id)` global bloqueando reconexão após desconexão | 🟢 |
| D-05 | Renovação automática **sob demanda (*lazy refresh*) + endpoint/método proativo** com **deduplicação concorrente (*single-flight* por `connectionId`)** e margem antecipada de 5 minutos antes de `tokenExpiresAt` | Evita falhas em ambientes serverless sem worker dedicado no MVP, previne invalidação de `refresh_token` rotativo por duas chamadas paralelas e mantém o contrato pronto para cron futuro. | Cron exclusivo sem lazy refresh; refresh sem lock por conexão | 🟡 |
| D-06 | Iniciar fluxo OAuth via `POST /api/marketplaces/[channel]/connect` retornando `{ authorizeUrl }` e concluir via `GET /api/marketplaces/[channel]/callback` redirecionando para `/configuracoes/marketplaces` | `POST` previne disparo acidental por prefetch do Next.js ou CSRF, valida assinatura `ACTIVE` antes do redirect e permite estado de loading anti-duplo clique no botão da UI. | Link direto `GET` disparando OAuth sem verificação prévia de estado na UI | 🟢 |
| D-07 | Expor gancho `MarketplaceSyncHook` (no-op seguro nesta entrega) e endpoint/contrato `lastSyncAt` / `lastError` em `MarketplaceConnection` | Atende ao esclarecimento `3c` mantendo a feature `002` focada em OAuth e saúde da conta, pronto para `003-product-listing-management` e `005-sales-abc-orders` acoplarem sincronização real. | Criar tabelas provisórias de pedidos/anúncios agora | 🟢 |

## 4. Premissas

> Todas as 3 lacunas `[DÚVIDA]` de `requirements.md` foram resolvidas em `/reversa-clarify` (sessão `2026-12-14`).

| Premissa | Origem (`requirements.md` seção) | Risco se errada |
|----------|----------------------------------|-----------------|
| Nenhuma premissa aberta originada de `[DÚVIDA]` | `## 10. Lacunas` (zerada) | n/a |
| Variáveis `ENABLE_ML`, `ENABLE_SHOPEE`, `ENABLE_TIKTOK_SHOP` e credenciais de parceiro dos canais serão configuradas no `.env` conforme homologação de cada marketplace | Dependência operacional externa (`_reversa_sdd/sdd/marketplace-connections.md#13`) | Canais sem credenciais ou flag permanecem desabilitados na UI com mensagem clara sem quebrar os demais canais nem a suíte de testes. |

## 5. Delta arquitetural

> Projeto greenfield com módulo `001-user-authentication` já entregue (`_reversa_sdd/addenda/001-user-authentication.md`). Lista apenas os deltas sobre o estado atual do código e das specs em `_reversa_sdd/`.

| Componente | Arquivo de origem no legado | Tipo de mudança | Resumo |
|---|---|---|---|
| Domínio `marketplace-connections` | `_reversa_sdd/sdd/marketplace-connections.md#6-requisitos-funcionais` | componente-novo | Novo módulo `src/modules/marketplaces/` com adaptadores ML/Shopee/TikTok, gerenciador de tokens, serviço de conexões, repositório Prisma e auditoria. |
| Criptografia de Tokens e Env | `src/lib/env.ts` e `src/lib/crypto/` | componente-novo | Novo `src/lib/crypto/tokens.ts` (AES-256-GCM) e extensão de `src/lib/env.ts` com flags e credenciais dos 3 marketplaces. |
| Persistência e Migração `0002` | `prisma/schema.prisma` e `_reversa_sdd/sdd/marketplace-connections.md#9` | contrato-alterado | Adição dos modelos `MarketplaceConnection`, `MarketplaceOAuthState`, `MarketplaceAuditLog` e relações em `User`. |
| Contratos HTTP `/api/marketplaces/*` | `_reversa_sdd/sdd/marketplace-connections.md#61` | contrato-novo | Novos Route Handlers de listagem, início OAuth, callback por canal, edição de apelido, desconexão e refresh manual. |
| Interface `/configuracoes/marketplaces` e `AppShell` | `src/components/auth/AppShell.tsx` e `DashboardHomeClient.tsx` | regra-alterada | Nova página `/configuracoes/marketplaces`, seletor reutilizável `MarketplaceFilterBar`, link no `AppShell`, banner global `REAUTH_REQUIRED` e atalho no card do painel. |
| Guarda `DEMO` vs. `ACTIVE` | `src/modules/auth/profile.service.ts#assertActiveSubscription` | regra-alterada | Reaproveitamento da trava existente para bloquear início e conclusão de conexão OAuth para usuários `DEMO`. |

## 6. Delta no modelo de dados

- **Resumo das mudanças:** Adição dos enums `MarketplaceChannel` (`MERCADO_LIVRE`, `SHOPEE`, `TIKTOK_SHOP`) e `MarketplaceConnectionStatus` (`ACTIVE`, `SYNCING`, `REAUTH_REQUIRED`, `DISCONNECTED`), das tabelas `marketplace_connections`, `marketplace_oauth_states` e `marketplace_audit_logs`, além de índice parcial único garantindo que uma loja ativa não pertença a dois usuários distintos ao mesmo tempo.
- **Detalhe completo em:** `_reversa_forward/002-marketplace-connections/data-delta.md`

## 7. Delta de contratos externos

| Contrato | Tipo | Arquivo de detalhe |
|---|---|---|
| Endpoints internos `/api/marketplaces/*` e callbacks OAuth | HTTP (REST JSON + Redirect) | `_reversa_forward/002-marketplace-connections/interfaces/marketplace-connections-http-api.md` |
| APIs OAuth 2.0 oficiais de Mercado Livre, Shopee e TikTok Shop | HTTP externo (OAuth2 / HMAC-SHA256) | `_reversa_forward/002-marketplace-connections/interfaces/marketplace-providers-oauth.md` |

## 8. Plano de migração

1. Atualizar `prisma/schema.prisma` com os novos enums, modelos e relações em `User`.
2. Gerar a migração `0002_marketplace_connections` incluindo a cláusula SQL do índice parcial único (`WHERE "status" <> 'DISCONNECTED'`) e aplicar com `npx.cmd prisma migrate deploy` no PostgreSQL (Neon).
3. Atualizar `.env.example` e `.env` com `MARKETPLACE_ENCRYPTION_KEY`, flags (`ENABLE_ML`, `ENABLE_SHOPEE`, `ENABLE_TIKTOK_SHOP`) e credenciais de cada canal habilitado.
4. Nenhum dado prévio de produção precisa de backfill, pois não havia conexões de marketplace na entrega `001-user-authentication`.

## 9. Riscos e mitigações

| Risco | Impacto | Probabilidade | Mitigação |
|---|---|---|---|
| Variações de assinatura ou parâmetros entre ambientes Sandbox e Produção de Shopee/TikTok Shop | alto | média | Encapsular construção de URL, assinatura HMAC-SHA256 e parsing de resposta em adaptadores isolados com testes unitários cobrindo payloads reais documentados e `AbortController` de 10 s. |
| Race condition na renovação de `refresh_token` rotativo (Mercado Livre / Shopee invalidam token anterior após uso) | alto | média | Lock *single-flight* em memória por `connectionId` para chamadas simultâneas no mesmo processo + atualização atômica condicionada no banco relendo token atualizado em caso de concorrência entre instâncias. |
| Vazamento de `access_token`, `refresh_token` ou `client_secret` em logs/respostas | alto | baixa | DTO dedicado `PublicMarketplaceConnectionDto` sem campos de token; `toErrorResponse` sanitizado; `MarketplaceAuditLog` grava apenas metadados não sensíveis. |
| Chave `MARKETPLACE_ENCRYPTION_KEY` ausente ou malformada em produção | alto | baixa | Validação estrita em `src/lib/env.ts` exigindo 64 hex chars (ou 32 bytes base64) quando `NODE_ENV === "production"`, mantendo fallback explícito apenas em `development`/`test`. |
| Usuário em `DEMO` tentando testar a tela `/configuracoes/marketplaces` | baixo | alta | Permitir renderizar a tela e o estado vazio em modo `DEMO` com banner explicativo e botões bloqueando a operação (`403 SUBSCRIPTION_REQUIRED`) sem erro 500. |

## 10. Critério de pronto

- [ ] Todas as ações do `actions.md` marcadas `[X]`
- [ ] `cross-check.md` (se executado) sem CRITICAL nem HIGH
- [ ] `regression-watch.md` gerado
- [ ] Todos os cenários Gherkin de `_reversa_forward/002-marketplace-connections/requirements.md` cobertos por testes automatizados (unitários + integração) passando via `npm.cmd test`
- [ ] `npm.cmd run typecheck` e `npm.cmd run build` concluindo sem erros
- [ ] Migração `0002_marketplace_connections` validada contra `prisma/schema.prisma` e roteiro de `onboarding.md` verificado

## 11. Histórico de alterações

| Data | Alteração | Autor |
|------|-----------|-------|
| 2026-12-14 | Versão inicial gerada por `/reversa-plan` | reversa |
