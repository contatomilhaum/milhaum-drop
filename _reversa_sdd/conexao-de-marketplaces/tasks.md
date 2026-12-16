# Conexão de Marketplaces — Tarefas de Implementação

> Especificação executável gerada pelo Redator (`/reversa`, nível `essencial`).

## Pré-requisitos
- [ ] Tabelas `marketplace_connections`, `marketplace_oauth_states` e `marketplace_audit_logs` criadas
- [ ] `MARKETPLACE_ENCRYPTION_KEY` (64 hex ou 32 bytes base64) e flags/credenciais `ENABLE_*` configuradas em `.env`

## Tarefas

- [ ] T-01, Implementar cifragem AES-256-GCM versionada (`encryptMarketplaceToken`, `decryptMarketplaceToken`) e `hashOAuthState`
  - Origem no legado: `src/lib/crypto/tokens.ts:1-93`
  - Critério de pronto: Payload `v1:<iv>:<tag>:<cipher>` cifra e decifra validando AuthTag
  - Confiança: 🟢

- [ ] T-02, Implementar cliente HTTP resiliente `fetchWithMarketplaceResilience`
  - Origem no legado: `src/modules/marketplaces/http-resilience.ts:1-104`
  - Critério de pronto: Timeout 10s, 2 retries em 5xx/rede e respeito a `Retry-After` (<= 5s) em 429
  - Confiança: 🟢

- [ ] T-03, Implementar adaptadores OAuth (`MercadoLivre`, `Shopee`, `TikTokShop`) e `registry.ts`
  - Origem no legado: `src/modules/marketplaces/adapters/*`
  - Critério de pronto: Assinaturas HMAC-SHA256 (Shopee/TikTok), PKCE (ML) e normalização de `MarketplaceTokenRevokedError`
  - Confiança: 🟢

- [ ] T-04, Implementar `MarketplaceOAuthService` (`startConnect`, `handleCallback`) com trava `ACTIVE` e conflito `RN-06`
  - Origem no legado: `src/modules/marketplaces/oauth.service.ts:23-251`
  - Critério de pronto: Bloqueia `DEMO` (403) e loja ativa em outro usuário (409) com auditoria
  - Confiança: 🟢

- [ ] T-05, Implementar `MarketplaceTokenManager` e `MarketplaceConnectionService`
  - Origem no legado: `src/modules/marketplaces/token-manager.service.ts`, `connection.service.ts`
  - Critério de pronto: Refresh automático a <= 5 min deduplicado e endpoints de apelido/refresh/disconnect operando
  - Confiança: 🟢

- [ ] T-06, Expor Route Handlers `/api/marketplaces/**` e tela `/configuracoes/integracoes`
  - Origem no legado: `src/app/api/marketplaces/**`, `src/components/marketplaces/MarketplaceSettingsClient.tsx`
  - Critério de pronto: OAuth callback trata JSON ou redirect para UI e exibe contador de reautorização
  - Confiança: 🟢

## Tarefas de Teste
- [ ] TT-01, Bloqueio `DEMO` no `startConnect` e validação de `state` expirado/de outro usuário
- [ ] TT-02, Bloqueio `RN-06` (`STORE_ALREADY_CONNECTED`) e liberação após `DISCONNECTED`
- [ ] TT-03, Deduplicação de refresh concorrente e transição para `REAUTH_REQUIRED` em revogação

## Ordem Sugerida
1. T-01 e T-02 estabelecem segurança e camada HTTP.
2. T-03 implementa adapters dos 3 canais.
3. T-04, T-05 e T-06 conectam serviços, APIs e interface.

## Lacunas Pendentes (🔴)
- Substituir `NoopMarketplaceSyncHook` pela sincronização real quando o módulo de Vendas/Publicação for construído.
