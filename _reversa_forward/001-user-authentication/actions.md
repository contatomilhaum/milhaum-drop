# Actions: Autenticação, Cadastro de Usuário e Perfil PWA

> Identificador: `001-user-authentication`
> Data: `2026-12-14`
> Roadmap: `_reversa_forward/001-user-authentication/roadmap.md`

## Resumo

| Métrica | Valor |
|---------|-------|
| Total de ações | 33 |
| Paralelizáveis (`[//]`) | 23 |
| Maior cadeia de dependência | 8 |

## Fase 1, Preparação

| ID | Descrição | Dependências | Paralelismo | Arquivo alvo | Confidência | Status |
|----|-----------|--------------|-------------|--------------|-------------|--------|
| T001 | Inicializar projeto Next.js (App Router, TypeScript, Tailwind CSS) com `vitest` e `zod` | - | - | `package.json` | 🟢 | [X] |
| T002 | Configurar `.env.example` e parser tipado de variáveis de ambiente e segredos | T001 | [//] | `src/lib/env.ts` | 🟢 | [X] |
| T003 | Configurar Prisma ORM para PostgreSQL com schema inicial completo de `data-delta.md` | T001 | [//] | `prisma/schema.prisma` | 🟢 | [X] |
| T004 | Criar cliente singleton Prisma e helper de anonimização de endereço IP | T003 | - | `src/lib/db/prisma.ts` | 🟢 | [X] |
| T005 | Configurar manifesto PWA (`manifest.ts`), ícones e Service Worker sem cache de rotas `/api/*` | T001 | [//] | `src/app/manifest.ts` | 🟡 | [X] |

## Fase 2, Testes

| ID | Descrição | Dependências | Paralelismo | Arquivo alvo | Confidência | Status |
|----|-----------|--------------|-------------|--------------|-------------|--------|
| T006 | Criar testes unitários de CPF (módulo 11), CEP, telefone, nascimento e completude do perfil | T001 | [//] | `tests/unit/profile-validation.test.ts` | 🟢 | [X] |
| T007 | Criar testes unitários de derivação de senha, sessão deslizante 30 dias e força bruta (5/15 min) | T004 | [//] | `tests/unit/auth-session-security.test.ts` | 🟡 | [X] |
| T008 | Criar testes unitários de recuperação de senha (30 min, uso único, 3/60 min, 60 s, Google-only) | T004 | [//] | `tests/unit/password-reset.test.ts` | 🟢 | [X] |
| T009 | Criar testes unitários do fluxo Google OAuth (PKCE, `state`, `email_verified`, timeout 10 s) | T004 | [//] | `tests/unit/google-oauth.test.ts` | 🟢 | [X] |
| T010 | Criar testes de contrato dos endpoints `/api/auth/*`, `/api/profile/*` e trava `DEMO` vs `ACTIVE` | T004 | [//] | `tests/integration/auth-api.test.ts` | 🟢 | [X] |

## Fase 3, Núcleo

| ID | Descrição | Dependências | Paralelismo | Arquivo alvo | Confidência | Status |
|----|-----------|--------------|-------------|--------------|-------------|--------|
| T011 | Implementar derivação/verificação segura de senhas e hash SHA-256 de tokens opacos | T001 | [//] | `src/lib/crypto/passwords.ts` | 🟡 | [X] |
| T012 | Implementar validadores de domínio (CPF módulo 11, telefone, CEP, data de nascimento, senha) | T006 | [//] | `src/modules/auth/validators.ts` | 🟢 | [X] |
| T013 | Implementar serviço persistente de rate limiting (`RateLimitBucket` e `PasswordResetQuota`) | T004 | [//] | `src/modules/auth/rate-limit.service.ts` | 🟡 | [X] |
| T014 | Implementar serviço de auditoria LGPD (`AuthAuditLog`) sem armazenar segredos ou PII | T004 | [//] | `src/modules/auth/audit.service.ts` | 🟡 | [X] |
| T015 | Implementar serviço de sessão opaca em cookie `HttpOnly` com janela deslizante de 30 dias | T004, T011 | - | `src/modules/auth/session.service.ts` | 🟢 | [X] |
| T016 | Implementar serviço de cadastro/login e-mail e senha (`409`, `429`, bloqueio Google-only) | T007, T011, T013, T014, T015 | - | `src/modules/auth/auth.service.ts` | 🟢 | [X] |
| T017 | Implementar serviço de recuperação/redefinição de senha (30 min, 3/60 min, 60 s, aviso Google-only) | T008, T011, T013, T014 | - | `src/modules/auth/password-reset.service.ts` | 🟢 | [X] |
| T018 | Implementar cliente Google OAuth 2.0 (PKCE, `state`, timeout 10 s) e vinculação por e-mail | T009, T014, T015 | - | `src/modules/auth/google-oauth.service.ts` | 🟢 | [X] |
| T019 | Implementar serviço de perfil, cálculo `temCpf`/`profileCompleted` e guarda `assertActiveSubscription` | T012, T014 | - | `src/modules/auth/profile.service.ts` | 🟢 | [X] |
| T020 | Implementar adaptador Resend API (timeout 10 s, `Idempotency-Key` e preview mock local) | T002 | [//] | `src/lib/email/resend.ts` | 🟢 | [X] |

## Fase 4, Integração

| ID | Descrição | Dependências | Paralelismo | Arquivo alvo | Confidência | Status |
|----|-----------|--------------|-------------|--------------|-------------|--------|
| T021 | Criar Route Handlers de cadastro (`POST /api/auth/register`) e login (`POST /api/auth/login`) | T010, T016 | [//] | `src/app/api/auth/register/route.ts` | 🟢 | [X] |
| T022 | Criar Route Handlers de sessão (`GET /api/auth/session`) e logout (`POST /api/auth/logout`) | T010, T015 | [//] | `src/app/api/auth/session/route.ts` | 🟢 | [X] |
| T023 | Criar Route Handlers Google OAuth (`GET /api/auth/google` e `GET /api/auth/google/callback`) | T010, T018 | [//] | `src/app/api/auth/google/callback/route.ts` | 🟢 | [X] |
| T024 | Criar Route Handlers de recuperação (`POST /api/auth/forgot-password` e `reset-password`) | T010, T017, T020 | [//] | `src/app/api/auth/forgot-password/route.ts` | 🟢 | [X] |
| T025 | Criar Route Handlers de perfil (`GET/PUT /api/profile` e `GET /api/profile/completeness`) | T010, T019 | [//] | `src/app/api/profile/route.ts` | 🟢 | [X] |
| T026 | Implementar guarda de autenticação no servidor para proteção de rotas privadas e redirect `/login` | T015 | [//] | `src/lib/auth/require-session.ts` | 🟢 | [X] |
| T027 | Construir telas `/login` e `/cadastro` responsivas (360–1440 px) com botão Google e anti-duplo clique | T021, T023 | [//] | `src/app/(auth)/login/page.tsx` | 🟢 | [X] |
| T028 | Construir tela `/recuperar-senha` (solicitação neutra e redefinição por token) | T024 | [//] | `src/app/(auth)/recuperar-senha/page.tsx` | 🟢 | [X] |
| T029 | Construir tela `/perfil`, modal `CompletarPerfil` e shell inicial com indicador `DEMO` vs `ACTIVE` e logout | T022, T025, T026 | - | `src/components/auth/CompletarPerfilModal.tsx` | 🟢 | [X] |

## Fase 5, Polimento

| ID | Descrição | Dependências | Paralelismo | Arquivo alvo | Confidência | Status |
|----|-----------|--------------|-------------|--------------|-------------|--------|
| T030 | Padronizar serialização segura de erros HTTP sem vazar PII, hashes ou stack traces | T021, T022, T023, T024, T025 | [//] | `src/lib/http/error-response.ts` | 🟡 | [X] |
| T031 | Adicionar registro do Service Worker PWA e validar estados de loading/vazio/erro em 360–1440 px | T005, T027, T028, T029 | [//] | `src/components/pwa/RegisterServiceWorker.tsx` | 🟡 | [X] |
| T032 | Gerar e validar migração Prisma inicial e executar toda a suíte de testes automatizados | T003, T021, T022, T023, T024, T025 | - | `prisma/migrations` | 🟢 | [X] |
| T033 | Atualizar `onboarding.md` com passos finais validados de setup, migração e testes locais | T032 | - | `_reversa_forward/001-user-authentication/onboarding.md` | 🟢 | [X] |

## Notas de execução

- **2026-12-14:** Todas as 33 ações concluídas. Como o ambiente atual não possui instância PostgreSQL/Docker em execução nem `.env` preenchido, a migração inicial (`prisma/migrations/0001_init_user_authentication/migration.sql`) foi gerada e validada offline via `prisma migrate diff` + `prisma validate` + `prisma generate`, e a suíte `vitest` (5 arquivos, 14 testes) executou contra o repositório em memória `InMemoryAuthRepository` mantendo os mesmos contratos de `AuthRepository`.
- **Verificações executadas após última edição de código:** `npm.cmd run typecheck` (0 erros), `npm.cmd test` (5/5 arquivos, 14/14 testes passando) e `npm.cmd run build` (19 rotas compiladas com sucesso).

## Histórico de alterações

| Data | Alteração | Autor |
|------|-----------|-------|
| 2026-12-14 | Versão inicial gerada por `/reversa-to-do` | reversa |
| 2026-12-14 | Todas as 33 ações implementadas e marcadas `[X]` por `/reversa-coding` | reversa |
