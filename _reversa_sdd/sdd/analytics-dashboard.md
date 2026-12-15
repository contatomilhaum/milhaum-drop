# Spec: Módulo Analítico — Dashboard e Relatórios de Desempenho

> Selo 🟡 PLANEJADO em todos os itens. Especificação orientada a comportamento para o componente `analytics-dashboard` do projeto **milhaum**.

**Versão:** 1.0
**Status:** Rascunho
**Autor:** reversa-spec-sdd
**Data:** 2026-12-14
**Reviewers:** N/A

---

## 1. Resumo

🟡 O componente `analytics-dashboard` entrega o módulo **Analítico** do MVP, incluindo o **Dashboard** inicial (4 KPIs principais e gráfico temporal "Resumo de Receitas"), **Desempenho por Anúncio** (vendas em 30/60/90/120 dias), **Produtos Internos Analítico** (com exportação em planilha) e **Resumo Mensal por Marketplace**.

---

## 2. Contexto e Motivação

**Problema:**
🟡 Vendedores que gerenciam múltiplas lojas não conseguem enxergar em poucos segundos durante o dia se a operação consolidada está crescendo e mantendo margem positiva, nem comparar quais anúncios estão perdendo tração ao longo de 30, 60, 90 e 120 dias.

**Evidências:**
🟡 Baseado no [`prd.md`](../prd.md) e em 4 telas de referência do Gestor Seller: `Dashboard` (cards `Faturamento`, `Líq. do Marketplace`, `Lucro Bruto`, `Margem`, botão ocultar valores e gráfico `Resumo de Receitas` com tooltip de `Faturamento`, `Líq. do Marketplace`, `Lucro`, `Ticket Médio`, `Vendas`, `Unidades Vendidas`), `Desempenho Por Anúncio` (colunas `SKU`, `Imagem`, `Título`, `Conta`, `30 DIAS`, `60 DIAS`, `90 DIAS`, `120 DIAS`), `Analítico > Produtos Internos` (com `Exportar Planilha`, `Custo Unitário Médio`, `Preço Médio`, `Unidades Vendidas Totais`, `Total Faturado`, `Represent.`, `Lucro`, `Margem`) e `Resumo` comparativo mensal por marketplace.

**Por que agora:**
🟡 O Dashboard é a tela acessada diariamente por **Arthur** pelo celular (PWA) durante os intervalos do trabalho para validar o fechamento financeiro sem prejuízo.

---

## 3. Goals (Objetivos)

- 🟡 G-01: Entregar visão consolidada de faturamento, líquido do marketplace, lucro bruto e margem % em menos de 1 segundo ao abrir o Dashboard no desktop ou PWA.
- 🟡 G-02: Permitir identificação de tendência diária (Receitas, Lucro, Ticket Médio e Unidades Vendidas) por meio do gráfico interativo "Resumo de Receitas".
- 🟡 G-03: Permitir acompanhamento de giro por anúncio (30/60/90/120 dias) e rentabilidade por produto interno com exportação em planilha `.xlsx`/`.csv`.
- 🟡 G-04: Permitir comparação mensal lado a lado entre Mercado Livre, Shopee e TikTok Shop na visão de Resumo Analítico.

**Métricas de sucesso:**
| Métrica | Baseline atual | Target | Prazo |
|---|---|---|---|
| 🟡 Tempo de carregamento do Dashboard no PWA (4G) | 🟡 N/A | 🟡 < 800ms para agregações de 90 dias | 🟡 3 meses |
| 🟡 Frequência semanal de acesso ao Dashboard por usuário ativo | 🟡 0 | 🟡 >= 3 sessões/semana por usuário pagante | 🟡 3 meses |
| 🟡 Taxa de sucesso na exportação de planilha | 🟡 N/A | 🟡 >= 99% sem timeout até 5.000 linhas | 🟡 3 meses |

---

## 4. Non-Goals (Fora do Escopo)

