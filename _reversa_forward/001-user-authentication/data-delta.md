# Data Delta: Autenticação, Cadastro de Usuário e Perfil PWA

> Identificador: `001-user-authentication`
> Data: `2026-12-14`
> Base de referência: `_reversa_sdd/sdd/user-authentication.md#9-modelo-de-dados` + requisitos de `_reversa_forward/001-user-authentication/requirements.md`

## 1. Visão geral do delta

Como o **milhaum** é greenfield, esta feature cria o schema relacional inicial no **PostgreSQL (via Prisma ORM)**. Em relação ao esboço original de `_reversa_sdd/sdd/user-authentication.md#9-modelo-de-dados`, foram incorporados os esclarecimentos confirmados na sessão `/reversa-clarify`:
- Campo `access_tier` (`DEMO` | `ACTIVE`) no `User` para controlar acesso em modo demonstração vs. assinatura ativa (`RF-09`).
- Campos obrigatórios completos da trava `CompletarPerfil` (`cpf`, `phone`, `birth_date` e endereço completo com CEP) (`RF-05`).
- Tabelas `Session` (sessão deslizante de 30 dias), `RateLimitBucket` (bloqueio de força bruta 5 falhas / 15 min), `PasswordResetQuota` (3 envios / 60 min + cooldown 60 s) e `AuthAuditLog` (observabilidade LGPD).

## 2. Entidades e campos novos

### 2.1 `User` (Tabela `users`)

| Campo | Tipo PostgreSQL / Prisma | Nulo? | Restrições / Padrão | Origem / Finalidade |
|---|---|---|---|---|
| `id` | `UUID` (`String @id @default(uuid())`) | Não | PK | `_reversa_sdd/sdd/user-authentication.md` |
| `name` | `VARCHAR(150)` | Não | Trim não vazio | RF-01 |
| `email` | `VARCHAR(255)` | Não | `UNIQUE` (armazenado em lowercase) | RF-01, RN-05 |
| `password_hash` | `TEXT` | Sim | `NULL` para contas criadas exclusivamente via Google | RF-01, RF-02, RN-03 |
| `google_sub` | `VARCHAR(255)` | Sim | `UNIQUE` (PostgreSQL permite múltiplos `NULL`) | RF-02, RN-03 |
| `access_tier` | `Enum AccessTier` (`DEMO`, `ACTIVE`) | Não | Default `DEMO` | RF-09, RN-06 |
| `cpf` | `CHAR(11)` | Sim | `UNIQUE` (11 dígitos normalizados, sem máscara) | RF-05, RN-04, RN-05 |
| `phone` | `VARCHAR(20)` | Sim | Normalizado (DDI/DDD + número) | RF-05, RN-04 |
| `birth_date` | `DATE` | Sim | Validado (data válida no passado) | RF-05, RN-04 |
| `address_zip` | `CHAR(8)` | Sim | 8 dígitos numéricos do CEP | RF-05, RN-04 |
| `address_street` | `VARCHAR(200)` | Sim | Logradouro | RF-05, RN-04 |
| `address_number` | `VARCHAR(30)` | Sim | Número | RF-05, RN-04 |
| `address_complement` | `VARCHAR(100)` | Sim | Complemento (opcional mesmo após completar perfil) | RF-05 |
| `address_neighborhood` | `VARCHAR(120)` | Sim | Bairro | RF-05, RN-04 |
| `address_city` | `VARCHAR(120)` | Sim | Cidade | RF-05, RN-04 |
| `address_state` | `CHAR(2)` | Sim | UF em 2 letras maiúsculas | RF-05, RN-04 |
| `profile_completed` | `BOOLEAN` | Não | Default `false` | RF-05, RF-06 |
| `created_at` | `TIMESTAMPTZ` | Não | Default `now()` | Auditoria |
| `updated_at` | `TIMESTAMPTZ` | Não | `@updatedAt` | Auditoria |

> **Regra de integridade de `profile_completed`:** Somente passa a `true` na camada de domínio quando `cpf`, `phone`, `birth_date`, `address_zip`, `address_street`, `address_number`, `address_neighborhood`, `address_city` e `address_state` estiverem todos preenchidos e válidos (`address_complement` é opcional).

### 2.2 `Session` (Tabela `sessions`)

| Campo | Tipo PostgreSQL / Prisma | Nulo? | Restrições / Padrão | Finalidade |
|---|---|---|---|---|
| `id` | `UUID` | Não | PK | Identificador interno |
| `user_id` | `UUID` | Não | FK → `users.id` (`ON DELETE CASCADE`), indexado | Isolamento por usuário |
| `token_hash` | `CHAR(64)` | Não | `UNIQUE` (SHA-256 hex do token opaco) | Proteção de token em repouso |
| `expires_at` | `TIMESTAMPTZ` | Não | Inicialmente `now() + 30 days`, renovado de forma deslizante | RF-03 |
| `last_seen_at` | `TIMESTAMPTZ` | Não | Default `now()` | Controle de renovação deslizante |
| `ip_anonymized` | `VARCHAR(64)` | Sim | Último octeto IPv4 zerado / prefixo IPv6 truncado | LGPD / Auditoria |
| `user_agent` | `VARCHAR(255)` | Sim | Truncado | Diagnóstico |
| `created_at` | `TIMESTAMPTZ` | Não | Default `now()` | Auditoria |

