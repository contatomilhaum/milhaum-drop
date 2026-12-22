# Onboarding de Teste: Painel Administrador — Fundação de Acesso e Gestão de Usuários

> Identificador: `009-admin-panel-users`
> Data: `2026-12-22`

Este guia mostra como validar a feature pela primeira vez em ambiente local.

## Pré-requisitos

1. Banco PostgreSQL configurado (`DATABASE_URL` no `.env`).
2. Dependências instaladas (`npm install`).
3. Aplicação com migrações até `0010` já aplicadas.

## Passo 1 — Aplicar migração e gerar cliente

```bash
npx prisma migrate deploy
npx prisma generate
```

## Passo 2 — Validar bloqueio para usuário comum (`USER`)

1. Suba o servidor (`npm run dev`) e faça login com uma conta comum (ou cadastre uma nova em `/cadastro`).
2. Confirme que o item **Administrador** **não aparece** no menu lateral (nem no desktop nem no drawer móvel `360 px`).
3. Acesse diretamente `http://localhost:3000/admin` e `http://localhost:3000/admin/usuarios`.
   - Esperado: redirecionamento silencioso para `/`.
4. No DevTools/cURL com o cookie de sessão do usuário comum, chame `GET /api/admin/users`.
   - Esperado: HTTP `403` (`FORBIDDEN`) e registro `ADMIN_ACCESS_DENIED` em `admin_audit_logs`.

## Passo 3 — Provisionar o primeiro administrador via CLI

```bash
npm run admin:promote -- seu-email@exemplo.com
```

- Esperado: mensagem confirmando promoção para `ADMIN` e evento `ADMIN_ROLE_PROMOTED_CLI` em `admin_audit_logs`.
- Execute o mesmo comando novamente com o mesmo e-mail: deve concluir com sucesso (idempotente).
- Execute com um e-mail inexistente (`naoexiste@exemplo.com`): deve falhar com código de saída diferente de `0`.

## Passo 4 — Testar o painel Administrador

1. Recarregue a aplicação com o usuário promovido.
2. Confirme que o link **Administrador** (sublink **Usuários**) agora aparece no menu lateral.
3. Acesse `/admin`: confira os 4 contadores (`Total`, `ACTIVE`, `DEMO`, `ADMIN`) e o atalho para **Usuários**.
4. Acesse `/admin/usuarios`:
   - Teste busca por nome/e-mail e filtros `accessTier` / `role`.
   - Busque por um texto inexistente para confirmar o estado vazio e o botão **Limpar filtros**.
   - Confirme na aba Network que o payload de `GET /api/admin/users` **não contém** `cpf`, `phone`, `birthDate` nem endereço.

## Passo 5 — Detalhe, mascaramento e revelação auditada de PII

1. Clique em um usuário com perfil completo.
2. Confirme que CPF, telefone, data de nascimento e endereço aparecem mascarados por padrão e que `passwordHash` / tokens não existem no JSON.
3. Clique em **Revelar dados**.
   - Esperado: valores completos exibidos na tela e novo registro `ADMIN_USER_PII_REVEALED` em `admin_audit_logs` sem valores brutos de PII no campo `metadata`.

## Passo 6 — Alterar `accessTier` e `role`

1. No detalhe de um usuário `DEMO`, altere para `ACTIVE` com justificativa `"Pagamento confirmado"`.
   - Esperado: mudança persistida e evento `ADMIN_USER_TIER_CHANGED` gravado em `admin_audit_logs`.
2. Tente alterar o **próprio papel** de `ADMIN` para `USER` (ou via API `PATCH /api/admin/users/<seu-id>/role`).
   - Esperado: HTTP `409` (`SELF_DEMOTION_NOT_ALLOWED`) e papel mantido como `ADMIN`.
3. Promova outra conta para `ADMIN` e depois rebaixe-a de volta para `USER`, confirmando eventos `ADMIN_USER_ROLE_CHANGED`.

## Passo 7 — Checagens automatizadas

```bash
npm run typecheck
npm test
npm run build
```
