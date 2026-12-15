# Investigation: Conexões de Marketplaces (Contas e OAuth)

> Identificador: `002-marketplace-connections`
> Data: `2026-12-14`
> Escopo: Pesquisa técnica sobre fluxos OAuth/assinatura de Mercado Livre, Shopee e TikTok Shop, criptografia de tokens e padrões de evolução sobre `001-user-authentication`.

## 1. Alinhamento com a base implementada (`001-user-authentication`)

A inspeção do código-fonte atual revelou os seguintes pontos de reaproveitamento direto:
- **Validação de ambiente (`src/lib/env.ts`):** Usa `zod` com cache (`getEnv()`) e padrão seguro de falha fechada em `NODE_ENV === "production"` (como `getSessionSecret()`). Será estendido para `MARKETPLACE_ENCRYPTION_KEY`, flags de canal e credenciais de parceiro.
- **Erros HTTP padronizados (`src/lib/http/error-response.ts`):** `AppError` já suporta `status`, `code`, `field` e `retryAfterSeconds` (emitindo cabeçalho `Retry-After` automaticamente). Ideal para retornar `403 SUBSCRIPTION_REQUIRED`, `409 STORE_ALREADY_CONNECTED`, `429` e `503`.
- **Trava de assinatura (`src/modules/auth/profile.service.ts`):** `ProfileService.assertActiveSubscription(user)` já lança `AppError(403, "SUBSCRIPTION_REQUIRED")` quando `user.accessTier !== "ACTIVE"`.
- **Autenticação no servidor (`src/lib/auth/require-session.ts`):** Protege Server Components e Route Handlers obtendo a sessão atual; `src/lib/db/prisma.ts` já exporta `prisma` e `anonymizeIp`.
- **Padrão OAuth existente (`src/modules/auth/google-oauth.service.ts`):** Já implementa `AbortController` com timeout de `10_000 ms`, PKCE (`S256`) e separação entre interface do cliente externo (`GoogleOAuthClient`) e serviço de domínio testável com repositórios em memória.

## 2. Peculiaridades dos protocolos OAuth dos 3 marketplaces

Embora o requisito trate os três canais sob uma jornada unificada ("Conectar > Autorizar > Callback > Ativa"), os protocolos oficiais diferem em pontos importantes que justificam o padrão *Adapter* (`MarketplaceOAuthAdapter`):

1. **Mercado Livre (Auth API / OAuth 2.0 + PKCE):**
   - Autorização: `https://auth.mercadolivre.com.br/authorization` com `response_type=code`, `client_id`, `redirect_uri`, `state` e suporte a `code_challenge`/`code_challenge_method=S256`.
   - Troca de código e refresh: `POST https://api.mercadolibre.com/oauth/token` (`grant_type=authorization_code` ou `refresh_token`, incluindo `code_verifier` quando PKCE utilizado).
   - Identificação da loja: `GET https://api.mercadolibre.com/users/me` com `Authorization: Bearer <access_token>` retorna `id` (numérico, convertido para string em `externalSellerId`) e `nickname` (`storeName`).
   - Peculiaridade crítica: o `refresh_token` do Mercado Livre possui uso único/rotativo (cada refresh emite um novo `refresh_token`), tornando essencial o controle de concorrência (*single-flight*) e persistência atômica do novo `refresh_token`.

2. **Shopee (Open Platform API v2):**
   - Autorização: `GET https://partner.shopeemobile.com/api/v2/shop/auth_partner` assinada com `partner_id`, `timestamp` (Unix segundos), `sign = HMAC-SHA256(partner_key, partner_id + path + timestamp)` e `redirect` (contendo `state` como query parameter na URL de retorno).
   - Callback retorna `code`, `shop_id` (identificador da loja na Shopee) e `state` preservado na query string da `redirect`.
   - Troca de código e refresh: `POST https://partner.shopeemobile.com/api/v2/auth/token/get` e `/api/v2/auth/access_token/get`, ambos assinados com `HMAC-SHA256(partner_key, partner_id + path + timestamp)` e corpo JSON contendo `code`/`refresh_token`, `shop_id`, `partner_id`.
   - Identificação da loja: `GET https://partner.shopeemobile.com/api/v2/shop/get_shop_info` assinado com `partner_id + path + timestamp + access_token + shop_id`, retornando `shop_name`.