- 🟡 NG-01: Métricas de `Custo de Ads`, `Lucro Pós Ads` e `MPA` (Margem Pós Ads) no MVP, visto que o módulo de Ads está fora do escopo.
- 🟡 NG-02: Relatórios fiscais/contábeis completos (seção `Relatório` e `Financeiro Beta` das referências ficam fora do MVP).
- 🟡 NG-03: Previsão de demanda baseada em inteligência artificial ou alertas automatizados por WhatsApp/push nativo de iOS/Android fora do PWA.
- 🟡 NG-04: Criação de dashboards customizáveis com arrastar-e-soltar (drag-and-drop) pelo usuário no MVP.

---

## 5. Usuários e Personas

**Usuário primário:** 🟡 **Arthur — Novo empreendedor digital** (verifica o Dashboard pelo celular durante intervalos no emprego principal e analisa tabelas detalhadas e exportações no desktop à noite).
**Usuário secundário:** 🟡 Nenhum no MVP.

**Jornada atual (sem a feature):**
1. 🟡 Arthur precisa abrir três aplicativos diferentes dos marketplaces durante o expediente para tentar somar de cabeça quanto vendeu no dia.
2. 🟡 Não consegue saber o ticket médio consolidado nem comparar o lucro de Mercado Livre vs. Shopee vs. TikTok Shop mês a mês.

**Jornada futura (com a feature):**
1. 🟡 Arthur abre o PWA do **milhaum** no celular, toca nos filtros de período (`Últimos 30 dias` ou `Hoje`) e enxerga imediatamente os 4 cards de KPI e o gráfico diário.
2. 🟡 Caso esteja perto de colegas no trabalho, ativa o botão de privacidade (ícone olho) para ocultar valores monetários.
3. 🟡 À noite no desktop, abre `Desempenho por Anúncio`, `Produtos Internos` (exportando planilha se desejar) e `Resumo` mensal para planejar novos anúncios.

---

## 6. Requisitos Funcionais

### 6.1 Requisitos Principais

| ID | Requisito | Prioridade | Critério de Aceite |
|---|---|---|---|
| RF-01 | 🟡 O sistema deve exibir no `Dashboard` 4 cards de KPI consolidados segundo os filtros ativos (`Período`, `Loja/Marketplace`, `Conta`): `Faturamento`, `Líquido do Marketplace`, `Lucro Bruto` e `Margem (%)`. | Must | Dado um período de 30 dias com vendas sincronizadas, quando o Dashboard carrega ou muda o filtro de conta, então os 4 cards recalculam exatamente a partir dos pedidos válidos (não cancelados) do filtro. |
| RF-02 | 🟡 O sistema deve renderizar o gráfico interativo `"Resumo de Receitas"` com séries temporais de `Faturamento`, `Líquido do Marketplace` e `Lucro`, exibindo tooltip ao passar o mouse/tocar com `Faturamento`, `Líq. do Marketplace`, `Lucro`, `Ticket Médio`, `Vendas` e `Unidades Vendidas` do ponto selecionado. | Must | Dado vendas distribuídas em múltiplos dias do período, quando o usuário toca ou passa o cursor em uma data no gráfico, então o tooltip exibe os 6 indicadores calculados para aquela data. |
| RF-03 | 🟡 O usuário deve poder alternar o modo de privacidade (botão ícone de olho no topo) para ocultar/exibir valores financeiros nos cards e tabelas analíticas durante a sessão. | Should | Dado o usuário clicando no ícone de olho, quando ativado, então todos os valores monetários são mascarados (ex.: `R$ •••••`) até novo clique. |
| RF-04 | 🟡 O sistema deve disponibilizar a tela `Analítico > Desempenho Por Anúncio` com busca por título/SKU, seletor de itens por página, filtros de loja/conta e tabela ordenável exibindo `SKU`, `Imagem`, `Título`, `Conta` e volume de unidades vendidas em `30 DIAS`, `60 DIAS`, `90 DIAS` e `120 DIAS`. | Must | Dado um anúncio ativo há 90 dias com vendas registradas, quando o usuário ordena pela coluna `30 DIAS` decrescente, então os anúncios são listados do maior para o menor volume nos últimos 30 dias. |
| RF-05 | 🟡 O sistema deve disponibilizar a tela `Analítico > Produtos Internos` com busca, filtros de período/loja/conta e tabela mostrando `Produto (imagem, título, SKU)`, `Custo Unitário Médio`, `Preço Médio`, `Unidades Vendidas Totais`, `Total Faturado`, `Represent. (%)`, `Lucro`, `Margem (%)` e ação para abrir gráfico detalhado do produto. | Must | Dado 3 produtos internos vendidos no período, quando a tela carrega, então a soma de `Represent. (%)` dos itens exibidos totaliza 100% (com arredondamento controlado) e cada linha reflete lucro e margem reais. |
| RF-06 | 🟡 O usuário deve poder exportar a visão filtrada de `Analítico > Produtos Internos` através do botão `Exportar Planilha` gerando arquivo `.xlsx` ou `.csv` com os mesmos filtros ativos. | Must | Dado filtros aplicados em Produtos Internos, quando o usuário clica em `Exportar Planilha`, então o navegador inicia o download de arquivo contendo exatamente as linhas e colunas do filtro ativo. |
| RF-07 | 🟡 O sistema deve disponibilizar a tela `Analítico > Resumo` apresentando matriz comparativa dos últimos 6 meses por marketplace conectado (`Mercado Livre`, `Shopee`, `TikTok Shop`) com as métricas `Faturamento`, `Líq. do Marketplace`, `Lucro Bruto` e `Margem`. | Must | Dado vendas em Mercado Livre e Shopee nos últimos 3 meses, quando o usuário abre `Analítico > Resumo`, então cada marketplace possui bloco próprio com valores agregados mês a mês. |

