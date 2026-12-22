# Onboarding de Teste: Pedidos para Fabricantes (Admin)

> Identificador: `011-admin-supplier-orders`
> Data: `2026-12-22`

1. Aplique a migração: `npx prisma migrate deploy && npx prisma generate`.
2. Faça login como `ADMIN` e confirme **Administrador > Pedidos para Fabricantes** no menu lateral (invisível para `USER`).
3. Confira os 5 contadores (`Total`, `CREATED`, `PAID`, `SENT`, `CANCELED`) e teste os filtros de status, documento (`WITH_RECEIPT`, `WHATSAPP`, `MISSING_LABEL`) e período.
4. Abra um pedido, clique em **Copiar resumo**, verifique destaque de **Envio via WhatsApp** / **Etiqueta pendente** e links seguros de comprovantes.
5. Teste as transições válidas (`CREATED → PAID → SENT`) e o cancelamento (`CREATED`/`PAID → CANCELED`) confirmando estorno automático de estoque.
6. Tente transições inválidas (`CREATED → SENT`, `SENT → CANCELED`, `CANCELED → PAID`) → esperado: HTTP `409`.
