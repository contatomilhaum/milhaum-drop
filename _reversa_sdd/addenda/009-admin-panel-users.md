# Adendo de Entrega: Painel Administrador — Fundação de Acesso e Gestão de Usuários

> Identificador: `009-admin-panel-users`
> Data: `2026-12-22T15:52:03-03:00`
> Cenário: `legado`

## Vigência

Vigente desde 2026-12-22.

## Resumo da entrega

Foi entregue a fundação do painel **Administrador** (`src/modules/admin/`) e a área de **Gestão de Usuários** (`/admin` e `/admin/usuarios`) do **milhaum**, introduzindo Controle de Acesso Baseado em Papéis (`UserRole`: `USER` padrão | `ADMIN`), link exclusivo **Administrador** (sublink **Usuários**) no menu lateral desktop e móvel visível somente para contas `ADMIN`, guardas server-side (`requireAdminPageSession` redirecionando `USER` silenciosamente para `/` com auditoria; `requireAdminApiSession` retornando HTTP `401`/`403` auditado), listagem paginada sem dados pessoais sensíveis, detalhe com PII mascarada por padrão e botão **Revelar dados** auditado (`POST /api/admin/users/[id]/reveal-pii`), alteração de `accessTier` (`DEMO` ↔ `ACTIVE`) com justificativa opcional, alteração de `role` (`USER` ↔ `ADMIN`) em transação `Serializable` com proteção contra auto-rebaixamento e último `ADMIN` (HTTP `409`), tabela `admin_audit_logs` (migração `0011_admin_role_and_audit`) e CLI manual idempotente `scripts/promote-admin.mjs` (`npm run admin:promote -- <email>`). Todas as **22 ações** previstas em `actions.md` foram concluídas e registradas em `progress.jsonl`, com `typecheck` limpo, `29/29` arquivos de teste (`103/103` testes) verdes e `next build` aprovado. As áreas de Produtos do Dropshipping (`010-admin-dropshipping-catalog`) e Pedidos para Fabricantes (`011-admin-supplier-orders`) foram separadas em features subsequentes.

## Impacto por artefato da extração

| Artefato | Seção | Tipo de impacto | Delta |
|---|---|---|---|
| `_reversa_sdd/architecture.md` | `#1-stack-tecnológica-e-topologia` | `componente-novo` | Passou a incluir o sétimo módulo de domínio `admin` (`src/modules/admin/`) com factory `createAdminModule()`, mascaramento server-side (`masking.ts`), guardas em `src/lib/auth/require-admin.ts` e gestão transacional de papéis (ver `legacy-impact.md` da feature). |
| `_reversa_sdd/architecture.md` | `#2-diagrama-entidade-relacionamento-erd-embutido` | `delta-de-dados` | Passou a incluir o enum `UserRole` (`USER`, `ADMIN`), a coluna `users.role` (`DEFAULT 'USER'`), dois índices compostos em `users` e a tabela `admin_audit_logs` via migração `0011_admin_role_and_audit`. |
| `_reversa_sdd/domain.md` | `#4-modelo-de-acesso-matriz-simplificada` | `regra-alterada` | O modelo de acesso passou a combinar isolamento por `userId`, nível de assinatura `AccessTier` (`DEMO` \| `ACTIVE`) e papel administrativo `UserRole` (`USER` \| `ADMIN`), mantendo independência entre `role` e `accessTier`. |
| `_reversa_sdd/domain.md` | `#5-lacunas-e-pontos-pendentes-lacuna` | `regra-alterada` | A lacuna de ausência de painel administrativo para promoção `DEMO` ↔ `ACTIVE` passou a estar resolvida por `/admin/usuarios` e `PATCH /api/admin/users/[id]/access-tier`. |
| `_reversa_sdd/code-analysis.md` | `#21-módulo-auth-srcmodulesauth` | `regra-alterada` | `UserRecord`, `PublicUserDto`, `toPublicUserDto`, `PrismaAuthRepository` e `InMemoryAuthRepository` passaram a propagar `role: UserRole` (`"USER"` padrão). |
| `_reversa_sdd/inventory.md` | `#4-pontos-de-entrada-e-configurações` | `delta-de-contrato-externo` | Adicionados 6 Route Handlers REST em `/api/admin/**` (`overview`, `users`, `users/[id]`, `users/[id]/reveal-pii`, `users/[id]/access-tier` e `users/[id]/role`) e o comando CLI `npm run admin:promote -- <email>` (`scripts/promote-admin.mjs`). |
| `_reversa_sdd/inventory.md` | `#4-pontos-de-entrada-e-configurações` | `componente-novo` | Adicionadas as páginas `/admin` e `/admin/usuarios`, os componentes `AdminUsersClient.tsx` e `AdminUserDetailDrawer.tsx`, e o grupo exclusivo **Administrador** em `AppShell.tsx`. |

## Regras sob vigilância

- `W001`, `W002`, `W003` — detalhes completos em `_reversa_forward/009-admin-panel-users/regression-watch.md`.

## Fontes

- `_reversa_forward/009-admin-panel-users/legacy-impact.md`
- `_reversa_forward/009-admin-panel-users/regression-watch.md`
- `_reversa_forward/009-admin-panel-users/requirements.md`
- `_reversa_forward/009-admin-panel-users/progress.jsonl`