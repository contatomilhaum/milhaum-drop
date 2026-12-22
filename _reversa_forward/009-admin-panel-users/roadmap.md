# Roadmap: Painel Administrador — Fundação de Acesso e Gestão de Usuários

> Identificador: `009-admin-panel-users`
> Data: `2026-12-22`
> Requirements: `_reversa_forward/009-admin-panel-users/requirements.md`
> Confidência: 🟢 CONFIRMADO, 🟡 INFERIDO, 🔴 LACUNA

## 1. Resumo da abordagem

A evolução adiciona o enum `UserRole` (`USER` | `ADMIN`) e o campo `role` (padrão `USER`) ao modelo `User` existente, junto da tabela dedicada `admin_audit_logs` e índices em `(role, access_tier, created_at)`. Na camada de domínio, cria-se o sétimo módulo isolado `src/modules/admin/` (seguindo a mesma factory `create*Module()` e interface de repositório testável em memória dos módulos `auth`, `marketplaces`, `management`, `dropshipping`, `sales` e `analytics`). Na camada transversal, `src/lib/auth/require-admin.ts` centraliza a guarda de servidor `requireAdminPageSession` (redirect `/login` sem sessão; redirect silencioso `/` + auditoria para `USER`) e `requireAdminApiSession` (HTTP `401` sem sessão; HTTP `403` + auditoria para `USER`). `AppShell.tsx` passa a renderizar o grupo **Administrador** somente quando `user.role === "ADMIN"`. Por fim, cria-se o script manual `scripts/promote-admin.mjs` (sem novas dependências) para provisionamento inicial do primeiro administrador.

## 2. Princípios aplicados

> O arquivo `.reversa/principles.md` não existe neste repositório. Os itens abaixo refletem os padrões arquiteturais confirmados em `_reversa_sdd/architecture.md` e `_reversa_sdd/addenda/008-analytics-dashboard.md`.

| Princípio | Como a feature se relaciona | Status |
|-----------|------------------------------|--------|
| Monólito modular com factories e repositórios em memória | Novo módulo `src/modules/admin/` segue `createAdminModule()` + `AdminRepository` + `PrismaAdminRepository` + `InMemoryAdminRepository` para testes Vitest sem banco real. | respeita |
| Autorização estrita no servidor | Toda página `/admin/**` e Route Handler `/api/admin/**` revalida sessão e `user.role === "ADMIN"` no banco, sem confiar no cliente. | respeita |
| Minimização de PII e auditoria sem segredos | Listagem omite PII; detalhe retorna PII mascarada; revelação exige ação explícita `POST .../reveal-pii` auditada em `admin_audit_logs` sem gravar valores brutos de PII. | respeita |
| Zero dependências externas desnecessárias | Script CLI `scripts/promote-admin.mjs` usa apenas Node.js + `@prisma/client` já instalados. | respeita |

## 3. Decisões técnicas

