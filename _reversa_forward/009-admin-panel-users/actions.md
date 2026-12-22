# Actions: Painel Administrador — Fundação de Acesso e Gestão de Usuários

> Identificador: `009-admin-panel-users`
> Data: `2026-12-22`
> Roadmap: `_reversa_forward/009-admin-panel-users/roadmap.md`

## Resumo

| Métrica | Valor |
|---------|-------|
| Total de ações | 22 |
| Concluídas (`[X]`) | 22 |
| Pendentes (`[ ]`) | 0 |
| Paralelizáveis (`[//]`) | 17 |
| Maior cadeia de dependência | 7 (`T003 → T008 → T010 → T012 → T013 → T014 → T021`) |

## Fase 1, Preparação

| ID | Descrição | Dependências | Paralelismo | Arquivo alvo | Confidência | Status |
|----|-----------|--------------|-------------|--------------|-------------|--------|
| T001 | Adicionar enum `UserRole`, campo `User.role` (`@default(USER)`), relações, índices e modelo `AdminAuditLog` (`admin_audit_logs`) no schema Prisma | - | `[//]` | `prisma/schema.prisma` | 🟢 | `[X]` |
| T002 | Criar migração SQL aditiva `0011_admin_role_and_audit` com enum, coluna, tabela, índices e chaves estrangeiras | T001 | - | `prisma/migrations/0011_admin_role_and_audit/migration.sql` | 🟢 | `[X]` |
| T003 | Adicionar tipo `UserRole` e campo `role` em `UserRecord`, `PublicUserDto`, `createUser` e `toPublicUserDto` | - | `[//]` | `src/modules/auth/types.ts`, `src/modules/auth/profile.service.ts` | 🟢 | `[X]` |
| T004 | Atualizar repositórios de autenticação para persistir e inicializar `role: "USER"` por padrão | T003 | `[//]` | `src/modules/auth/prisma-auth.repository.ts`, `tests/helpers/in-memory-auth-repository.ts` | 🟢 | `[X]` |

## Fase 2, Testes

| ID | Descrição | Dependências | Paralelismo | Arquivo alvo | Confidência | Status |
|----|-----------|--------------|-------------|--------------|-------------|--------|
| T005 | Criar repositório em memória `InMemoryAdminRepository` com filtros, contagens, revelação de PII e proteção atômica do último `ADMIN` | T008 | `[//]` | `tests/helpers/in-memory-admin-repository.ts` | 🟢 | `[X]` |
| T006 | Escrever testes unitários dos helpers de mascaramento de PII (`cpf`, `phone`, `birthDate`, `address` e valores nulos) | T009 | `[//]` | `tests/unit/admin-masking.test.ts` | 🟢 | `[X]` |
| T007 | Escrever testes unitários de `AdminService` cobrindo `overview`, filtros/estado vazio, mascaramento, `reveal-pii` auditado, `accessTier` e erros `409` de `role` | T005, T011 | `[//]` | `tests/unit/admin-service.test.ts` | 🟢 | `[X]` |

## Fase 3, Núcleo

| ID | Descrição | Dependências | Paralelismo | Arquivo alvo | Confidência | Status |
|----|-----------|--------------|-------------|--------------|-------------|--------|
| T008 | Criar DTOs estritos (`AdminOverviewDto`, `AdminUserListItemDto`, `AdminUserDetailDto`, `AdminUserPiiRevealDto`), interface `AdminRepository` e schemas Zod | T003 | `[//]` | `src/modules/admin/types.ts` | 🟢 | `[X]` |
| T009 | Implementar helpers determinísticos de mascaramento server-side (`maskCpf`, `maskPhone`, `maskBirthDate`, `maskAddress`) | - | `[//]` | `src/modules/admin/masking.ts` | 🟢 | `[X]` |
| T010 | Implementar `PrismaAdminRepository` com paginação, filtros case-insensitive, contagens de vínculos, transação `Serializable` para `role` (mapeando `P2034` para `409`) e gravação em `admin_audit_logs` | T001, T008 | - | `src/modules/admin/prisma-admin.repository.ts` | 🟢 | `[X]` |
| T011 | Implementar `AdminService` com regras de negócio (`getOverview`, `listUsers`, `getUserDetail`, `revealUserPii`, `updateAccessTier`, `updateRole`, `logAccessDenied`) | T008, T009 | - | `src/modules/admin/admin.service.ts` | 🟢 | `[X]` |
| T012 | Criar factory `createAdminModule()` e reexportar tipos/helpers públicos do módulo `admin` | T010, T011 | - | `src/modules/admin/index.ts` | 🟢 | `[X]` |