### 6.2 Fluxo Principal (Happy Path)

1. O usuário abre o **milhaum** (desktop ou PWA no celular), caindo diretamente no `Dashboard`.
2. O sistema aplica o filtro padrão (`Últimos 30 dias`, `Todas` as lojas, `Todas` as contas) e exibe os 4 cards KPI e o gráfico `Resumo de Receitas`.
3. O usuário interage com o gráfico para inspecionar o faturamento, lucro e ticket médio de um dia específico.
4. O usuário navega para `Analítico > Produtos Internos`, verifica o produto mais representativo e exporta a planilha para análise externa.
5. O usuário consulta `Desempenho Por Anúncio` e `Resumo` mensal para comparar canais.
6. Resultado: o vendedor acompanha a saúde do negócio multicanal em segundos sem cruzar planilhas manuais.

### 6.3 Fluxos Alternativos

**Fluxo Alternativo A — Conta Nova Sem Vendas Sincronizadas:**
1. O usuário acabou de criar a conta ou ainda não teve pedidos sincronizados no período escolhido.
2. Os 4 cards exibem `R$ 0,00` / `0,00%`, o gráfico exibe estado vazio informativo com botão `"Conectar lojas"` ou `"Explorar catálogo Dropshipping"`.

**Fluxo Alternativo B — Uso em Tela Pequena (PWA 360px):**
1. No celular, os 4 KPI cards são dispostos em grade 2x2 e as tabelas largas de `Produtos Internos` e `Resumo` ganham rolagem horizontal suave com coluna do produto/métrica fixada à esquerda.

---

## 7. Requisitos Não-Funcionais

| ID | Requisito | Valor alvo | Observação |
|---|---|---|---|
| RNF-01 | Performance | Agregações do Dashboard e Resumo < 800ms no P95 | Utilizar consultas agregadas no banco ou materialização/cache com invalidação na entrada de pedidos |
| RNF-02 | Disponibilidade | >= 99,5% uptime | Consultas analíticas lêem dados já persistidos localmente |
| RNF-03 | Responsividade e PWA | Gráficos interativos responsivos a toque (touch tooltip) em viewports >= 360px | Evitar tooltips que dependam apenas de hover de mouse |
| RNF-04 | Segurança | Agregações filtradas obrigatoriamente por `user_id` no servidor; proteção contra CSV formula injection na exportação | Células iniciadas com `=`, `+`, `-`, `@` escapadas em exportações CSV |

