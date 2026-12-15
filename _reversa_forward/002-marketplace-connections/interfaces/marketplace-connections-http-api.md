# Contrato de Interface: API HTTP Interna de Conexões de Marketplaces

> Identificador: `002-marketplace-connections`
> Data: `2026-12-14`
> Base de referência: `src/lib/http/error-response.ts`, `src/lib/auth/require-session.ts` e `requirements.md`

## 1. Visão geral

Todos os endpoints abaixo exigem sessão autenticada válida via cookie `milhaum_session` (`HttpOnly`) e isolam dados exclusivamente pelo `userId` da sessão. Nenhum endpoint retorna `accessTokenEncrypted`, `refreshTokenEncrypted` ou valores descriptografados de tokens.

Parâmetro de rota `[channel]` aceita slugs URL-friendly mapeados para `MarketplaceChannel`:
- `mercado-livre` → `MERCADO_LIVRE`
- `shopee` → `SHOPEE`
- `tiktok-shop` → `TIKTOK_SHOP`

## 2. Endpoints

### 2.1 `GET /api/marketplaces`

Lista todas as contas do usuário autenticado, disponibilidade dos canais (feature flags + configuração) e contagem de contas que exigem reconexão.

- **Autenticação:** Obrigatória (`401 UNAUTHORIZED` se ausente). Permitido tanto para `DEMO` quanto para `ACTIVE` (leitura).
- **Query params opcionais:** `includeDisconnected=true|false` (padrão `true` na tela de configurações; `false` para filtros globais).
- **Resposta `200 OK`:**
```json
{
  "accessTier": "ACTIVE",
  "channels": [
    { "channel": "MERCADO_LIVRE", "slug": "mercado-livre", "label": "Mercado Livre", "enabled": true, "configured": true },
    { "channel": "SHOPEE", "slug": "shopee", "label": "Shopee", "enabled": false, "configured": false },
    { "channel": "TIKTOK_SHOP", "slug": "tiktok-shop", "label": "TikTok Shop", "enabled": false, "configured": false }
  ],
  "reauthRequiredCount": 0,
  "connections": [
    {
      "id": "uuid",
      "marketplace": "MERCADO_LIVRE",
      "externalSellerId": "123456789",
      "storeName": "LOJA_OFICIAL_ML",
      "customLabel": "ML Principal",
      "displayName": "ML Principal",
      "status": "ACTIVE",
      "tokenExpiresAt": "2026-12-14T21:55:00.000Z",
      "refreshExpiresAt": null,
      "lastSyncAt": null,
      "lastError": null,
      "createdAt": "2026-12-14T15:55:00.000Z",
      "updatedAt": "2026-12-14T15:55:00.000Z"
    }
  ]
}
```
- **Desempenho alvo:** `< 300 ms`.

### 2.2 `POST /api/marketplaces/[channel]/connect`

Gera `MarketplaceOAuthState` (validade 10 min, uso único, `stateHash` SHA-256) e devolve a URL oficial de autorização OAuth do canal.

- **Autenticação e Trava:** Obrigatória + `assertActiveSubscription` (`403 SUBSCRIPTION_REQUIRED` se `DEMO`).
- **Body opcional (JSON):** `{ "reconnectConnectionId": "uuid" }` (quando acionado a partir do botão "Reconectar" de uma conta `REAUTH_REQUIRED` ou `DISCONNECTED` do mesmo usuário).
- **Erros:**
  - `400 INVALID_CHANNEL` (slug inválido)
  - `403 SUBSCRIPTION_REQUIRED` (usuário `DEMO`)
  - `404 CONNECTION_NOT_FOUND` (`reconnectConnectionId` inexistente ou de outro usuário)
  - `503 MARKETPLACE_DISABLED` (feature flag `ENABLE_*` desligada)
  - `503 MARKETPLACE_NOT_CONFIGURED` (credenciais ausentes no ambiente)
- **Resposta `200 OK`:**
```json
{
  "authorizeUrl": "https://auth.mercadolivre.com.br/authorization?..."
}
```

### 2.3 `GET /api/marketplaces/[channel]/callback`

