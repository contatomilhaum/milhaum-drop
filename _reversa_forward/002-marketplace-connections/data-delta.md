# Data Delta: Conexões de Marketplaces (Contas e OAuth)

> Identificador: `002-marketplace-connections`
> Data: `2026-12-14`
> Base de referência: `prisma/schema.prisma` (entrega `001-user-authentication`) + `_reversa_sdd/sdd/marketplace-connections.md#9-modelo-de-dados` + `requirements.md`

## 1. Visão geral do delta

Sobre o schema atual em `prisma/schema.prisma` (`User`, `Session`, `PasswordResetToken`, `RateLimitBucket`, `PasswordResetQuota`, `AuthAuditLog`), esta feature adiciona os enums e tabelas necessários para gerenciar conexões OAuth multi-conta por canal, estados temporários anti-CSRF e trilha de auditoria específica de marketplaces, sem alterar nenhuma coluna das tabelas existentes da entrega `001-user-authentication`.

## 2. Enums novos

| Enum | Valores | Finalidade |
|---|---|---|
| `MarketplaceChannel` | `MERCADO_LIVRE`, `SHOPEE`, `TIKTOK_SHOP` | Restringe os canais suportados no MVP (`RN-01`, `RN-05`). |
| `MarketplaceConnectionStatus` | `ACTIVE`, `SYNCING`, `REAUTH_REQUIRED`, `DISCONNECTED` | Ciclo de vida operacional da conta conectada (`RF-02`, `RF-04`, `RF-05`, `RF-06`). |

## 3. Entidades novas e alterações em `User`

### 3.1 Alteração em `User` (Tabela `users`)

- **Novas relações virtuais no Prisma (sem alteração de colunas SQL em `users`):**
  - `marketplaceConnections MarketplaceConnection[]`
  - `marketplaceOAuthStates MarketplaceOAuthState[]`
  - `marketplaceAuditLogs MarketplaceAuditLog[]`

### 3.2 `MarketplaceConnection` (Tabela `marketplace_connections`)

| Campo | Tipo PostgreSQL / Prisma | Nulo? | Restrições / Padrão | Origem / Finalidade |
|---|---|---|---|---|
| `id` | `UUID` (`@id @default(uuid())`) | Não | PK | Identificador interno |
| `user_id` | `UUID` | Não | FK → `users.id` (`ON DELETE CASCADE`), indexado | Isolamento por vendedor (`RN-02`) |
| `marketplace` | `Enum MarketplaceChannel` | Não | — | Canal conectado |
| `external_seller_id` | `VARCHAR(128)` | Não | Identificador oficial da loja no canal | Unicidade por loja (`RN-01`, `RN-06`) |
| `store_name` | `VARCHAR(200)` | Não | Nome oficial retornado pela API do canal | Exibição padrão (`RF-02`, `RF-03`) |
| `custom_label` | `VARCHAR(60)` | Sim | Apelido opcional definido pelo usuário | Filtros globais (`RF-03`) |
| `access_token_encrypted` | `TEXT` | Sim | Formato `v1:<iv>:<tag>:<cipher>`; `NULL` quando `DISCONNECTED` | Segurança em repouso (`RF-02`, `RF-05`) |
| `refresh_token_encrypted` | `TEXT` | Sim | Formato `v1:<iv>:<tag>:<cipher>`; `NULL` quando `DISCONNECTED` ou se canal não emitir | Renovação automática (`RF-04`, `RF-05`) |
| `token_expires_at` | `TIMESTAMPTZ(6)` | Sim | `NULL` quando `DISCONNECTED` | Gatilho de lazy/proactive refresh (`RF-04`) |
| `refresh_expires_at` | `TIMESTAMPTZ(6)` | Sim | Nullable (alguns canais não informam ou expiram separadamente) | Diagnóstico de expiração (`RF-04`, `RF-07`) |
| `status` | `Enum MarketplaceConnectionStatus` | Não | Default `ACTIVE` | Estado operacional |
| `last_sync_at` | `TIMESTAMPTZ(6)` | Sim | Inicialmente `NULL` nesta entrega | Ponto de extensão `RF-06` |
| `last_error` | `TEXT` | Sim | Mensagem segura resumida sem tokens; `NULL` quando saudável | Diagnóstico na UI (`RF-04`, `RF-07`) |
| `created_at` | `TIMESTAMPTZ(6)` | Não | Default `now()` | Auditoria |
| `updated_at` | `TIMESTAMPTZ(6)` | Não | `@updatedAt` | Auditoria |