3. **TikTok Shop (Partner API v2):**
   - Autorização: `https://services.tiktokshop.com/open/authorize?service_id=<app_key>&state=<state>` (ou `app_key` conforme região/app), retornando `code` e `state` ao callback.
   - Troca de código e refresh: `GET https://auth.tiktok-shops.com/api/v2/token/get` (e `/api/v2/token/refresh`) com `app_key`, `app_secret`, `auth_code` / `refresh_token`, `grant_type`.
   - Identificação da loja: `GET https://open-api.tiktokglobalshop.com/authorization/202309/shops` assinado com HMAC-SHA256 (`app_secret`) e header `x-tts-access-token`, retornando lista de lojas autorizadas (`id`, `name`, `cipher`).

## 3. Alternativas avaliadas

| Tema | Alternativa escolhida | Alternativas descartadas | Motivo da escolha |
|---|---|---|---|
| Armazenamento de tokens | AES-256-GCM em colunas `text` (`v1:<iv>:<tag>:<cipher>`) | Vault externo / KMS pago; tokens em claro; JWT assinado | Custo zero no MVP, segurança equivalente em repouso quando `MARKETPLACE_ENCRYPTION_KEY` fica isolada no ambiente Vercel/Neon, e versionável para rotação futura. |
| Unicidade de loja ativa entre usuários | Índice parcial único PostgreSQL `WHERE status <> 'DISCONNECTED'` | Verificação apenas via `SELECT` no serviço; `UNIQUE` absoluto incluindo desconectadas | Evita race condition entre usuários e permite preservar histórico da conta desconectada se a loja mudar de dono no futuro. |
| Refresh de tokens | Lazy refresh (margem 5 min antes de expirar) + endpoint proativo + *single-flight* por `connectionId` | Exigir cron externo desde o dia 1 | Funciona em chamadas web/CLI sem infraestrutura extra de fila no MVP e já expõe método pronto para job agendado futuro. |
| Estado OAuth anti-CSRF | Tabela `marketplace_oauth_states` no PostgreSQL com `stateHash` (SHA-256) | Apenas cookie `HttpOnly` | Cookies com `SameSite=Lax` ou restrições de redirect externo podem falhar ou não garantir uso único atômico contra replay em múltiplas abas. |

## 4. Padrões de resiliência e segurança aplicáveis

- **Timeout + Retry:** Toda chamada HTTP externa de OAuth/perfil usa `AbortController` de `10_000 ms` e até `2` retentativas com backoff curto (ex.: `250 ms`, `750 ms`) exclusivamente para erros transitórios (timeout, erro de rede, HTTP `5xx`) e respeito a `Retry-After` em HTTP `429`. Erros `400`/`401`/`403` (revogação ou código inválido) não são retentados na troca de código e, durante refresh, transitam imediatamente a conexão para `REAUTH_REQUIRED`.
- **Prevenção de regressão em `001-user-authentication`:** Nenhuma rota existente em `/api/auth/*` ou `/api/profile/*` é alterada; `AppShell` recebe apenas novo item de navegação e slot opcional para banner de alerta `REAUTH_REQUIRED`.

## 5. Fontes de referência consultadas

- `_reversa_sdd/sdd/marketplace-connections.md`
- `_reversa_sdd/addenda/001-user-authentication.md`
- `_reversa_sdd/handoff.md`
- `prisma/schema.prisma` e `src/modules/auth/*` (inspeção direta no repositório)
- Documentações públicas oficiais de referência de protocolo: Mercado Livre Auth (`developers.mercadolivre.com.br`), Shopee Open Platform v2 (`open.shopee.com`) e TikTok Shop Partner API v2 (`partner.tiktokshop.com`).
