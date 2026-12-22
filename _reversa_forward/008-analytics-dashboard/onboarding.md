# Onboarding: Testando o Módulo Analítico (`008-analytics-dashboard`)

> Identificador: `008-analytics-dashboard`
> Data: `2026-12-22`

## 1. Pré-requisitos

1. Ambiente local configurado com `.env` válido e banco PostgreSQL acessível.
2. Migrações aplicadas até `0010_analytics_indexes_and_audit`:
   ```powershell
   npx.cmd prisma migrate deploy
   npx.cmd prisma generate
   ```
3. Ter uma conta autenticada com pelo menos:
   - 1 anúncio `NOT_CONNECTED` com venda manual registrada (via `/gerenciamento/anuncios` → `"Efetuar venda manual"`), preferencialmente incluindo um produto próprio (`OWN`) e um produto de dropshipping (`DROPSHIPPING`).
   - Opcionalmente, 1 pedido cancelado/devolvido ou venda criada após `21:00` BRT para validar exclusão e fuso horário.

## 2. Subir o servidor e verificar testes

```powershell
npm.cmd run typecheck; npm.cmd test; npm.cmd run build
npm.cmd run dev
```

## 3. Roteiro de teste manual

1. **Menu lateral e rotas:**
   - Acesse `http://localhost:3000/analitico`.
   - Expanda o grupo **`Analítico`** no menu lateral e confirme os 4 sublinks: **`Visão Geral`**, **`Resumo Financeiro`**, **`Desempenho por Anúncio`** e **`Desempenho por Produto`**.
   - Repita em viewport mobile (`360 px`) abrindo o menu sanduíche.
2. **Visão Geral (`/analitico`):**
   - Confirme que o filtro inicial vem em **`Últimos 7 dias`**.
   - Verifique os 4 cartões (`Faturamento`, `Líquido do Marketplace`, `Lucro Bruto`, `Margem (%)`) e que pedidos cancelados/devolvidos não são somados.
   - Alterne o filtro de canal para **`Venda Manual`** e confirme que os números recalculam.
   - Passe o mouse / toque em um dia no gráfico **`Resumo de Receitas`** e confira os 6 indicadores no tooltip (`Faturamento`, `Líq. do Marketplace`, `Lucro`, `Ticket Médio`, `Vendas`, `Unidades Vendidas`).
   - Teste zoom/reset no gráfico e clique no **ícone de olho** para mascarar valores monetários (`R$ •••••`).
3. **Resumo Financeiro (`/analitico/resumo-financeiro`):**
   - Confirme que o modo de privacidade permanece ativo se ativado na etapa anterior e depois desative-o.
   - Verifique a matriz dos últimos 6 meses por canal (`Mercado Livre`, `Shopee`, `TikTok Shop` e **`Venda Manual`**).
4. **Desempenho por Anúncio (`/analitico/desempenho-anuncios`):**
   - Busque por título ou SKU, alterne itens por página e ordene pela coluna **`30 dias`** em ordem decrescente.
   - Confira os volumes de `30 dias`, `60 dias`, `90 dias` e `120 dias`.
5. **Desempenho por Produto (`/analitico/desempenho-produtos`):**
   - Confirme que **`Todos`** lista produtos próprios e de dropshipping e que a coluna **`Represent. (%)`** soma **`100,00%`**.
   - Alterne o filtro de origem entre **`Todos`**, **`Produtos Internos`** e **`Dropshipping`**.
   - Clique em uma linha para abrir o gráfico de evolução do produto.
   - Clique em **`Exportar Planilha`**, baixe primeiro em **`.xlsx`** e depois em **`.csv`**, verificando que ambos trazem apenas as linhas do filtro ativo e não contêm dados pessoais de compradores.
   - Consulte a tabela `analytics_audit_logs` e confirme o registro de ambas as exportações.
6. **Cenário vazio:**
   - Filtre um intervalo sem vendas e confirme `R$ 0,00`, `0,00%`, `Ticket Médio = R$ 0,00` e estado vazio com CTAs para conectar lojas ou explorar Dropshipping.