**Índices e restrições de unicidade em `marketplace_connections`:**
1. `@@unique([userId, marketplace, externalSellerId])`: garante no máximo um registro por combinação usuário + canal + loja (reconexão do mesmo usuário atualiza o mesmo registro preservando ID e histórico).
2. `@@index([userId, status])`: acelera listagem para UI e filtros globais (`< 300 ms`).
3. **Índice parcial único SQL (na migração `0002`):**
   ```sql
   CREATE UNIQUE INDEX "marketplace_connections_active_seller_uniq"
   ON "marketplace_connections" ("marketplace", "external_seller_id")
   WHERE "status" <> 'DISCONNECTED';
   ```
   Materializa a regra `RN-06` (`1a`): no máximo um usuário do **milhaum** pode manter a mesma loja externa vinculada enquanto não estiver `DISCONNECTED`.

### 3.3 `MarketplaceOAuthState` (Tabela `marketplace_oauth_states`)

| Campo | Tipo PostgreSQL / Prisma | Nulo? | Restrições / Padrão | Finalidade |
|---|---|---|---|---|
| `id` | `UUID` | Não | PK | Identificador |
| `state_hash` | `CHAR(64)` | Não | `UNIQUE` (SHA-256 do `state` aleatório enviado na URL) | Proteção anti-CSRF (`RF-01`, `RF-02`) |
| `user_id` | `UUID` | Não | FK → `users.id` (`ON DELETE CASCADE`), indexado | Vínculo estrito com usuário autenticado |
| `marketplace` | `Enum MarketplaceChannel` | Não | — | Canal autorizado |
| `code_verifier` | `VARCHAR(128)` | Sim | Usado em PKCE (Mercado Livre) | Segurança da troca de código |
| `reconnect_connection_id` | `UUID` | Sim | Opcional quando iniciado via "Reconectar" | Validar consistência na reconexão |
| `expires_at` | `TIMESTAMPTZ(6)` | Não | `created_at + 10 minutes` | Expiração estrita de 10 min (`RF-01`, `EC-02`) |
| `used_at` | `TIMESTAMPTZ(6)` | Sim | Preenchido atomicamente no callback | Garante uso único contra replay |
| `created_at` | `TIMESTAMPTZ(6)` | Não | Default `now()` | Auditoria |

### 3.4 `MarketplaceAuditLog` (Tabela `marketplace_audit_logs`)

| Campo | Tipo PostgreSQL / Prisma | Nulo? | Restrições / Padrão | Finalidade |
|---|---|---|---|---|
| `id` | `UUID` | Não | PK | Identificador |
| `user_id` | `UUID` | Sim | FK → `users.id` (`ON DELETE SET NULL`), indexado | Rastreabilidade por vendedor |
| `connection_id` | `UUID` | Sim | FK → `marketplace_connections.id` (`ON DELETE SET NULL`), indexado | Rastreabilidade por loja |
| `marketplace` | `Enum MarketplaceChannel` | Sim | — | Filtro por canal |
| `event_type` | `VARCHAR(64)` | Não | Ex.: `OAUTH_STARTED`, `CONNECTED`, `RECONNECTED`, `LABEL_UPDATED`, `REFRESH_SUCCEEDED`, `REFRESH_FAILED`, `REAUTH_REQUIRED`, `DISCONNECTED`, `CONFLICT_BLOCKED` | Observabilidade (`RNF Observabilidade`) |
| `ip_anonymized` | `VARCHAR(64)` | Sim | Reutiliza `anonymizeIp` de `src/lib/db/prisma.ts` | LGPD |
| `metadata` | `JSONB` | Sim | Apenas códigos/status não sensíveis (jamais tokens ou segredos) | Diagnóstico |
| `created_at` | `TIMESTAMPTZ(6)` | Não | Default `now()` | Auditoria |

## 4. Migrações necessárias

- **Nome da migração:** `0002_marketplace_connections` em `prisma/migrations/0002_marketplace_connections/migration.sql`.
- **Diferença em relação ao rascunho de `_reversa_sdd/sdd/marketplace-connections.md#9`:**
  - `access_token_encrypted`, `refresh_token_encrypted` e `token_expires_at` passam a ser *nullable* para que a desconexão (`RF-05`) apague os tokens mantendo o registro histórico em `DISCONNECTED`.
  - `OAuthState` evolui para `MarketplaceOAuthState` armazenando `state_hash` (SHA-256), `code_verifier` (PKCE) e `used_at` (uso único atômico).
  - Adição da tabela `MarketplaceAuditLog` e do índice parcial único anti-duplicidade entre usuários (`RN-06`).
