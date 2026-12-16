# Onboarding de Teste: Módulo Vendas — Meus Pedidos, Venda Manual e Curva ABC

> Identificador: `006-sales-abc-orders`
> Data: `2026-12-16`

## 1. Pré-requisitos de Ambiente

1. Banco PostgreSQL com migrações `0001` a `0008` aplicadas (`npx.cmd prisma migrate status`).
2. Servidor local ativo (`npm.cmd run dev`) e conta autenticada no `milhaum`.

## 2. Roteiro Executável Ponta a Ponta (Jornada Completa)

### Passo 1 — Conferir Estado Inicial Sem Vendas Simuladas (`RF-01`)
1. Acesse `/vendas` e `/vendas/curva-abc`.
2. Confirme que não existem vendas simuladas automáticas: `/vendas` exibe o estado vazio `"Nenhuma venda encontrada para o período e filtros selecionados."`.

### Passo 2 — Configurar Alíquota Padrão de Imposto (`RF-06`)
1. Na barra superior de `/vendas`, clique em **Alíquota de imposto**.
2. Defina a alíquota padrão global como `10,00%` e salve (tente informar `105%` antes para confirmar a validação `0%`–`100%`).

### Passo 3 — Criar Anúncio com Produto de Dropshipping e Efetuar Venda Manual (`RF-10`)
1. Acesse `/dropshipping`, escolha um produto com estoque positivo e clique em **Adicionar aos anúncios**.
2. Salve o anúncio em `/gerenciamento/anuncios` (ele nascerá com status **Não conectado**).
3. No card/linha desse anúncio **Não conectado**, clique em **Efetuar venda manual**.
4. Informe somente o valor recebido da venda (ex.: `R$ 150,00`) e confirme.
5. Confirme também que anúncios alternados para **Conectado** não exibem o botão **Efetuar venda manual**.

### Passo 4 — Auditar Venda, Custo Eventual e Privacidade Visual (`/vendas`, `RF-02`..`RF-05`, `RF-08`)
1. Volte para `/vendas` e verifique o pedido listado com origem **Venda Manual**, comissão `R$ 0,00`, frete `R$ 0,00`, imposto `10%` (`R$ 15,00`), custo do item de dropshipping e selo colorido de margem.
2. Expanda o card do pedido e clique em **+ Adicionar custo eventual**, lançando `R$ 5,00` (`Embalagem extra`), verificando o recálculo imediato de lucro e margem.
3. Clique no ícone de **olho** para testar a máscara de privacidade visual e valide a responsividade em largura `360 px`.

### Passo 5 — Acionar Pedido ao Fabricante de Dropshipping (`RF-09`)
1. No item de dropshipping do pedido em `/vendas`, tente clicar em **Criar pedido ao fornecedor** com usuário `DEMO` ou sem `CPF` em `/perfil` para validar o bloqueio orientativo (`SUBSCRIPTION_REQUIRED` ou `PROFILE_INCOMPLETE_CPF`).
2. Com conta `ACTIVE` e perfil completo em `/perfil`, preencha o endereço de entrega e confirme o registro: valide a reserva atômica do estoque da variação em `/dropshipping` e o botão **Copiar resumo** do destinatário.

### Passo 6 — Validar Classificação na Curva ABC (`/vendas/curva-abc`, `RF-07`)
1. Acesse `/vendas/curva-abc`, filtre pelo período atual e verifique os 4 cards consolidados (`Curva A`, `Curva B`, `Curva C`, `Curva Z`) e a tabela ranqueada por faturamento bruto acumulado.

## 3. Verificação Final (Execução pós-coding)

- `npx.cmd prisma migrate deploy` e `npx.cmd prisma migrate status`: `8` migrações aplicadas (`0008_sales_abc_orders` aplicada; `Database schema is up to date!`).
- `npm.cmd run typecheck`: `0` erros (`tsc --noEmit`).
- `npm.cmd test`: `22` arquivos de teste, `70` testes aprovados (`vitest run`).
- `npm.cmd run build`: build de produção `Next.js 15.5.29` concluído com sucesso (`35/35` rotas compiladas).