### 2.3 `PasswordResetToken` (Tabela `password_reset_tokens`)

| Campo | Tipo PostgreSQL / Prisma | Nulo? | Restrições / Padrão | Finalidade |
|---|---|---|---|---|
| `id` | `UUID` | Não | PK | Identificador |
| `user_id` | `UUID` | Não | FK → `users.id` (`ON DELETE CASCADE`), indexado | Vínculo com usuário |
| `token_hash` | `CHAR(64)` | Não | `UNIQUE` (SHA-256 hex do token enviado por e-mail) | RF-04 |
| `expires_at` | `TIMESTAMPTZ` | Não | `created_at + 30 minutes` | RF-04 |
| `used_at` | `TIMESTAMPTZ` | Sim | Preenchido atomicamente no uso | Uso único |
| `created_at` | `TIMESTAMPTZ` | Não | Default `now()` | Auditoria |

### 2.4 `RateLimitBucket` (Tabela `rate_limit_buckets`)

| Campo | Tipo PostgreSQL / Prisma | Nulo? | Restrições / Padrão | Finalidade |
|---|---|---|---|---|
| `key` | `VARCHAR(128)` | Não | PK (ex.: `login:email:<sha256>` ou `login:ip:<anon>`) | RF-03 (5 falhas / 15 min) |
| `attempts` | `INTEGER` | Não | Default `0` | Contador da janela |
| `window_started_at` | `TIMESTAMPTZ` | Não | Default `now()` | Início da janela de 15 min |
| `blocked_until` | `TIMESTAMPTZ` | Sim | Preenchido com `now() + 15 min` ao atingir > 5 falhas | Bloqueio temporário |
| `updated_at` | `TIMESTAMPTZ` | Não | `@updatedAt` | Limpeza periódica |

### 2.5 `PasswordResetQuota` (Tabela `password_reset_quotas`)

| Campo | Tipo PostgreSQL / Prisma | Nulo? | Restrições / Padrão | Finalidade |
|---|---|---|---|---|
| `email_hash` | `CHAR(64)` | Não | PK (SHA-256 do e-mail normalizado) | RF-04 (3 envios / 60 min + cooldown 60 s) |
| `request_count` | `INTEGER` | Não | Default `0` | Contador na janela de 60 min |
| `window_started_at` | `TIMESTAMPTZ` | Não | Default `now()` | Início da janela de 60 min |
| `last_sent_at` | `TIMESTAMPTZ` | Não | Default `now()` | Verificação de cooldown de 60 s |

### 2.6 `AuthAuditLog` (Tabela `auth_audit_logs`)

| Campo | Tipo PostgreSQL / Prisma | Nulo? | Restrições / Padrão | Finalidade |
|---|---|---|---|---|
| `id` | `UUID` | Não | PK | Identificador |
| `user_id` | `UUID` | Sim | FK → `users.id` (`ON DELETE SET NULL`), indexado | Rastreio sem reter PII após exclusão |
| `event_type` | `VARCHAR(64)` | Não | Ex.: `LOGIN_SUCCESS`, `LOGIN_FAILED`, `LOGIN_BLOCKED`, `PASSWORD_RESET_REQUESTED`, `PASSWORD_RESET_COMPLETED`, `PROFILE_COMPLETED`, `LOGOUT` | RNF Observabilidade |
| `ip_anonymized` | `VARCHAR(64)` | Sim | Endereço IP anonimizado | LGPD |
| `metadata` | `JSONB` | Sim | Sem senhas, tokens ou CPF em texto | Diagnóstico seguro |
| `created_at` | `TIMESTAMPTZ` | Não | Default `now()`, indexado | Auditoria temporal |

## 3. Índices e migrações necessárias

- **Índices obrigatórios:**
  - `users(email)` UNIQUE
  - `users(google_sub)` UNIQUE
  - `users(cpf)` UNIQUE
  - `sessions(token_hash)` UNIQUE e `sessions(user_id)`, `sessions(expires_at)`
  - `password_reset_tokens(token_hash)` UNIQUE e `password_reset_tokens(user_id)`
  - `auth_audit_logs(user_id, created_at)`
- **Migração necessária:** Sim — criação inicial via `prisma migrate dev --name init_user_authentication`.

## 4. Segurança e privacidade de dados (LGPD)

- `password_hash`, `Session.token_hash` e `PasswordResetToken.token_hash` jamais são incluídos em DTOs de saída.
- Eventos de auditoria gravam apenas `ip_anonymized` e nunca registram CPF, endereço ou tokens em `metadata`.
- Em consultas subsequentes de módulos futuros, toda query de domínio filtrará estritamente por `user_id` proveniente da sessão validada no servidor.
