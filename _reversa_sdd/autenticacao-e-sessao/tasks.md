# Autenticação e Sessão — Tarefas de Implementação

> Especificação executável gerada pelo Redator (`/reversa`, nível `essencial`).

## Pré-requisitos
- [ ] Modelos `User`, `Session`, `RateLimitBucket` e `AuthAuditLog` migrados no PostgreSQL (`prisma/schema.prisma`)
- [ ] Variáveis `DATABASE_URL`, `SESSION_SECRET` (>= 32 chars em produção), e opcionalmente `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` configuradas (`src/lib/env.ts`)

## Tarefas

- [ ] T-01, Implementar utilitários criptográficos (`hashPassword`, `verifyPassword`, `generateOpaqueToken`, `sha256Hex`)
  - Origem no legado: `src/lib/crypto/passwords.ts:1-50`
  - Critério de pronto: Senhas geram formato `scrypt:<salt>:<hex>` e validação usa `timingSafeEqual`
  - Confiança: 🟢

- [ ] T-02, Implementar `SessionService` com TTL de 30 dias e sliding refresh de 1 hora
  - Origem no legado: `src/modules/auth/session.service.ts:1-88`
  - Critério de pronto: `createSession`, `validateAndRefreshSession` e `revokeSession` operando com cookie `milhaum_session`
  - Confiança: 🟢

- [ ] T-03, Implementar `RateLimitService` para tentativas de login (5 falhas / 15 min)
  - Origem no legado: `src/modules/auth/rate-limit.service.ts:13-104`
  - Critério de pronto: Bloqueia chave de e-mail e IP por 15 min ao exceder 5 falhas e retorna `Retry-After`
  - Confiança: 🟢

- [ ] T-04, Implementar `AuthService` (`register`, `login`, `logout`) e schemas Zod
  - Origem no legado: `src/modules/auth/auth.service.ts:1-167`, `src/modules/auth/validators.ts:4-130`
  - Critério de pronto: Usuários nascem `DEMO`, contas Google-only são rejeitadas no login local e eventos são auditados
  - Confiança: 🟢

- [ ] T-05, Implementar `GoogleOAuthService` e `HttpGoogleOAuthClient` (PKCE S256)
  - Origem no legado: `src/modules/auth/google-oauth.service.ts:32-274`
  - Critério de pronto: Troca código com timeout 10s, exige `emailVerified`, vincula contas existentes e cria sessão
  - Confiança: 🟢

- [ ] T-06, Expor Route Handlers `/api/auth/{register,login,logout,session,google,google/callback}` e guardas SSR/API
  - Origem no legado: `src/app/api/auth/*`, `src/lib/auth/require-session.ts:8-67`
  - Critério de pronto: Rotas sem sessão retornam 401 em APIs e redirecionam `/login` nas páginas
  - Confiança: 🟢

## Tarefas de Teste
- [ ] TT-01, Cadastro local e criação de sessão `DEMO` com e-mail normalizado
- [ ] TT-02, Bloqueio HTTP 429 após >5 falhas de login e reset após login válido
- [ ] TT-03, Rejeição de conta Google-only no login por senha e vinculação automática por `emailVerified`
- [ ] TT-04, Sliding refresh de sessão apenas quando `lastSeenAt` supera 1 hora

## Ordem Sugerida
1. T-01 e T-02 formam a base de criptografia e sessão.
2. T-03 e T-04 completam autenticação local e proteção de força bruta.
3. T-05 e T-06 conectam Google OAuth e endpoints HTTP.

## Lacunas Pendentes (🔴)
Nenhuma lacuna bloqueante identificada nesta unit; apenas melhoria futura de rate limit distribuído (🟡).