---

## 8. Design e Interface

**Componentes afetados:** Entrada principal `Analítico` (`/analitico`) no menu lateral (organizando as visões `Dashboard`, `Resumo`, `Produtos Internos` e `Vendas Por Anúncios`), barra de filtros (`Período`, `Loja`, `Conta`, botão olho), `KpiSummaryCards`, `RevenueSummaryChart`, `ProductAnalyticsTable`, `ListingPerformanceTable` e `MonthlyChannelSummary`.

**Comportamento esperado:**
Visual limpo e fiel às referências do Gestor Seller: cards brancos com borda colorida sutil (roxo Faturamento, azul Líquido, verde Lucro Bruto, verde-água Margem), gráfico de área suave com três séries empilhadas/sobrepostas e controles de zoom/reset, e badges coloridos de margem nas tabelas.

**Estados da UI:**
- Estado vazio: ilustração/aviso neutro nos gráficos e tabelas ("Sem dados para o período selecionado").
- Estado de carregamento: placeholders animados (skeletons) nos 4 cards e na área do gráfico sem causar layout shift.
- Estado de erro: mensagem discreta com botão `"Tentar novamente"` caso alguma consulta analítica falhe, sem derrubar o menu lateral.
- Estado de sucesso: atualização fluida de cards e gráfico ao trocar período, loja ou conta.

---

## 9. Modelo de Dados

**Entidades novas ou modificadas:**

```
-- O módulo Analítico consome principalmente projeções/agregações das entidades
-- SalesOrder, SalesOrderItem, InternalProduct, MarketplaceListing e MarketplaceConnection.

AnalyticsDailySnapshot (opcional / view materializada para performance) {
  user_id: uuid
  connection_id: uuid
  marketplace: enum
  metric_date: date
  orders_count: integer
  units_sold: integer
  gross_revenue: decimal(12,2)
  marketplace_net: decimal(12,2)
  gross_profit: decimal(12,2)
}
```

**Migrações necessárias:** Sim — criação de índices analíticos sobre `SalesOrder` e `SalesOrderItem` (ou view materializada `AnalyticsDailySnapshot`).

---

## 10. Integrações e Dependências

| Dependência | Tipo | Impacto se indisponível |
|---|---|---|
| `sales-abc-orders` (`SalesOrder`, `SalesOrderItem`) | Obrigatória | Sem pedidos sincronizados o Dashboard exibe valores zerados com estado vazio |
| `product-listing-management` (`InternalProduct`, `MarketplaceListing`) | Obrigatória | Necessária para agrupar desempenho por produto interno e por anúncio |
| `marketplace-connections` (`MarketplaceConnection`) | Obrigatória | Alimenta filtros de conta e blocos por canal no Resumo mensal |
| Biblioteca de gráficos web responsiva e gerador XLSX/CSV | Obrigatória | Falha na lib de exportação impede download da planilha; exibir erro claro sem afetar visualização na tela |

---

## 11. Edge Cases e Tratamento de Erros

| Cenário | Trigger | Comportamento esperado |
|---|---|---|
| EC-01: Período selecionado sem nenhuma venda (ou conta sem histórico) | Usuário escolhe janela de datas futura ou sem pedidos | O sistema exibe `R$ 0,00`, `0,00%`, gráfico plano/estado vazio e `Ticket Médio = R$ 0,00` sem erro de divisão por zero. |
| EC-02: Margem negativa no agregado do período ou de um produto | Custos + taxas superam faturamento | O sistema exibe valor negativo claramente formatado (ex.: `-R$ 100,50` e `-10,06%`) com badge vermelho para alerta imediato. |
| EC-03: Timeout ou falha na geração de planilha grande (> 5.000 linhas) | Consulta pesada ou erro de memória ao exportar `.xlsx` | O sistema retorna timeout controlado (> 15s) ou erro recuperável e orienta o usuário a restringir o período antes de exportar novamente. |
| EC-04: Fuso horário divergente nas datas do gráfico | Pedidos retornados em UTC pelas APIs dos marketplaces vs. horário do vendedor (BRT `-03:00`) | O sistema agrupa todas as séries diárias e mensais usando o fuso `America/Sao_Paulo` para alinhar ao fechamento real do vendedor brasileiro. |

