# Investigation: Painel Administrador — Fundação de Acesso e Gestão de Usuários

> Identificador: `009-admin-panel-users`
> Data: `2026-12-22`

## 1. Pesquisa no legado

1. **Padrão de módulos (`src/modules/`):** Os 6 módulos atuais (`auth`, `marketplaces`, `management`, `dropshipping`, `sales`, `analytics`) usam a mesma estrutura:
   - `types.ts` (DTOs, tipos de registro, interfaces de repositório e schemas Zod)
   - `*.service.ts` (regras de negócio puras, testáveis com repositório em memória)
   - `prisma-*.repository.ts` (implementação concreta Prisma)
   - `index.ts` (factory `create*Module()`)
2. **Padrão de proteção de rotas (`src/lib/auth/`):**
   - `requirePageSession()` redireciona para `/login` quando não há sessão válida.
   - `requireApiSession()` lança `AppError` com HTTP `401` (`UNAUTHORIZED`).
   - `requireShellSession()` carrega `user`, `publicUser = toPublicUserDto(user)` e `reauthRequiredCount` para alimentar `AppShell.tsx`.
3. **Padrão de auditoria:** Cada domínio possui tabela própria (`*_audit_logs`) com `id` (UUID), `user_id` (`SetNull`), `event_type`, `ip_anonymized`, `metadata` (`JsonB`) e `created_at` (`Timestamptz`).
4. **Ferramentas disponíveis (`package.json`):** `@prisma/client ^6.16.2`, `zod ^3.25.76`, `vitest ^3.2.4`. Não há `tsx` nem `ts-node` instalados — por isso o CLI de promoção usa `.mjs` puro com `@prisma/client`.
5. **Próxima migração Prisma:** As migrações existentes vão de `0001_init_user_authentication` até `0010_analytics_indexes_and_audit`. A próxima numeração livre é `0011_admin_role_and_audit`.

## 2. Alternativas avaliadas

### A. Modelagem de papel de usuário
- **Escolhida:** Enum `UserRole` (`USER`, `ADMIN`) em `users.role` com padrão `USER`. Simples, performática, tipada no Prisma e fácil de consultar nos índices.
- **Descartada:** Tabela separada `user_roles` N:N — traz complexidade de joins sem ganho real para 2 papéis mutuamente exclusivos.
- **Descartada:** Campo `accessTier = ADMIN` — violaria a independência de negócio entre assinatura (`DEMO`/`ACTIVE`) e privilégio administrativo (`RN-06`).

### B. Estratégia de proteção contra último administrador (`RN-04`)
- **Escolhida:** Transação Prisma com nível de isolamento `Serializable` verificando:
  1. `actorUserId !== targetUserId` quando o alvo é rebaixado (`SELF_DEMOTION_NOT_ALLOWED`, HTTP `409`).
  2. `remainingAdmins >= 1` após a atualização (`LAST_ADMIN_PROTECTED`, HTTP `409`).
  3. Atualização do registro + gravação de `admin_audit_logs` atomicamente na mesma transação.
- **Descartada:** `count()` fora de transação — vulnerável a condição de corrida quando dois administradores operam simultaneamente.

### C. Revelação auditada de PII (`RN-09`)
- **Escolhida:** `POST /api/admin/users/[id]/reveal-pii` sem corpo obrigatório, retornando `cpf`, `phone`, `birthDate` e `address` completos somente para `ADMIN`, e gravando `ADMIN_USER_PII_REVEALED` em `admin_audit_logs` sem armazenar os valores revelados.
- **Descartada:** `GET /api/admin/users/[id]?reveal=true` — viola semântica HTTP e pode disparar auditoria acidentalmente por prefetch/cache.

### D. Provisionamento inicial do primeiro administrador (`RN-08`)
- **Escolhida:** `scripts/promote-admin.mjs` invocado via `npm run admin:promote -- <email>`. Normaliza o e-mail (`trim().toLowerCase()`), executa transação verificando existência da conta, atualiza para `ADMIN` (ou retorna sucesso idempotente se já for `ADMIN`), e grava `ADMIN_ROLE_PROMOTED_CLI` em `admin_audit_logs` com `actorUserId = null`.
- **Descartada:** Promoção via variável de ambiente `ADMIN_BOOTSTRAP_EMAILS` — rejeitada pelo usuário por risco de erro de configuração e privilégio implícito no login.

## 3. Padrões aplicáveis

- **Reuso de anonimização de IP:** Reaproveitar o helper de anonimização de IP já usado pelos outros módulos.
- **Neutralização de XSS / dados não confiáveis:** Toda entrada de busca (`q`) e justificativa (`reason`) validada via Zod (`max(120)` e `max(300)`), tratada como texto puro no React e parâmetro bindado no Prisma.
- **Organização do menu lateral (`AppShell.tsx`):** Seguir o mesmo padrão visual e comportamental dos grupos expansíveis (`analitico`, `gerenciamento`, `configuracoes`), mantendo o grupo `admin` oculto quando `user.role !== "ADMIN"`.
- **Fuso horário e formatação:** Exibir datas criadas/atualizadas no cliente em `pt-BR` (`America/Sao_Paulo`), mantendo carimbos armazenados em UTC (`Timestamptz`).
- **Máscaras de PII (`masking.ts`):**
  - `cpf`: `12345678901` → `***.***.***-01` (`null` → `null`)
  - `phone`: `11987654321` → `(**) *****-4321` (se 10 dígitos: `(**) ****-4321`; `null` → `null`)
  - `birthDate`: `Date` → `**/**/1990` (`null` → `null`)
  - `address`: `"São Paulo - SP (CEP *****-***)"` quando cidade/UF presentes, ou `null` quando não preenchido.