| ID | Decisão | Justificativa | Alternativas descartadas | Confidência |
|----|---------|----------------|--------------------------|-------------|
| D-01 | Adicionar enum `UserRole` (`USER`, `ADMIN`) diretamente em `User.role` com `@default(USER)`. | O produto precisa de apenas 2 papéis estáveis (`USER`/`ADMIN`), evitando joins extras e garantindo retrocompatibilidade imediata na migração. | Tabela N:N `roles`/`user_roles` (overengineering para o escopo atual); campo booleano `isAdmin` (menos extensível). | 🟢 |
| D-02 | Criar módulo dedicado `src/modules/admin/` em vez de inflar `src/modules/auth/`. | Mantém `auth` focado em identidade/sessão do próprio usuário e prepara `admin` para receber `010-admin-dropshipping-catalog` e `011-admin-supplier-orders` com coesão. | Misturar gestão administrativa de contas dentro de `ProfileService` / `AuthService`. | 🟢 |
| D-03 | Criar tabela dedicada `admin_audit_logs` (em vez de reutilizar `auth_audit_logs`). | Segue o padrão já adotado por todos os módulos do sistema (`auth_audit_logs`, `marketplace_audit_logs`, `management_audit_logs`, `dropshipping_audit_logs`, `sales_audit_logs`, `analytics_audit_logs`) e armazena `actorUserId`, `targetUserId`, `eventType`, `metadata` e `ipAnonymized`. | Reutilizar `auth_audit_logs` (dificultaria filtros e retenção específicos de ações administrativas). | 🟢 |
| D-04 | Executar alteração de `role` dentro de `prisma.$transaction` com isolamento `Serializable` (e checagem atômica da contagem de `ADMIN`s) antes de gravar. | Elimina condição de corrida onde dois administradores simultâneos poderiam deixar o sistema com `0` administradores (`RN-04`). | Checar `countAdmins()` fora de transação (sujeito a race condition). | 🟢 |
| D-05 | Expor revelação de PII via endpoint explícito `POST /api/admin/users/[id]/reveal-pii` em vez de querystring `?reveal=true` em `GET`. | Por semântica HTTP, `GET` não deve causar efeito colateral de auditoria nem correr risco de cache/prefetch de proxy ou browser; `POST` garante intenção explícita e gravação única. | `GET /api/admin/users/[id]?reveal=true` (risco de prefetch/cache e log em URL). | 🟢 |
| D-06 | Implementar provisionamento do primeiro administrador em `scripts/promote-admin.mjs` + script `"admin:promote"` em `package.json`. | Atende `RN-08`/`RF-10` sem adicionar `tsx`/`ts-node` e funciona em qualquer ambiente com Node.js e `DATABASE_URL`. | Variável `ADMIN_BOOTSTRAP_EMAILS` no login (explicitamente descartada na sessão de esclarecimentos `2026-12-22`). | 🟢 |
| D-07 | Centralizar guardas em `src/lib/auth/require-admin.ts` reutilizando `requirePageSession` e `requireApiSession`. | Preserva refresh deslizante de sessão (`RN-AUTH-04`) e envelope de erro padronizado (`toErrorResponse`), garantindo redirecionamento silencioso para `/` em páginas e HTTP `403` na API com auditoria. | Duplicar checagem `user.role !== "ADMIN"` em cada página/rota manualmente. | 🟢 |
| D-08 | Mascaramento server-side determinístico em `src/modules/admin/masking.ts` (CPF `***.***.***-XX`, telefone `(**) *****-XXXX`, data `**/**/YYYY`, endereço `Cidade - UF (CEP *****-***)`). | Impede que valores brutos trafeguem na rede antes do clique em **Revelar dados** (`RN-09`). | Mascarar apenas no cliente React (vazaria PII no payload JSON). | 🟢 |
| D-09 | Estender `PublicUserDto` com `role: UserRole` e garantir valor padrão `"USER"` em `InMemoryAuthRepository` e `PrismaAuthRepository`. | Permite que `AppShell.tsx` (alimentado por `requireShellSession()` e `/api/auth/session`) decida exibir ou ocultar o menu **Administrador** sem chamada HTTP extra. | Fetch separado em `/api/admin/me` em cada página (causaria flicker e ruído 403 no console de usuários comuns). | 🟢 |

## 4. Premissas

> Nenhuma `[DÚVIDA]` permaneceu aberta após a sessão de esclarecimentos de `2026-12-22`. Todas as decisões estruturais estão confirmadas.

| Premissa | Origem (`requirements.md` seção) | Risco se errada |
|----------|----------------------------------|-----------------|
| `n/a` — sem premissas pendentes | Seção 9 e 10 | — |

## 5. Delta arquitetural

| Componente | Arquivo de origem no legado | Tipo de mudança | Resumo |
|------------|------------------------------|-----------------|--------|
| `User` (modelo e `PublicUserDto`) | `_reversa_sdd/architecture.md#2-diagrama-entidade-relacionamento-erd-embutido` | regra-alterada | Recebe campo `role: UserRole` (`USER` default \| `ADMIN`) e relações `adminActionsPerformed` / `adminActionsTargeted`. |
| `src/modules/auth/` (`types.ts`, `profile.service.ts`, `prisma-auth.repository.ts`) | `_reversa_sdd/code-analysis.md#21-módulo-auth-srcmodulesauth` | contrato-alterado | `UserRecord` e `PublicUserDto` passam a expor `role`; `toPublicUserDto` propaga `role` para o shell e `/api/auth/session`. |
| `src/lib/auth/require-admin.ts` | `_reversa_sdd/code-analysis.md#21-módulo-auth-srcmodulesauth` | componente-novo | Guardas `requireAdminPageSession()` (redirect `/` + auditoria para `USER`) e `requireAdminApiSession()` (HTTP `403` + auditoria para `USER`). |
| `src/modules/admin/` | `_reversa_sdd/architecture.md#1-stack-tecnológica-e-topologia` | componente-novo | Sétimo módulo de domínio com `types.ts`, `masking.ts`, `admin.service.ts`, `prisma-admin.repository.ts` e `index.ts`. |
| `src/app/api/admin/**` | `_reversa_sdd/inventory.md#4-pontos-de-entrada-e-configurações` | contrato-novo | 6 Route Handlers REST (`overview`, `users`, `users/[id]`, `users/[id]/reveal-pii`, `users/[id]/access-tier`, `users/[id]/role`). |
| `src/app/admin/**` e `src/components/admin/**` | `_reversa_sdd/inventory.md#4-pontos-de-entrada-e-configurações` | componente-novo | Páginas `/admin` (resumo) e `/admin/usuarios` (listagem, filtros, detalhe, mascaramento, revelação, modais de `accessTier` e `role`). |
| `src/components/auth/AppShell.tsx` | `_reversa_sdd/inventory.md#4-pontos-de-entrada-e-configurações` | regra-alterada | Renderiza grupo **Administrador** (sublink **Usuários** → `/admin/usuarios`) exclusivamente quando `user.role === "ADMIN"`. |
| `scripts/promote-admin.mjs` e `package.json` | `_reversa_sdd/inventory.md#4-pontos-de-entrada-e-configurações` | componente-novo | Comando manual único `npm run admin:promote -- <email>` para provisionar o primeiro `ADMIN` com auditoria. |