Recebe o redirect OAuth do marketplace, valida `state` (uso único atômico, `expiresAt > now`, pertencente ao usuário), troca `code` por tokens, busca `externalSellerId` + `storeName`, valida `RN-06` (unicidade global entre usuários) e persiste tokens cifrados.

- **Autenticação:** Verifica `state` no banco vinculado a `userId` e exige sessão ativa coincidente (`userId` da sessão deve bater com `state.userId`, mitigando Login CSRF).
- **Query params:** `code`, `state`, `error`, `error_description`, `shop_id` (Shopee).
- **Comportamentos e Redirects para `/configuracoes/marketplaces`:**
  - Cancelamento (`error=access_denied` ou ausência de `code`): não persiste conta e redireciona `302` para `/configuracoes/marketplaces?oauth=cancelled&channel=<slug>`.
  - `state` inválido, expirado (`> 10 min`) ou já consumido: retorna HTTP `400` em chamadas API ou redireciona `302` para `/configuracoes/marketplaces?oauth=error&code=INVALID_OAUTH_STATE` quando navegação browser (com suporte explícito a retorno JSON `400` quando header `Accept: application/json` ou formato programático de teste). *Nota:* garantir que a rota rejeite com status `400` para `state` inválido/expirado conforme critério de `RF-02` / `EC-02`, ou forneça redirecionamento seguro parametrizado para navegador conforme cabeçalho `Accept` / parâmetro de formato, mantendo código HTTP `400` verificável em testes de contrato!
  - Conflito `RN-06` (`externalSellerId` já ativo em outro `userId`): redireciona/retorna `409 STORE_ALREADY_CONNECTED` com mensagem clara orientando desconexão prévia na outra conta ou contato com suporte.
  - Sucesso: salva conexão `ACTIVE` com `lastSyncAt = null` e redireciona `302` para `/configuracoes/marketplaces?oauth=success&channel=<slug>`.
- **Timeouts e Retries:** Troca de tokens e consulta de loja aplicam timeout de `10 s` e até `2` retentativas para HTTP `5xx` ou erro transitório de rede (`EC-04`), respeitando `Retry-After` em HTTP `429`.

### 2.4 `PATCH /api/marketplaces/connections/[id]`

Atualiza o apelido (`customLabel`) de uma conexão pertencente ao usuário autenticado.

- **Body (JSON):** `{ "customLabel": string | null }` (trim, máximo 60 caracteres; string vazia normalizada para `null`).
- **Erros:** `401`, `400 VALIDATION_ERROR`, `404 CONNECTION_NOT_FOUND` (inclui tentativa de editar conexão de outro usuário).
- **Resposta `200 OK`:** `{ "connection": PublicMarketplaceConnectionDto }`.

### 2.5 `POST /api/marketplaces/connections/[id]/disconnect`

Desconecta manualmente a loja preservando o registro histórico (`RF-05`, `RN-04`).

- **Body (JSON):** `{ "confirm": true }`.
- **Comportamento:** Remove `accessTokenEncrypted`, `refreshTokenEncrypted`, `tokenExpiresAt` e `refreshExpiresAt` (define `null`), altera `status` para `DISCONNECTED`, registra `MarketplaceAuditLog(DISCONNECTED)`.
- **Idempotência:** Se já estiver `DISCONNECTED`, retorna `200 OK` com a conexão atualizada sem erro.
- **Erros:** `400 VALIDATION_ERROR` (sem `confirm: true`), `401`, `404 CONNECTION_NOT_FOUND`.

### 2.6 `POST /api/marketplaces/connections/[id]/refresh`

Aciona renovação sob demanda (ou validação de token) usando `MarketplaceTokenManager` com lock *single-flight*.

- **Autenticação e Trava:** Exige sessão ativa + propriedade da conexão + `assertActiveSubscription`.
- **Comportamento:** Se o token ainda estiver longe do vencimento (> 5 min), pode forçar refresh ou retornar estado atual; em caso de revogação pelo marketplace, transita a conexão para `REAUTH_REQUIRED`, limpa `lastError` com mensagem segura e retorna `409 MARKETPLACE_REAUTH_REQUIRED`.
