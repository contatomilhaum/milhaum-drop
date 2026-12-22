# Contrato CLI: Promoção Manual de Administrador (`admin:promote`)

> Identificador: `009-admin-panel-users`
> Data: `2026-12-22`
> Arquivo: `scripts/promote-admin.mjs`
> Script npm: `"admin:promote": "node scripts/promote-admin.mjs"`

## Uso

```bash
npm run admin:promote -- <email>
```

## Entradas

| Argumento | Obrigatório | Regra |
|-----------|-------------|-------|
| `<email>` | Sim | E-mail normalizado (`trim().toLowerCase()`) e validado sintaticamente; nunca cria conta nova. |

## Variáveis de ambiente utilizadas

- `DATABASE_URL`: conexão PostgreSQL usada pelo `@prisma/client` (nenhuma variável de promoção automática no login).

## Comportamento e códigos de saída

| Situação | Efeito no banco | Saída | Exit Code |
|----------|-----------------|-------|-----------|
| Argumento ausente ou e-mail inválido | Nenhum | Mensagem de uso em `stderr` | `1` |
| E-mail não encontrado em `users` | Nenhum | Mensagem `"Usuário não encontrado para o e-mail informado."` em `stderr` | `1` |
| Usuário já possui `role = ADMIN` | Nenhum (idempotente) | Mensagem `"Usuário já possui papel ADMIN. Nenhuma alteração necessária."` em `stdout` | `0` |
| Usuário possui `role = USER` | Atualiza `users.role = 'ADMIN'` + cria `admin_audit_logs` (`eventType: "ADMIN_ROLE_PROMOTED_CLI"`, `actorUserId: null`, `targetUserId: user.id`, `metadata: { previousRole: "USER", nextRole: "ADMIN", source: "cli" }`) em transação única | Mensagem de sucesso em `stdout` | `0` |
| Erro de conexão ou banco | Rollback automático | Mensagem de erro sem expor `DATABASE_URL` em `stderr` | `1` |
