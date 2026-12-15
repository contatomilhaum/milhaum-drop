# Contrato de Interface: Adaptadores OAuth 2.0 dos Marketplaces Externos

> Identificador: `002-marketplace-connections`
> Data: `2026-12-14`
> Escopo: Contratos externos consumidos por `src/modules/marketplaces/adapters/` para Mercado Livre, Shopee e TikTok Shop.

## 1. Interface interna unificada (`MarketplaceOAuthAdapter`)

Todos os adaptadores implementam o mesmo contrato TypeScript em `src/modules/marketplaces/types.ts`:
- `buildAuthorizationUrl({ state, codeChallenge, redirectUri }): string`
- `exchangeCode({ code, codeVerifier, redirectUri, shopId? }): Promise<MarketplaceTokenSet>`
- `refreshAccessToken({ refreshToken, externalSellerId }): Promise<MarketplaceTokenSet>`
- `fetchSellerProfile({ accessToken, externalSellerId? }): Promise<{ externalSellerId: string; storeName: string }>`

Todas as chamadas HTTP de rede passam pelo helper compartilhado `fetchWithMarketplaceResilience`:
- **Timeout:** `10_000 ms` por tentativa via `AbortController`.
- **Retentativas (troca, refresh e perfil):** até `2` retries adicionais com backoff (`250 ms`, `750 ms`) apenas para timeout, falha de transporte ou HTTP `5xx`; para HTTP `429`, respeita `Retry-After` (limitado a janela segura) ou backoff exponencial.
- **Erros definitivos (`400`, `401`, `403`):** não sofrem retry; em fluxo de refresh, são classificados como `MarketplaceTokenRevokedError` para transitar a conta para `REAUTH_REQUIRED`.

## 2. Mercado Livre (`MERCADO_LIVRE`)

- **Credenciais:** `ML_CLIENT_ID`, `ML_CLIENT_SECRET`, flag `ENABLE_ML`.
- **Authorize URL:** `https://auth.mercadolivre.com.br/authorization`
  - Params: `response_type=code`, `client_id`, `redirect_uri`, `state`, `code_challenge`, `code_challenge_method=S256`.
- **Token Exchange / Refresh:** `POST https://api.mercadolibre.com/oauth/token` (`application/x-www-form-urlencoded`)
  - Exchange: `grant_type=authorization_code`, `client_id`, `client_secret`, `code`, `redirect_uri`, `code_verifier`.
  - Refresh: `grant_type=refresh_token`, `client_id`, `client_secret`, `refresh_token`.
  - Retorno esperado: `access_token`, `refresh_token`, `expires_in` (segundos), `user_id`.
- **Perfil da loja:** `GET https://api.mercadolibre.com/users/me` (`Authorization: Bearer <access_token>`) → `id` (`externalSellerId`), `nickname` (`storeName`).

## 3. Shopee Open Platform v2 (`SHOPEE`)

- **Credenciais:** `SHOPEE_PARTNER_ID`, `SHOPEE_PARTNER_KEY`, flag `ENABLE_SHOPEE`.
- **Assinatura HMAC-SHA256:**
  - Endpoints públicos de auth (`/api/v2/shop/auth_partner`, `/api/v2/auth/token/get`, `/api/v2/auth/access_token/get`): `sign = hmac_sha256(partner_key, "${partner_id}${path}${timestamp}")`.
  - Endpoints de loja (`/api/v2/shop/get_shop_info`): `sign = hmac_sha256(partner_key, "${partner_id}${path}${timestamp}${access_token}${shop_id}")`.
- **Authorize URL:** `https://partner.shopeemobile.com/api/v2/shop/auth_partner` com `partner_id`, `timestamp`, `sign`, `redirect` (contendo `?state=<state>`).
- **Callback:** retorna `code`, `shop_id` e `state`.
- **Token Exchange / Refresh:** `POST https://partner.shopeemobile.com/api/v2/auth/token/get` e `POST https://partner.shopeemobile.com/api/v2/auth/access_token/get` com `partner_id`, `shop_id`, `code`/`refresh_token`, retornando `access_token`, `refresh_token`, `expire_in`.
- **Perfil da loja:** `GET https://partner.shopeemobile.com/api/v2/shop/get_shop_info` → `shop_name` (`storeName`), `shop_id` (`externalSellerId`).

## 4. TikTok Shop Partner API v2 (`TIKTOK_SHOP`)

- **Credenciais:** `TIKTOK_SHOP_APP_KEY`, `TIKTOK_SHOP_APP_SECRET`, flag `ENABLE_TIKTOK_SHOP`.
- **Authorize URL:** `https://services.tiktokshop.com/open/authorize` com `app_key`, `state`, `redirect_uri`.
- **Token Exchange / Refresh:**
  - `GET https://auth.tiktok-shops.com/api/v2/token/get` (`app_key`, `app_secret`, `auth_code`, `grant_type=authorized_code`)
  - `GET https://auth.tiktok-shops.com/api/v2/token/refresh` (`app_key`, `app_secret`, `refresh_token`, `grant_type=refresh_token`)
  - Retorno esperado (envelope `data`): `access_token`, `refresh_token`, `access_token_expire_in`, `refresh_token_expire_in`, `seller_name`.
- **Perfil da loja:** `GET https://open-api.tiktokglobalshop.com/authorization/202309/shops` (assinado com `app_secret` + header `x-tts-access-token`) → `data.shops[0].id` (`externalSellerId`), `data.shops[0].name` (`storeName`).
