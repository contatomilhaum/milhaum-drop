# Data Delta: Painel Administrador — Fundação de Acesso e Gestão de Usuários

> Identificador: `009-admin-panel-users`
> Data: `2026-12-22`
> Referência base: `prisma/schema.prisma` (após migração `0010_analytics_indexes_and_audit`)
> Nova migração planejada: `prisma/migrations/0011_admin_role_and_audit/migration.sql`

## 1. Novo Enum

```prisma
enum UserRole {
  USER
  ADMIN
}
```

## 2. Alteração na Tabela Existente `users` (`model User`)

| Campo Prisma | Coluna SQL | Tipo | Nulo | Padrão | Origem |
|--------------|------------|------|------|--------|--------|
| `role` | `role` | `UserRole` (`"UserRole"`) | Não | `'USER'` | Novo (`RF-01`, `RN-01`) |

### Novas relações em `User`
- `adminActionsPerformed AdminAuditLog[] @relation("AdminAuditActor")`
- `adminActionsTargeted  AdminAuditLog[] @relation("AdminAuditTarget")`

### Novos índices em `users`
- `@@index([role, accessTier, createdAt])` — acelera filtros combinados e contadores do resumo em `/admin` e `/admin/usuarios`.
- `@@index([accessTier, createdAt])` — acelera filtro apenas por `accessTier` com ordenação recente.

*(Nota: `email` já possui índice `UNIQUE`, garantindo buscas e promoções CLI eficientes.)*

## 3. Nova Tabela `admin_audit_logs` (`model AdminAuditLog`)

| Campo Prisma | Coluna SQL | Tipo SQL | Nulo | Observação |
|--------------|------------|----------|------|------------|
| `id` | `id` | `UUID` | Não | PK (`default(uuid())`) |
| `actorUserId` | `actor_user_id` | `UUID` | Sim | FK `users(id)` `ON DELETE SET NULL` (`null` em comando CLI) |
| `targetUserId` | `target_user_id` | `UUID` | Sim | FK `users(id)` `ON DELETE SET NULL` |
| `eventType` | `event_type` | `VARCHAR(64)` | Não | `ADMIN_ACCESS_DENIED`, `ADMIN_USER_TIER_CHANGED`, `ADMIN_USER_ROLE_CHANGED`, `ADMIN_USER_PII_REVEALED`, `ADMIN_ROLE_PROMOTED_CLI` |
| `ipAnonymized` | `ip_anonymized` | `VARCHAR(64)` | Sim | Mesmo padrão dos demais `*_audit_logs` |
| `metadata` | `metadata` | `JSONB` | Sim | `{ previousTier, nextTier, reason }` / `{ previousRole, nextRole, reason }` / `{ route }` — **sem** senhas, tokens ou valores brutos de PII |
| `createdAt` | `created_at` | `TIMESTAMPTZ(6)` | Não | `DEFAULT CURRENT_TIMESTAMP` |

### Índices em `admin_audit_logs`
- `@@index([actorUserId, createdAt])`
- `@@index([targetUserId, createdAt])`
- `@@index([eventType, createdAt])`

## 4. Campos Removidos ou Alterados Destrutivamente

- **Nenhum.** A migração é 100% aditiva e compatível com dados existentes: todas as contas previamente cadastradas recebem automaticamente `role = 'USER'` sem downtime nem perda de dados.

## 5. SQL da Migração `0011_admin_role_and_audit`

```sql
-- CreateEnum
CREATE TYPE "UserRole" AS ENUM ('USER', 'ADMIN');

-- AlterTable
ALTER TABLE "users"
ADD COLUMN "role" "UserRole" NOT NULL DEFAULT 'USER';

-- CreateTable
CREATE TABLE "admin_audit_logs" (
    "id" UUID NOT NULL,
    "actor_user_id" UUID,
    "target_user_id" UUID,
    "event_type" VARCHAR(64) NOT NULL,
    "ip_anonymized" VARCHAR(64),
    "metadata" JSONB,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "admin_audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "users_role_access_tier_created_at_idx" ON "users"("role", "access_tier", "created_at");

-- CreateIndex
CREATE INDEX "users_access_tier_created_at_idx" ON "users"("access_tier", "created_at");

-- CreateIndex
CREATE INDEX "admin_audit_logs_actor_user_id_created_at_idx" ON "admin_audit_logs"("actor_user_id", "created_at");

-- CreateIndex
CREATE INDEX "admin_audit_logs_target_user_id_created_at_idx" ON "admin_audit_logs"("target_user_id", "created_at");

-- CreateIndex
CREATE INDEX "admin_audit_logs_event_type_created_at_idx" ON "admin_audit_logs"("event_type", "created_at");

-- AddForeignKey
ALTER TABLE "admin_audit_logs"
ADD CONSTRAINT "admin_audit_logs_actor_user_id_fkey"
FOREIGN KEY ("actor_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "admin_audit_logs"
ADD CONSTRAINT "admin_audit_logs_target_user_id_fkey"
FOREIGN KEY ("target_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
```

## 6. Delta em Contratos Internos (TypeScript / DTOs)

- `src/modules/auth/types.ts`:
  - Adicionar `export type UserRole = "USER" | "ADMIN";`
  - Adicionar `role: UserRole;` em `UserRecord` e `PublicUserDto`.
  - Opcional em `createUser`: `role?: UserRole;` (default `"USER"`).
- `src/modules/auth/profile.service.ts`:
  - Atualizar `toPublicUserDto` para incluir `role: user.role`.
- `src/modules/admin/types.ts`:
  - `AdminOverviewDto`
  - `AdminUserListItemDto` (sem CPF, telefone, data de nascimento ou endereço)
  - `AdminUserDetailDto` (PII mascarada + contagens de vínculos + métodos de login)
  - `AdminUserPiiRevealDto` (PII integral, retornado apenas por `POST .../reveal-pii`)
  - `AdminAuditEventType`
  - `AdminRepository`