---

## 12. Segurança e Privacidade

- **Autenticação:** Obrigatória em todos os endpoints analíticos e de exportação.
- **Autorização:** Toda query analítica aplica filtro obrigatório `user_id = current_user.id`.
- **Dados sensíveis:** Receitas, margens e custos são dados confidenciais do negócio; exportações não incluem dados pessoais sensíveis de compradores finais.
- **Auditoria:** Registrar downloads de exportação de planilhas com timestamp e filtros aplicados.

---

## 13. Plano de Rollout

- **Estratégia:** Lançamento integrado ao módulo Vendas; validar cálculos agregados comparando Dashboard vs. soma manual dos pedidos em contas piloto antes da abertura aos 20 pagantes.
- **Como reverter (rollback):** Desabilitar rota de exportação ou fallback para consulta SQL direta caso uma view materializada apresente defasagem.
- **Monitoramento pós-deploy:** Latência P95 dos endpoints `/analytics/*`, taxa de erro em exportações e consistência de soma entre `Vendas` e `Dashboard`.

---

## 14. Open Questions

| # | Pergunta | Impacto | Dono | Prazo |
|---|---|---|---|---|
| OQ-01 | ⚠️ ABERTO: A exportação de planilha na tela `Produtos Internos` deve sair em `.xlsx` (Excel nativo), `.csv`, ou oferecer escolha entre ambos? | Baixo | Henrique | Antes do `/reversa-plan` |
| OQ-02 | ⚠️ ABERTO: O filtro padrão do gráfico e dos cards ao abrir o Dashboard deve ser `Últimos 30 dias` (como na tela de referência) ou `Esse mês`? | Baixo | Henrique | Antes do `/reversa-plan` |

---

## 15. Decisões Tomadas (Decision Log)

| Decisão | Alternativas consideradas | Racional |
|---|---|---|
| Padronizar agrupamento temporal em `America/Sao_Paulo` | Agrupar em UTC puro | Evita que vendas feitas à noite (após 21h BRT) caiam no dia seguinte nos gráficos do Arthur |
| Omitir `Custo Ads`, `Lucro Pós Ads` e `MPA` nesta versão | Exibir colunas zeradas | Alinhado aos Não-Objetivos do `prd.md` (Ads fora do MVP), mantendo interface limpa e honesta |
| Incluir modo de privacidade (ícone olho) nos valores financeiros | Exibir sempre os valores abertos | Visto nas telas de referência e essencial para o Arthur consultar resultados no trabalho sem expor faturamento |

---

## Apêndice

### Referências
- [`prd.md`](../prd.md)
- Telas de referência Gestor Seller (`Dashboard`, `Desempenho Por Anúncio`, `Analítico > Produtos Internos`, `Financeiro/Analítico - Resumo`)

### Histórico de Revisões
| Versão | Data | Autor | Mudanças |
|---|---|---|---|
| 1.0 | 2026-12-14 | reversa-spec-sdd | Criação inicial da spec do módulo Analítico e Dashboard |


---

## Relatório de Avaliação (spec_scorer.py)

- **Score Total:** 100.0/100 — ⭐ Excelente — Pronta para implementação
- **Breakdown:** Completude 100% (30.0/30) | Testabilidade 100% (25.0/25) | Clareza 100% (20.0/20) | Escopo 100% (15.0/15) | Edge Cases 100% (10.0/10)
- **Gaps críticos:** Nenhum
- **Sugestões:** Nenhuma pendência estrutural (resolver `OQ-01` e `OQ-02` antes do `/reversa-plan`)
