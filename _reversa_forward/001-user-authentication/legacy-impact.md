# Legacy Impact: Autenticação, Cadastro de Usuário e Perfil PWA

> Feature greenfield, sem legado pré-existente. Âncora: `prd.md` + specs SDD.
>
> - **Identificador:** `001-user-authentication`
> - **Data:** `2026-12-14`
> - **Política de edição (`.reversa/reversa-config.json`):** `allowLegacyEdits: true` | `allowedPaths`: `["src/**", "prisma/**", "public/**", "tests/**", "package.json", "package-lock.json", "tsconfig.json", "next.config.*", "postcss.config.*", "tailwind.config.*", "vitest.config.*", ".env.example", ".gitignore", "next-env.d.ts"]`

## 1. Mapeamento de arquivos criados

| Arquivo afetado | Componente (`_reversa_sdd/sdd/`) | Tipo | Severidade | Justificativa |
|---|---|---|---|---|
| `package.json`, `tsconfig.json`, `next.config.ts`, `postcss.config.mjs`, `vitest.config.ts`, `.env.example`, `.gitignore` | `user-authentication` (`prd.md#4-escopo-in`) | `componente-novo` | LOW | Scaffolding inicial da aplicação Next.js App Router + TypeScript + Tailwind CSS + Vitest. |
| `prisma/schema.prisma`, `prisma/migrations/0001_init_user_authentication/migration.sql`, `src/lib/db/prisma.ts` | `user-authentication` (`#9-modelo-de-dados`) | `componente-novo` | MEDIUM | Modelo relacional PostgreSQL inicial (`User`, `Session`, `PasswordResetToken`, `RateLimitBucket`, `PasswordResetQuota`, `AuthAuditLog`). |
| `src/app/manifest.ts`, `public/sw.js`, `public/icons/icon-192.svg`, `public/icons/icon-512.svg`, `src/components/pwa/RegisterServiceWorker.tsx` | `user-authentication` (`#7-requisitos-não-funcionais`) | `componente-novo` | LOW | Manifesto PWA instalável e Service Worker sem cache de rotas privadas/API. |
| `src/lib/env.ts`, `src/lib/crypto/passwords.ts`, `src/lib/http/error-response.ts`, `src/lib/email/resend.ts`, `src/lib/auth/cookies.ts`, `src/lib/auth/require-session.ts` | `user-authentication` (`#10-integrações-e-dependências`, `#12-segurança-e-privacidade`) | `componente-novo` | HIGH | Segurança de senhas/tokens, cookies `HttpOnly`, guarda de rotas privadas, sanitização de erros e adaptador Resend. |
| `src/modules/auth/*` (`types.ts`, `validators.ts`, `prisma-auth.repository.ts`, `rate-limit.service.ts`, `audit.service.ts`, `session.service.ts`, `auth.service.ts`, `password-reset.service.ts`, `google-oauth.service.ts`, `profile.service.ts`, `index.ts`) | `user-authentication` (`#6-requisitos-funcionais`) | `componente-novo` | HIGH | Camada de domínio desacoplada cobrindo cadastro, login, sessão deslizante 30 dias, Google OAuth PKCE, recuperação com cota/cooldown, trava `CompletarPerfil` e `AccessTier` (`DEMO` vs `ACTIVE`). |
| `src/app/api/auth/*`, `src/app/api/profile/*` | `user-authentication` (`#61-requisitos-principais`) | `componente-novo` | HIGH | Contratos HTTP REST para autenticação, OAuth Google, redefinição de senha, perfil e `/api/profile/completeness`. |
| `src/app/(auth)/*`, `src/app/page.tsx`, `src/app/perfil/page.tsx`, `src/components/auth/*` | `user-authentication` (`#8-design-e-interface`) | `componente-novo` | MEDIUM | Telas responsivas (360–1440 px) `/login`, `/cadastro`, `/recuperar-senha`, `/perfil`, shell inicial e modal reutilizável `CompletarPerfilModal`. |
| `tests/helpers/in-memory-auth-repository.ts`, `tests/unit/*.test.ts`, `tests/integration/auth-api.test.ts` | `user-authentication` (`#6-requisitos-funcionais`, `#11-edge-cases`) | `componente-novo` | LOW | Suíte automatizada cobrindo regras de negócio, segurança, OAuth, recuperação de senha e contratos. |

## 2. Diff conceitual por componente

- **`user-authentication` (`_reversa_sdd/sdd/user-authentication.md`):** Primeiro componente implementado no projeto greenfield **milhaum**. Estabelece a fundação Web Responsiva + PWA em Next.js App Router com camadas desacopladas (`src/app/` → `src/modules/auth/` → `src/lib/db/`), persistência PostgreSQL/Prisma, sessão opaca deslizante de 30 dias, login social exclusivo via Google OAuth 2.0 (PKCE), recuperação de senha via Resend com proteção para contas Google-only, controle de acesso inicial em modo demonstração (`DEMO`) e trava cadastral completa via `CompletarPerfilModal` (CPF, telefone, data de nascimento e endereço completo com CEP).

## 3. Preservadas

> Vazio — feature greenfield sem código ou regras de legado pré-existente extraídas em `_reversa_sdd/domain.md`.

## 4. Modificadas

> Vazio — feature greenfield sem código ou regras de legado pré-existente modificadas.
