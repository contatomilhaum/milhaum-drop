# Autenticação e Sessão — Design Técnico

> Especificação executável gerada pelo Redator (`/reversa`, nível `essencial`). Foca no **COMO** a unit `autenticacao-e-sessao` funciona.

## Interface

| Método | Caminho | Entrada | Saída | Status codes |
|--------|---------|---------|-------|--------------|
| POST | `/api/auth/register` | `{ name, email, password }` | `{ user: PublicUserDto }` + cookie `milhaum_session` | 201, 400, 409 |
| POST | `/api/auth/login` | `{ email, password }` | `{ user: PublicUserDto }` + cookie `milhaum_session` | 200, 400, 401, 429 |
| GET | `/api/auth/google` | — | Redirect para Google OAuth + cookies PKCE/state | 302, 503 |
| GET | `/api/auth/google/callback` | `code`, `state` (query) | Redirect autenticado + cookie `milhaum_session` | 302, 400, 403, 502 |
| POST | `/api/auth/logout` | Cookie `milhaum_session` | `{ ok: true }` + limpeza de cookie | 200 |
| GET | `/api/auth/session` | Cookie `milhaum_session` | `{ authenticated, user? }` | 200, 401 |

| Símbolo | Assinatura | Retorno | Observação |
|---------|-----------|---------|------------|
| `AuthService.register` | `(rawInput, context)` | `Promise<{ user, rawSessionToken }>` | Cria `User` `DEMO` + `Session` |
| `AuthService.login` | `(rawInput, context)` | `Promise<{ user, rawSessionToken }>` | Aplica `RateLimitService` + `verifyPassword` |
| `GoogleOAuthService.startLogin` | `(redirectUri)` | `{ authorizationUrl, state, codeVerifier }` | PKCE S256 |
| `GoogleOAuthService.handleCallback` | `(params)` | `Promise<{ user, rawSessionToken }>` | Vincula `googleSub` se e-mail existir |
| `SessionService.validateAndRefreshSession` | `(rawToken)` | `Promise<{ user, refreshed } \| null>` | Renova após 1h sem escrita excessiva |

## Fluxo Principal
1. **Cadastro Local (`src/modules/auth/auth.service.ts`):** Valida payload com `registerSchema`, normaliza e-mail, gera hash via `hashPassword` (`scrypt`), persiste `User` com `accessTier: "DEMO"`, cria sessão de 30 dias em `SessionService.createSession` e registra `REGISTER` em `AuthAuditLog`. 🟢
2. **Login Local (`src/modules/auth/auth.service.ts`):** Normaliza e-mail, executa `rateLimit.assertLoginAllowed`, verifica `user.passwordHash` (recusando contas Google-only) e `verifyPassword`. Em caso de sucesso, limpa falhas (`resetLoginFailures`), cria sessão e grava `LOGIN_SUCCESS`. 🟢
3. **Google OAuth PKCE (`src/modules/auth/google-oauth.service.ts`):** `startLogin` gera `state` e `codeChallenge` S256; `handleCallback` troca código por token (`timeout 10s`), valida `emailVerified`, busca por `googleSub` ou vincula por e-mail (`GOOGLE_LINKED`), ou cria usuário `DEMO`, gerando sessão e auditando `GOOGLE_LOGIN_SUCCESS`. 🟢
4. **Validação de Sessão (`src/lib/auth/require-session.ts`):** Server Components chamam `requirePageSession()` (redireciona `/login` se nulo) e APIs chamam `requireApiSession()` (lança `AppError` 401). 🟢

## Fluxos Alternativos
- **Falha de senha / Força bruta:** Incrementa `RateLimitBucket` (`login:email:<sha256>` e `login:ip:<anon>`); ao passar de `LOGIN_MAX_FAILURES` (5 em 15 min), grava `blockedUntil` de 15 min e retorna HTTP 429 `RATE_LIMITED`. 🟢
- **Configuração Google ausente:** Se `GOOGLE_CLIENT_ID` ou `GOOGLE_CLIENT_SECRET` não estiverem definidos, `HttpGoogleOAuthClient` responde HTTP 503 `GOOGLE_OAUTH_NOT_CONFIGURED`. 🟢

## Dependências
- `@prisma/client` via `PrismaAuthRepository` — persistência de `User`, `Session`, `RateLimitBucket` e `AuthAuditLog`.
- `zod` (`validators.ts`) — validação de entrada.
- `node:crypto` (`src/lib/crypto/passwords.ts`) — `scrypt`, `randomBytes`, `createHash`, `timingSafeEqual`.
- `src/lib/auth/cookies.ts` — leitura e gravação segura de cookie HTTP-only.

## Decisões de Design Identificadas

| Decisão | Evidência no código | Confiança |
|---------|---------------------|-----------|
| Armazenar apenas `SHA-256` do token de sessão no banco (nunca token puro) | `src/modules/auth/session.service.ts`, `src/lib/crypto/passwords.ts:48-50` | 🟢 |
| Sliding refresh espaçado em 1 hora (`SLIDING_REFRESH_INTERVAL_MS`) para evitar writes a cada request | `src/modules/auth/session.service.ts` | 🟢 |
| Rate limit persistido em PostgreSQL (`rate_limit_buckets`) em vez de Redis no MVP | `prisma/schema.prisma`, `src/modules/auth/rate-limit.service.ts` | 🟢 |

## Estado Interno
- **Sessão (`Session`):** `tokenHash` (unique), `expiresAt` (`now + 30 dias`), `lastSeenAt`, `ipAnonymized`, `userAgent`. 🟢
- **Rate Limit (`RateLimitBucket`):** `key` (`login:email:*` ou `login:ip:*`), `attempts`, `windowStartedAt`, `blockedUntil`. 🟢

## Observabilidade
- Todos os marcos gravam em `AuthAuditLog` via `AuditService.log` (`REGISTER`, `LOGIN_SUCCESS`, `LOGIN_FAILED`, `LOGIN_BLOCKED`, `GOOGLE_LINKED`, `GOOGLE_LOGIN_SUCCESS`, `GOOGLE_AUTH_FAILED`, `LOGOUT`) com IP anonimizado (`anonymizeIp`). 🟢

## Riscos e Lacunas
- 🟡 Rate limit em PostgreSQL pode gerar contenção sob picos severos de tentativas simultâneas; migração futura para store em memória distribuída permanece aberta.
