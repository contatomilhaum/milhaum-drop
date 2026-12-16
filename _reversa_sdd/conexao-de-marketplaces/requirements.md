# Conexão de Marketplaces

> Especificação executável gerada pelo Redator (`/reversa`, nível `essencial`). Foca no **QUE** a unit `conexao-de-marketplaces` entrega.

## Visão Geral
Permite que sellers com assinatura ativa (`ACTIVE`) conectem múltiplas lojas de Mercado Livre, Shopee e TikTok Shop via OAuth 2.0, cifrando credenciais em repouso, renovando tokens automaticamente com deduplicação e gerenciando apelidos e desconexões seguras.

## Responsabilidades
- Exibir visão consolidada de canais configurados/habilitados, lojas conectadas e contador de lojas com `REAUTH_REQUIRED` (`GET /api/marketplaces`). 🟢
- Iniciar e concluir fluxo OAuth multi-loja por canal (`MERCADO_LIVRE`, `SHOPEE`, `TIKTOK_SHOP`), incluindo reconexão de loja existente. 🟢
- Proteger tokens OAuth em repouso com AES-256-GCM e renová-los automaticamente antes da expiração. 🟢
- Gerenciar apelidos customizados (`PATCH /api/marketplaces/connections/[id]`), refresh manual (`POST .../refresh`) e desconexão confirmada (`POST .../disconnect`). 🟢

## Regras de Negócio
- **Trava de assinatura (`ACTIVE`):** Contas `DEMO` podem consultar conexões, mas são bloqueadas ao iniciar conexão ou callback com HTTP 403 `SUBSCRIPTION_REQUIRED` (`oauth.service.ts:23-32`). 🟢
- **Feature flags e credenciais:** Canais desabilitados (`ENABLE_ML`, `ENABLE_SHOPEE`, `ENABLE_TIKTOK_SHOP`) retornam HTTP 503 `MARKETPLACE_DISABLED`; credenciais ausentes retornam `MARKETPLACE_NOT_CONFIGURED` (`oauth.service.ts:70-85`). 🟢
- **State opaco de uso único:** `state` é armazenado como hash SHA-256 com TTL de 10 minutos e vinculado ao `userId` e `marketplace` originais (`oauth.service.ts:21,104-181`). 🟢
- **Exclusividade de loja ativa (`RN-06`):** Uma loja externa (`marketplace + externalSellerId`) conectada em outro usuário (`status !== DISCONNECTED`) bloqueia o vínculo com HTTP 409 `STORE_ALREADY_CONNECTED` e gera auditoria `CONFLICT_BLOCKED` (`oauth.service.ts:195-215`). 🟢
- **Cifragem e Refresh:** Tokens usam formato `v1:<iv>:<tag>:<cipher>` (AES-256-GCM); renovação ocorre automaticamente com margem de 5 minutos (`REFRESH_MARGIN_MS`) ou `forceRefresh`, com controle otimista em banco (`token-manager.service.ts`). 🟢
- **Revogação externa:** Erros `MarketplaceTokenRevokedError` ou ausência de `refreshToken` marcam `status = REAUTH_REQUIRED` com mensagem segura (`token-manager.service.ts:180-221`). 🟢

## Requisitos Funcionais

| ID | Requisito | Prioridade | Critério de Aceite |
|----|-----------|-----------|-------------------|
| RF-01 | Listagem de disponibilidade dos canais e lojas do seller | Must | Retorna `accessTier`, `channels`, `reauthRequiredCount` e `connections` |
| RF-02 | Início OAuth + PKCE (Mercado Livre) / HMAC-SHA256 (Shopee e TikTok) | Must | Gera `authorizeUrl` apenas para `ACTIVE` com canal habilitado/configurado |
| RF-03 | Callback OAuth com verificação de conflito `RN-06` e upsert de tokens cifrados | Must | Persiste tokens cifrados, grava auditoria e aciona `syncHook.onConnectionActivated` |
| RF-04 | Refresh automático deduplicado e refresh manual sob demanda | Must | Evita corridas em paralelo via `inFlightRefreshes` + trava otimista `updatedAt` |
| RF-05 | Alteração de apelido (`customLabel <= 60`) e desconexão confirmada (`confirm: true`) | Should | Atualiza/desconecta somente lojas do próprio `userId` com auditoria |

## Requisitos Não Funcionais

| Tipo | Requisito inferido | Evidência no código | Confiança |
|------|--------------------|---------------------|-----------|
| Segurança | AES-256-GCM autenticado para `accessToken` e `refreshToken` em banco | `src/lib/crypto/tokens.ts:35-86` | 🟢 |
| Resiliência | Timeout 10s, 2 retries `[250ms, 750ms]` em 5xx/rede e respeito a `Retry-After` (máx. 5s) em 429 | `src/modules/marketplaces/http-resilience.ts:3-83` | 🟢 |
| Concorrência | Deduplicação em memória (`inFlightRefreshes`) + lock otimista (`expectedUpdatedAt`) | `src/modules/marketplaces/token-manager.service.ts:20,95-169` | 🟢 |

## Critérios de Aceitação

```gherkin
Dado um usuário com accessTier "DEMO"
Quando tentar iniciar conexão via POST /api/marketplaces/mercado-livre/connect
Então recebe HTTP 403 SUBSCRIPTION_REQUIRED sem gerar state OAuth

Dado uma loja externa já conectada e ativa na conta de outro seller do milhaum
Quando um segundo seller concluir o callback OAuth dessa mesma loja
Então o sistema bloqueia com HTTP 409 STORE_ALREADY_CONNECTED e registra CONFLICT_BLOCKED

Dado uma loja com token expirando em menos de 5 minutos
Quando getValidAccessToken for chamado concorrentemente
Então apenas uma chamada de refresh externo é disparada e os novos tokens cifrados são persistidos

Dado um usuário enviando POST /api/marketplaces/connections/:id/disconnect com confirm=true
Quando a conexão pertencer ao usuário autenticado
Então o status passa para DISCONNECTED, tokens em uso são removidos e outra conta passa a poder conectar a loja
```

## Prioridade (MoSCoW)

| Requisito | MoSCoW | Justificativa |
|-----------|--------|---------------|
| OAuth multi-loja + Cifragem + Bloqueio RN-06 (RF-02, RF-03) | Must | Base indispensável para qualquer integração com marketplaces |
| Refresh deduplicado + Resiliência HTTP (RF-04) | Must | Previne quedas silenciosas de token e banimentos por rate limit |
| Gestão de apelido e visão geral (RF-01, RF-05) | Should | Usabilidade operacional multi-loja |

## Rastreabilidade de Código

| Arquivo | Função / Classe | Cobertura |
|---------|-----------------|-----------|
| `src/modules/marketplaces/oauth.service.ts` | `MarketplaceOAuthService` | 🟢 |
| `src/modules/marketplaces/connection.service.ts` | `MarketplaceConnectionService`, `NoopMarketplaceSyncHook` | 🟢 |
| `src/modules/marketplaces/token-manager.service.ts` | `MarketplaceTokenManager` | 🟢 |
| `src/modules/marketplaces/http-resilience.ts` | `fetchWithMarketplaceResilience` | 🟢 |
| `src/modules/marketplaces/adapters/*` | `MercadoLivreOAuthAdapter`, `ShopeeOAuthAdapter`, `TikTokShopOAuthAdapter`, `registry.ts` | 🟢 |
| `src/lib/crypto/tokens.ts` | `encryptMarketplaceToken`, `decryptMarketplaceToken`, `hashOAuthState` | 🟢 |
