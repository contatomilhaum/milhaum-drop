# Legacy Impact: Painel Administrador — Fundação de Acesso e Gestão de Usuários

> Identificador: `009-admin-panel-users`
> Data: `2026-12-22`
> Cenário: `legado`
> Política de edição do legado (`.reversa/reversa-config.json`): `allowLegacyEdits: true`, `allowedPaths: ["src/**", "scripts/**", "prisma/**", "public/**", "tests/**", "package.json", "package-lock.json", "tsconfig.json", "next.config.*", "postcss.config.*", "tailwind.config.*", "vitest.config.*", ".env.example", ".gitignore", "next-env.d.ts"]`
> Status: todas as **22 ações** (`T001`–`T022`) concluídas.

## 1. Tabela de arquivos afetados

| Arquivo afetado | Componente | Tipo | Severidade | Justificativa |
|-----------------|------------|------|------------|---------------|
| `prisma/schema.prisma` | `_reversa_sdd/architecture.md#2-diagrama-entidade-relacionamento-erd-embutido` | `delta-de-dados` | HIGH | Adiciona enum `UserRole`, coluna `User.role`, índices compostos e tabela `admin_audit_logs`. |
| `prisma/migrations/0011_admin_role_and_audit/migration.sql` | `_reversa_sdd/architecture.md#2-diagrama-entidade-relacionamento-erd-embutido` | `delta-de-dados` | HIGH | Migração SQL estritamente aditiva criando `UserRole`, `users.role` e `admin_audit_logs`. |
| `src/modules/auth/types.ts`, `src/modules/auth/profile.service.ts`, `src/modules/auth/prisma-auth.repository.ts`, `tests/helpers/in-memory-auth-repository.ts` | `_reversa_sdd/code-analysis.md#21-módulo-auth-srcmodulesauth` | `regra-alterada` | MEDIUM | Propaga `role: UserRole` (`"USER"` padrão) em `UserRecord` e `PublicUserDto`. |
| `src/modules/admin/**` (`types.ts`, `masking.ts`, `prisma-admin.repository.ts`, `admin.service.ts`, `index.ts`) | `_reversa_sdd/architecture.md#1-stack-tecnológica-e-topologia` | `componente-novo` | HIGH | Sétimo módulo de domínio com mascaramento server-side, gestão de `accessTier`/`role`, transação `Serializable` e auditoria. |
| `src/lib/auth/require-admin.ts` | `_reversa_sdd/code-analysis.md#21-módulo-auth-srcmodulesauth` | `componente-novo` | HIGH | Guardas de servidor `requireAdminPageSession` (redirect `/` + auditoria) e `requireAdminApiSession` (`401`/`403` + auditoria). |
| `src/app/api/admin/**` (`overview`, `users`, `users/[id]`, `users/[id]/reveal-pii`, `users/[id]/access-tier`, `users/[id]/role`) | `_reversa_sdd/inventory.md#4-pontos-de-entrada-e-configurações` | `delta-de-contrato-externo` | HIGH | 6 novos Route Handlers REST administrativos protegidos por RBAC e auditoria. |
| `src/components/auth/AppShell.tsx` | `_reversa_sdd/inventory.md#4-pontos-de-entrada-e-configurações` | `regra-alterada` | MEDIUM | Exibe grupo **Administrador** (sublink **Usuários** → `/admin/usuarios`) exclusivamente para `user.role === "ADMIN"`. |
| `src/app/admin/layout.tsx`, `src/app/admin/page.tsx`, `src/app/admin/usuarios/page.tsx`, `src/components/admin/*` | `_reversa_sdd/inventory.md#4-pontos-de-entrada-e-configurações` | `componente-novo` | MEDIUM | Páginas `/admin` e `/admin/usuarios` com tabela responsiva, drawer de detalhe, PII mascarada e botão **Revelar dados**. |
| `scripts/promote-admin.mjs`, `package.json` | `_reversa_sdd/inventory.md#4-pontos-de-entrada-e-configurações` | `componente-novo` | MEDIUM | CLI manual idempotente `npm run admin:promote -- <email>` para provisionar o primeiro `ADMIN` com auditoria `ADMIN_ROLE_PROMOTED_CLI`. |
| `tests/helpers/in-memory-admin-repository.ts`, `tests/unit/admin-masking.test.ts`, `tests/unit/admin-service.test.ts`, `tests/unit/promote-admin-cli.test.ts`, `tests/integration/admin-api.test.ts` | `_reversa_sdd/architecture.md#4-dívidas-técnicas-e-pontos-de-atenção` | `componente-novo` | LOW | Cobertura automatizada de mascaramento, regras de negócio, CLI manual, `401`/`403`, `reveal-pii` e `409`. |

## 2. Diff conceitual por componente

- **Modelo de Dados (`users` + `admin_audit_logs`):** A tabela `users` recebeu `role` (`USER` default | `ADMIN`) sem alterar ou remover colunas existentes. Foi criada `admin_audit_logs` seguindo o padrão dos demais logs de domínio (`actor_user_id`, `target_user_id`, `event_type`, `ip_anonymized`, `metadata`, `created_at`).
- **Módulo `auth`:** Minimamente estendido para expor `role` em `UserRecord` e `PublicUserDto`, permitindo ao `AppShell` exibir ou ocultar o menu administrativo sem requisições extras.
- **Módulo `admin` (novo):** Centraliza listagem sem PII, detalhe com PII mascarada, revelação auditada (`POST .../reveal-pii`), alteração de `accessTier` com justificativa opcional e alteração de `role` em transação `Serializable` com bloqueio de auto-rebaixamento e do último `ADMIN`.
- **Apresentação e Navegação:** `AppShell.tsx` filtra `NAV_ENTRIES` por `adminOnly` e `user.role === "ADMIN"`. As páginas `/admin` e `/admin/usuarios` redirecionam usuários comuns silenciosamente para `/` e gravam `ADMIN_ACCESS_DENIED`.

## 3. Preservadas

- `RN-AUTH-01`: todo novo usuário continua iniciando com `accessTier = "DEMO"`.
- `RN-AUTH-02`: contas Google-only mantêm isolamento de senha e fluxo de orientação.
- `RN-AUTH-03`: proteção contra força bruta (5 falhas / 15 min) e cotas de reset intactas.
- `RN-AUTH-04`: sessão deslizante `milhaum_session` de 30 dias preservada (e reutilizada pelas guardas admin).
- `RN-AUTH-05`: validação e unicidade de CPF e completude de perfil intactas.
- `RN-MKT-01`, `RN-MKT-02`, `RN-MKT-03`, `RN-MGT-*`, `RN-DRP-*`: inalteradas.

## 4. Modificadas

- `_reversa_sdd/domain.md#4-modelo-de-acesso-matriz-simplificada`: passa a incluir papel administrativo (`USER` | `ADMIN`) além do isolamento por `userId` e `AccessTier` (`DEMO` | `ACTIVE`), mantendo independência entre `role` e `accessTier`.
- `_reversa_sdd/domain.md#5-lacunas-e-pontos-pendentes-lacuna` (item 3): a lacuna de ausência de painel administrativo para promoção `DEMO` ↔ `ACTIVE` foi resolvida pela tela `/admin/usuarios` e endpoint `PATCH /api/admin/users/[id]/access-tier`.