## Fase 4, Integração

| ID | Descrição | Dependências | Paralelismo | Arquivo alvo | Confidência | Status |
|----|-----------|--------------|-------------|--------------|-------------|--------|
| T013 | Criar guardas `requireAdminPageSession()` (redirect `/login` sem sessão; redirect silencioso `/` + auditoria para `USER`) e `requireAdminApiSession()` (HTTP `401`/`403` + auditoria) | T012 | - | `src/lib/auth/require-admin.ts` | 🟢 | `[X]` |
| T014 | Criar Route Handlers `GET /api/admin/overview` e `GET /api/admin/users` | T013 | `[//]` | `src/app/api/admin/overview/route.ts`, `src/app/api/admin/users/route.ts` | 🟢 | `[X]` |
| T015 | Criar Route Handlers `GET /api/admin/users/[id]` e `POST /api/admin/users/[id]/reveal-pii` | T013 | `[//]` | `src/app/api/admin/users/[id]/route.ts`, `src/app/api/admin/users/[id]/reveal-pii/route.ts` | 🟢 | `[X]` |
| T016 | Criar Route Handlers `PATCH /api/admin/users/[id]/access-tier` e `PATCH /api/admin/users/[id]/role` | T013 | `[//]` | `src/app/api/admin/users/[id]/access-tier/route.ts`, `src/app/api/admin/users/[id]/role/route.ts` | 🟢 | `[X]` |
| T017 | Atualizar `AppShell.tsx` para exibir grupo **Administrador** (sublink **Usuários** → `/admin/usuarios`) exclusivamente quando `user.role === "ADMIN"` no desktop e móvel | T003 | `[//]` | `src/components/auth/AppShell.tsx` | 🟢 | `[X]` |
| T018 | Criar layout `/admin/layout.tsx` protegido por `requireAdminPageSession()` e página `/admin/page.tsx` com 4 contadores e atalho para **Usuários** | T013 | `[//]` | `src/app/admin/layout.tsx`, `src/app/admin/page.tsx` | 🟢 | `[X]` |
| T019 | Criar página `/admin/usuarios/page.tsx` e componentes `AdminUsersClient.tsx` e `AdminUserDetailDrawer.tsx` (busca, filtros, paginação, estado vazio, PII mascarada, botão **Revelar dados**, alteração de `accessTier`/`role` com confirmação e justificativa) | T013 | `[//]` | `src/app/admin/usuarios/page.tsx`, `src/components/admin/AdminUsersClient.tsx`, `src/components/admin/AdminUserDetailDrawer.tsx` | 🟢 | `[X]` |

## Fase 5, Polimento

| ID | Descrição | Dependências | Paralelismo | Arquivo alvo | Confidência | Status |
|----|-----------|--------------|-------------|--------------|-------------|--------|
| T020 | Criar CLI manual `scripts/promote-admin.mjs` (promoção idempotente, auditoria em `admin_audit_logs`, exit `1` para e-mail ausente/inválido) e adicionar script `admin:promote` em `package.json` | T001 | `[//]` | `scripts/promote-admin.mjs`, `package.json` | 🟢 | `[X]` |
| T021 | Criar testes de integração dos 6 endpoints `/api/admin/**` cobrindo `401`, `403` auditado, ausência de PII na listagem, mascaramento padrão, `reveal-pii` auditado, `accessTier` e erros `409` de `role` | T014, T015, T016 | `[//]` | `tests/integration/admin-api.test.ts` | 🟢 | `[X]` |
| T022 | Criar testes unitários para lógica de validação/promoção CLI de administrador (idempotência e falha em e-mail ausente) | T020 | `[//]` | `tests/unit/promote-admin-cli.test.ts` | 🟡 | `[X]` |

## Notas de execução

- Todas as 22 ações foram concluídas após o usuário liberar `"scripts/**"` em `.reversa/reversa-config.json`.

## Histórico de alterações

| Data | Alteração | Autor |
|------|-----------|-------|
| 2026-12-22 | Versão inicial gerada por `/reversa-to-do` | reversa |
| 2026-12-22 | Execução parcial por `/reversa-coding`: `T001`–`T019` e `T021` concluídas (`20/22`); `T020` e `T022` aguardando `"scripts/**"` em `.reversa/reversa-config.json` | reversa |
| 2026-12-22 | `T020` e `T022` concluídas após liberação de `"scripts/**"` (`22/22`) | reversa |
