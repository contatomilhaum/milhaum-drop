# Regression Watch: Painel Administrador — Fundação de Acesso e Gestão de Usuários

> Identificador: `009-admin-panel-users`
> Data: `2026-12-22`

## Itens em vigilância

| ID | Origem (arquivo, seção) | Regra esperada após mudança | Tipo de verificação | Sinal de violação |
|----|-------------------------|-----------------------------|---------------------|-------------------|
| W001 | `_reversa_sdd/domain.md#4-modelo-de-acesso-matriz-simplificada` | O sistema mantém papéis `USER` (padrão) e `ADMIN`, com menu **Administrador** visível somente para `ADMIN`, páginas `/admin/**` redirecionando `USER` para `/` e API `/api/admin/**` retornando HTTP `403` auditado (e `401` sem sessão). | `presença` | Link **Administrador** visível para `USER`, rota `/admin/**` acessível sem papel `ADMIN`, ou endpoint `/api/admin/**` respondendo `200` para `USER`. |
| W002 | `_reversa_sdd/domain.md#3-regras-de-negócio-principais` (`RN-AUTH-01`) | Todo usuário novo continua sendo criado com `accessTier = "DEMO"` e `role = "USER"`; a promoção para `ACTIVE` ocorre por ação explícita do `ADMIN` (ou futuro billing). | `redação` | Novo cadastro sendo criado diretamente como `ACTIVE` ou `ADMIN`, ou `updateRole` alterando `accessTier` automaticamente. |
| W003 | `_reversa_forward/009-admin-panel-users/requirements.md` (`RN-04`, `RN-09`) | Listagem `/api/admin/users` nunca expõe PII; detalhe `/api/admin/users/[id]` retorna PII mascarada; revelação ocorre apenas via `POST .../reveal-pii` auditado sem gravar PII bruta; auto-rebaixamento e remoção do último `ADMIN` retornam HTTP `409`. | `presença` | `cpf`/`phone`/`address` em texto plano em `GET /api/admin/users` ou `GET /api/admin/users/[id]`, ausência de `ADMIN_USER_PII_REVEALED`, ou sistema aceitando auto-rebaixamento. |

## Histórico de re-extrações

> Inicialmente vazio — será preenchido quando `/reversa` for executado novamente.

## Arquivadas

> Inicialmente vazio.