## 6. Delta no modelo de dados

- Resumo das mudanças: Novo enum `UserRole` (`USER`, `ADMIN`), nova coluna `role` em `users` (`DEFAULT 'USER'`), nova tabela `admin_audit_logs` e índices para listagem paginada e contagem de administradores. Nenhuma coluna existente é removida ou alterada.
- Detalhe completo em: `_reversa_forward/009-admin-panel-users/data-delta.md`

## 7. Delta de contratos externos

| Contrato | Tipo | Arquivo de detalhe |
|----------|------|--------------------|
| API Administrativa (`/api/admin/**`) | HTTP REST JSON | `_reversa_forward/009-admin-panel-users/interfaces/admin-api.md` |
| Comando manual de promoção (`admin:promote`) | CLI Node.js | `_reversa_forward/009-admin-panel-users/interfaces/admin-promote-cli.md` |

## 8. Plano de migração

1. Atualizar `prisma/schema.prisma` com enum `UserRole`, campo `User.role` (`@default(USER)`), relações e modelo `AdminAuditLog` (`admin_audit_logs`).
2. Criar migração SQL versionada `prisma/migrations/0011_admin_role_and_audit/migration.sql` de forma estritamente aditiva (`CREATE TYPE "UserRole"`, `ALTER TABLE "users" ADD COLUMN "role" "UserRole" NOT NULL DEFAULT 'USER'`, `CREATE TABLE "admin_audit_logs"`, `CREATE INDEX ...`).
3. Executar `prisma generate` e aplicar migração em desenvolvimento/staging/produção (`prisma migrate deploy` no pipeline de deploy).
4. Após deploy, o operador executa `npm run admin:promote -- <email-do-admin>` para promover a primeira conta existente a `ADMIN`.
5. **Rollback lógico (se necessário):** reverter código da aplicação mantendo a coluna aditiva `users.role` e a tabela `admin_audit_logs` intactas (zero perda de dados).

## 9. Riscos e mitigações

| Risco | Impacto | Probabilidade | Mitigação |
|-------|---------|---------------|-----------|
| Condição de corrida ao rebaixar dois `ADMIN`s simultaneamente deixando `0` admins. | alto | baixo | Transação isolada (`Serializable`) + tratamento de conflito de serialização (`P2034`) retornando HTTP `409`. |
| Esquecimento de guarda `ADMIN` em nova rota `/api/admin/**`. | alto | médio | Helper central `requireAdminApiSession()` + testes de integração cobrindo `401` e `403` para cada um dos 6 endpoints. |
| Vazamento acidental de PII no payload padrão de listagem ou detalhe. | alto | médio | DTOs estritamente separados (`AdminUserListItemDto`, `AdminUserDetailDto` mascarado, `AdminUserPiiRevealDto`) + asserções explícitas nos testes unitários e de integração. |
| Falha de auditoria impedindo visualização/alteração ou perdendo trilha. | médio | baixo | Para alterações (`accessTier`, `role`) e revelação de PII (`reveal-pii`), gravar auditoria na mesma operação transacional; para negações de acesso (`403` / redirect `/`), gravar auditoria antes de responder/redirecionar. |
| Compatibilidade de `UserRecord`/`PublicUserDto` com fixtures de teste antigas. | baixo | médio | Atualizar `InMemoryAuthRepository` e verificar `npm run typecheck` e `npm test` completos. |

## 10. Critério de pronto

- [ ] Todas as ações do `actions.md` marcadas `[X]`
- [ ] `npm run typecheck` sem erros
- [ ] `npm test` verde (suíte legada + novos testes unitários e de integração de `admin`)
- [ ] `npm run build` aprovado
- [ ] `cross-check.md` (se executado) sem CRITICAL nem HIGH
- [ ] `regression-watch.md` gerado
- [ ] Re-extração reversa ou `/reversa-sync` executado

## 11. Histórico de alterações

| Data | Alteração | Autor |
|------|-----------|-------|
| 2026-12-22 | Versão inicial gerada por `/reversa-plan` | reversa |
