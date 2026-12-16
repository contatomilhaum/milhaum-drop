# Conexão de Marketplaces — Design Técnico

> Especificação executável gerada pelo Redator (`/reversa`, nível `essencial`). Foca no **COMO** a unit `conexao-de-marketplaces` funciona.

## Interface

| Método | Caminho | Entrada | Saída | Status codes |
|--------|---------|---------|-------|--------------|
| GET | `/api/marketplaces` | `?includeDisconnected=bool` | `MarketplaceOverviewDto` | 200, 401 |
| POST | `/api/marketplaces/[channel]/connect` | `{ reconnectConnectionId? }` | `{ authorizeUrl }` | 200, 400, 401, 403, 404, 503 |
| GET | `/api/marketplaces/[channel]/callback` | `code`, `state`, `shop_id?` | Redirect `/configuracoes/integracoes` ou JSON | 200/302, 400, 403, 409 |
| PATCH | `/api/marketplaces/connections/[id]` | `{ customLabel }` | `{ connection }` | 200, 400, 401, 404 |
| POST | `/api/marketplaces/connections/[id]/refresh` | — | `{ connection }` | 200, 401, 404, 409, 502 |
| POST | `/api/marketplaces/connections/[id]/disconnect` | `{ confirm: true }` | `{ connection }` | 200, 400, 401, 404 |

| Símbolo | Assinatura | Retorno | Observação |
|---------|-----------|---------|------------|
| `MarketplaceOAuthService.startConnect` | `(params)` | `Promise<{ authorizeUrl }>` | Exige `ACTIVE`, gera state 10 min |
| `MarketplaceOAuthService.handleCallback` | `(params)` | `Promise<{ connection, isReconnect }>` | Verifica RN-06 e cifra tokens |
| `MarketplaceTokenManager.getValidAccessToken` | `(connectionId, userId, options?)` | `Promise<string>` | Refresh transparente a <= 5 min |
| `fetchWithMarketplaceResilience` | `(url, init, options?)` | `Promise<Response>` | Timeout 10s + retries + 429 |

## Fluxo Principal
1. **Início OAuth (`oauth.service.ts`):** Valida slug (`mercado-livre`, `shopee`, `tiktok-shop`), checa `accessTier === "ACTIVE"`, valida feature flag e credenciais no adapter, gera `rawState` (hash SHA-256 salvo em `MarketplaceOAuthState` por 10 min) e PKCE `codeVerifier`/`codeChallenge` (para ML) e devolve `authorizeUrl`. 🟢
2. **Callback e Persistência (`oauth.service.ts`):** Consome state único para o mesmo `userId` e canal, troca `code` por `MarketplaceTokenSet`, busca perfil externo (`externalSellerId`, `storeName`), aplica bloqueio `RN-06` (`findActiveConnectionBySeller`), cifra tokens com AES-256-GCM e faz upsert da `MarketplaceConnection` com status `ACTIVE`, disparando `syncHook.onConnectionActivated`. 🟢
3. **Renovação Automática (`token-manager.service.ts`):** Ao obter token, verifica se falta <= 5 min; deduplica chamadas simultâneas por `connectionId` em `inFlightRefreshes`, renova via adapter, aplica update condicional (`expectedUpdatedAt`) para ambientes serverless e relê do banco caso outra instância já tenha renovado. 🟢

## Fluxos Alternativos
- **Cancelamento pelo usuário no marketplace:** Callback com `error=access_denied` redireciona para `/configuracoes/integracoes?oauth=cancelled`. 🟢
- **Token revogado ou sem refresh token:** `performRefresh` chama `markRevoked`, altera conexão para `REAUTH_REQUIRED` e lança HTTP 409 `MARKETPLACE_REAUTH_REQUIRED`. 🟢

## Dependências
- Adapters concretos (`MercadoLivreOAuthAdapter`, `ShopeeOAuthAdapter`, `TikTokShopOAuthAdapter`) implementando `MarketplaceOAuthAdapter`.
- `src/lib/crypto/tokens.ts` — cifragem AES-256-GCM e hashing de state.
- `MarketplaceSyncHook` (`NoopMarketplaceSyncHook` atualmente no container `src/modules/marketplaces/index.ts`).

## Decisões de Design Identificadas

| Decisão | Evidência no código | Confiança |
|---------|---------------------|-----------|
| Lock otimista por `updatedAt` + fallback de leitura para evitar corrida serverless no refresh OAuth | `src/modules/marketplaces/token-manager.service.ts:154-169` | 🟢 |
| Gancho `MarketplaceSyncHook` desacoplado para sincronização futura de anúncios/pedidos (`RF-06`) | `src/modules/marketplaces/connection.service.ts:15-23` | 🟢 |
| Fallback de chave de criptografia apenas fora de produção (`NODE_ENV !== production`) | `src/lib/env.ts:71-80` | 🟢 |

## Estado Interno
- `MarketplaceConnection`: `status` (`ACTIVE` | `SYNCING` | `REAUTH_REQUIRED` | `DISCONNECTED`), `accessTokenEncrypted`, `refreshTokenEncrypted`, `tokenExpiresAt`, `refreshExpiresAt`, `customLabel`, `lastSyncAt`, `lastError`. 🟢

## Observabilidade
- `MarketplaceAuditLog` registra: `OAUTH_STARTED`, `CONNECTED`, `RECONNECTED`, `LABEL_UPDATED`, `REFRESH_SUCCEEDED`, `REFRESH_FAILED`, `REAUTH_REQUIRED`, `DISCONNECTED`, `CONFLICT_BLOCKED`. 🟢

## Riscos e Lacunas
- 🔴 `NoopMarketplaceSyncHook` ainda não dispara sincronização real de catálogo/pedidos ao ativar loja.
- 🟡 `inFlightRefreshes` é local por instância Node/Serverless (mitigado entre instâncias pelo lock otimista no PostgreSQL).
