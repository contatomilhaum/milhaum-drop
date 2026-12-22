# Requirements: Módulo Analítico — Visão Geral e Relatórios de Desempenho

> Identificador: `008-analytics-dashboard`
> Data: `2026-12-22`
> Pasta da extração reversa: `_reversa_sdd/`
> Confidência: 🟢 CONFIRMADO, 🟡 INFERIDO, 🔴 LACUNA / DÚVIDA

## 1. Resumo executivo

A feature entrega o módulo **Analítico** do **milhaum**, substituindo a tela provisória atual de `/analitico` por quatro páginas organizadas no menu lateral: **Visão Geral**, **Resumo Financeiro**, **Desempenho por Anúncio** e **Desempenho por Produto** (com exportação em `.xlsx` e `.csv`). O objetivo é permitir que o vendedor acompanhe, tanto no computador quanto no celular via Aplicativo Web Progressivo (PWA), se suas lojas e vendas manuais estão gerando lucro real líquido e quais produtos ou anúncios sustentam ou perdem tração, sem cruzar planilhas manuais.

## 2. Contexto a partir do legado

| Fonte | Trecho relevante | Confidência |
|-------|------------------|-------------|
| `_reversa_sdd/architecture.md#4-dívidas-técnicas-e-pontos-de-atenção` | Registra que a rota `/analitico` ainda não possui camada de domínio nem interface definitiva, operando como tela provisória. | 🟢 |
| `_reversa_sdd/inventory.md#4-pontos-de-entrada-e-configurações` | Confirma a existência da entrada `/analitico` no aplicativo principal, pronta para substituir o componente provisório. | 🟢 |
| `_reversa_sdd/domain.md#1-glossário-do-domínio` | Define vendedor (`User`), loja conectada (`MarketplaceConnection`), produto próprio (`InternalProduct`), variação, anúncio (`CatalogListing`) e catálogo de fabricantes (`SupplierProduct`). | 🟢 |
| `_reversa_sdd/domain.md#4-modelo-de-acesso-matriz-simplificada` | Estabelece isolamento obrigatório por proprietário (`userId`) combinado ao nível de assinatura (`DEMO` ou `ACTIVE`). | 🟢 |
| `_reversa_sdd/domain.md#5-lacunas-e-pontos-pendentes-lacuna` | Aponta o módulo `Analítico` (`/analitico`) como pendência restante do Produto Mínimo Viável (MVP). | 🔴 |
| `_reversa_sdd/addenda/006-sales-abc-orders.md#impacto-por-artefato-da-extração` | Documenta o módulo `Vendas` já entregue com cálculo financeiro em centavos inteiros, custos eventuais, alíquota de imposto por conta com alternativa global, pedidos de origem `MARKETPLACE` e `MANUAL` e exclusão de pedidos cancelados ou devolvidos na Curva ABC. | 🟢 |
| `_reversa_sdd/addenda/007-sales-manual-variants-and-supplier-pix.md#resumo-da-entrega` | Confirma o ajuste na venda manual para computar apenas variações e quantidades efetivamente selecionadas, garantindo precisão nos custos históricos usados pelo Analítico. | 🟢 |
| `_reversa_sdd/sdd/analytics-dashboard.md#6-requisitos-funcionais` | Especificação planejada com os requisitos de indicadores consolidados, gráfico temporal, modo de privacidade, Desempenho por Anúncio, rentabilidade por produto com exportação e comparativo mensal por marketplace. | 🟡 |
| `_reversa_sdd/prd.md#4-escopo-in` | Confirma os quatro recortes funcionais do módulo Analítico dentro do escopo do MVP e a exclusão de métricas de tráfego pago (Ads) e financeiro gerencial completo. | 🟡 |
| `_reversa_sdd/handoff.md#1-estado-atual-do-projeto` | Indica `analytics-dashboard` como o único módulo do MVP ainda não implementado após a entrega das features `001` a `007`. | 🟢 |

## 3. Personas e cenários de uso

| Persona | Objetivo | Cenário-chave |
|---------|----------|---------------|
| Arthur — Novo empreendedor digital (celular / PWA) | Validar rapidamente nos intervalos do emprego principal se os últimos 7 dias estão dando lucro ou prejuízo sem expor valores a terceiros. | Arthur abre **Visão Geral** no celular, ajusta o filtro de período ou canal, ativa o modo de privacidade (botão de olho) e toca em um dia do gráfico para conferir lucro e ticket médio. |
| Arthur — Novo empreendedor digital (computador) | Planejar reposição, precificação e novos anúncios à noite analisando margem real por produto e giro por anúncio. | Arthur acessa **Desempenho por Anúncio**, compara vendas em 30/60/90/120 dias, consulta **Desempenho por Produto** filtrando por origem, exporta a planilha em `.xlsx` ou `.csv` e revisa o **Resumo Financeiro** mensal entre Mercado Livre, Shopee, TikTok Shop e Venda Manual. |

## 4. Regras de negócio novas ou alteradas

1. **RN-01 (Base de pedidos válidos e consistência financeira):** As agregações de **Visão Geral**, **Resumo Financeiro**, **Desempenho por Produto** e **Desempenho por Anúncio** devem considerar apenas pedidos com status válido (excluindo pedidos cancelados e devolvidos), somando valores financeiros já apurados em centavos inteiros no módulo de Vendas (faturamento bruto, líquido do marketplace, impostos, custos de produto, custos extras e custos eventuais). 🟢
   - Origem no legado: `_reversa_sdd/addenda/006-sales-abc-orders.md#impacto-por-artefato-da-extração`
   - Tipo: nova (reutiliza a regra de cálculo em centavos e exclusão de cancelados/devolvidos da Curva ABC)
2. **RN-02 (Fuso horário de agrupamento temporal):** Todas as séries diárias e mensais exibidas em **Visão Geral**, no gráfico `"Resumo de Receitas"` e em **Resumo Financeiro** devem agrupar os pedidos pela data de criação convertida para o fuso `America/Sao_Paulo` (Horário de Brasília — BRT), evitando que vendas registradas após as 21h BRT em Tempo Universal Coordenado (UTC) sejam deslocadas para o dia seguinte. 🟡
   - Origem no legado: `_reversa_sdd/sdd/analytics-dashboard.md#15-decisões-tomadas-decision-log`
   - Tipo: nova
3. **RN-03 (Tratamento de margem negativa e divisão por zero):** Quando não houver pedidos válidos ou unidades vendidas no recorte filtrado, `Ticket Médio` e `Margem (%)` devem retornar `0,00` (sem erro matemático). Quando custos e taxas superarem o faturamento, `Lucro Bruto` e `Margem (%)` devem ser exibidos com sinal negativo explícito e destaque visual de alerta. 🟡
   - Origem no legado: `_reversa_sdd/sdd/analytics-dashboard.md#11-edge-cases-e-tratamento-de-erros`
   - Tipo: nova
4. **RN-04 (Exclusão de métricas de anúncios pagos e financeiro completo):** O módulo Analítico não deve exibir nem calcular `Custo de Ads`, `Lucro Pós Ads`, `MPA` (Margem Pós Ads), contas a pagar/receber ou relatórios fiscais nesta entrega. 🟡
   - Origem no legado: `_reversa_sdd/prd.md#5-não-objetivos-out`
   - Tipo: nova
5. **RN-05 (Isolamento por usuário e privacidade na exportação):** Toda consulta analítica e exportação de planilha deve restringir os dados estritamente ao `userId` da sessão autenticada e não pode incluir dados pessoais de compradores finais (como nome, documento ou endereço). 🟢
   - Origem no legado: `_reversa_sdd/domain.md#4-modelo-de-acesso-matriz-simplificada`
   - Tipo: nova (estende o isolamento por proprietário para o módulo Analítico)
6. **RN-06 (Representatividade percentual em Desempenho por Produto):** A coluna `Represent. (%)` na página **Desempenho por Produto** deve refletir a participação do faturamento de cada linha sobre o faturamento total do conjunto filtrado, somando `100,00%` com arredondamento controlado quando houver faturamento maior que zero (e `0,00%` quando o faturamento total for zero). 🟡
   - Origem no legado: `_reversa_sdd/sdd/analytics-dashboard.md#6-requisitos-funcionais`
   - Tipo: nova
7. **RN-07 (Inclusão integral de origens e produtos com separação por filtro):** Todas as quatro visões analíticas devem incluir por padrão tanto pedidos de origem `MARKETPLACE` quanto de origem `MANUAL`, e tanto produtos próprios (`OWN`) quanto itens de `DROPSHIPPING`. A separação entre eles ocorre exclusivamente por filtros: `"Venda Manual"` no filtro de canal/loja (e como bloco próprio em **Resumo Financeiro**) e `"Produtos Internos"` / `"Dropshipping"` (além de `"Todos"`) no filtro de origem em **Desempenho por Produto**. 🟢
   - Origem no legado: `_reversa_sdd/addenda/006-sales-abc-orders.md#impacto-por-artefato-da-extração`
   - Tipo: nova (confirmada na sessão de esclarecimentos de `2026-12-22`)

## 5. Requisitos Funcionais

| ID | Requisito | Prioridade | Critério de aceite | Confidência |
|----|-----------|------------|--------------------|-------------|
| RF-01 | O sistema deve substituir a tela provisória de `/analitico` e expandir o grupo `Analítico` do menu lateral (no mesmo padrão de sublinks de `Vendas > Curva ABC`) com as quatro páginas: **Visão Geral** (`/analitico`), **Resumo Financeiro** (`/analitico/resumo-financeiro`), **Desempenho por Anúncio** (`/analitico/desempenho-anuncios`) e **Desempenho por Produto** (`/analitico/desempenho-produtos`). | Must | Dado um usuário autenticado em desktop ou celular (`>= 360 px`), quando abre o grupo `Analítico` no menu lateral, então visualiza os quatro sublinks com os nomes exatos e consegue navegar entre todas as páginas sem erro. | 🟢 |
| RF-02 | O sistema deve exibir em **Visão Geral** quatro cartões de Indicador-Chave de Desempenho (KPI) recalculados conforme os filtros ativos (`Período`, `Loja/Canal` incluindo `Venda Manual`, e `Conta`): `Faturamento`, `Líquido do Marketplace`, `Lucro Bruto` e `Margem (%)`. Ao abrir sem filtro selecionado, o período padrão deve ser **`Últimos 7 dias`** em BRT (`America/Sao_Paulo`). | Must | Dado um usuário abrindo **Visão Geral** sem filtros na URL, quando a página carrega, então aplica `Últimos 7 dias` como padrão e recalcula os quatro cartões com exatidão ao trocar período, canal (`Mercado Livre`, `Shopee`, `TikTok Shop` ou `Venda Manual`) ou conta, excluindo cancelados e devolvidos. | 🟢 |
| RF-03 | O sistema deve renderizar em **Visão Geral** o gráfico temporal interativo `"Resumo de Receitas"` com séries de `Faturamento`, `Líquido do Marketplace` e `Lucro` agrupadas em BRT (`America/Sao_Paulo`), com controles de reset/zoom e dica contextual (tooltip) acionável por cursor e toque exibindo os seis indicadores do ponto: `Faturamento`, `Líq. do Marketplace`, `Lucro`, `Ticket Médio`, `Vendas` e `Unidades Vendidas`. | Must | Dado pedidos distribuídos em mais de um dia do período filtrado, quando o usuário passa o cursor ou toca sobre uma data no gráfico, então a dica contextual exibe exatamente os seis indicadores referentes àquela data. | 🟡 |
| RF-04 | O sistema deve oferecer um botão de modo de privacidade (ícone de olho) no topo do módulo Analítico para ocultar e reexibir todos os valores monetários nos cartões e tabelas analíticas durante a sessão atual. | Should | Dado que o usuário aciona o botão de olho, quando o modo de privacidade está ativo, então valores monetários são mascarados (por exemplo, `R$ •••••`) nas quatro páginas analíticas até novo acionamento. | 🟡 |
| RF-05 | O sistema deve disponibilizar a página **Desempenho por Anúncio** com busca por título ou Unidade de Manutenção de Estoque (SKU), filtros de loja/canal (incluindo `Venda Manual`) e conta, seletor de itens por página, paginação e tabela ordenável exibindo `SKU`, `Imagem`, `Título`, `Conta` e volume de unidades vendidas nas janelas de `30 dias`, `60 dias`, `90 dias` e `120 dias`. | Must | Dado anúncios com histórico de vendas nos últimos 120 dias, quando o usuário ordena pela coluna `30 dias` em ordem decrescente, então os anúncios aparecem do maior para o menor volume vendido nesse intervalo. | 🟡 |
| RF-06 | O sistema deve disponibilizar a página **Desempenho por Produto** listando todos os produtos vendidos (`OWN` e `DROPSHIPPING`), com busca, filtros de período, loja/canal (incluindo `Venda Manual`), conta e origem (`Todos`, `Produtos Internos`, `Dropshipping`), exibindo `Produto (imagem, título, SKU)`, `Custo Unitário Médio`, `Preço Médio`, `Unidades Vendidas Totais`, `Total Faturado`, `Represent. (%)`, `Lucro`, `Margem (%)` e ação para abrir o gráfico de evolução do produto selecionado. | Must | Dado produtos próprios e de dropshipping vendidos no período filtrado, quando o usuário abre **Desempenho por Produto** ou filtra por `"Produtos Internos"`, então cada linha exibe lucro e margem consistentes com os pedidos válidos e a soma de `Represent. (%)` fecha em `100,00%` com arredondamento controlado. | 🟢 |
| RF-07 | O sistema deve permitir exportar a visão filtrada de **Desempenho por Produto** pelo botão `"Exportar Planilha"`, oferecendo ao usuário a escolha entre os formatos **`.xlsx`** e **`.csv`** (codificado em UTF-8, separador `;` e células protegidas contra injeção de fórmulas), preservando exatamente as linhas e colunas do filtro ativo e registrando auditoria do download (timestamp, formato e filtros aplicados). | Must | Dado filtros ativos em **Desempenho por Produto**, quando o usuário aciona `"Exportar Planilha"` e escolhe `.xlsx` ou `.csv`, então o sistema inicia o download no formato selecionado contendo somente os registros filtrados, neutralizando prefixos de fórmula em `.csv`. | 🟢 |
| RF-08 | O sistema deve disponibilizar a página **Resumo Financeiro** com matriz comparativa dos últimos 6 meses por canal (`Mercado Livre`, `Shopee`, `TikTok Shop` e bloco próprio `Venda Manual`), exibindo `Faturamento`, `Líq. do Marketplace`, `Lucro Bruto` e `Margem (%)` mês a mês. | Must | Dado vendas registradas em marketplaces e em venda manual nos últimos 6 meses, quando o usuário abre **Resumo Financeiro**, então cada canal (incluindo `Venda Manual`) apresenta seu bloco próprio com os totais consolidados por mês em BRT. | 🟢 |

## 6. Requisitos Não Funcionais

| Tipo | Requisito | Evidência ou justificativa | Confidência |
|------|-----------|----------------------------|-------------|
| Desempenho e arquitetura de consulta | As consultas agregadas de **Visão Geral** e **Resumo Financeiro** devem operar diretamente sobre os registros de pedidos e itens com índices analíticos apropriados (sem tabela de snapshot materializado nesta entrega), visando responder em menos de `800 ms` no Percentil 95 (P95) para janelas de até `90 dias`. | Decisão da sessão de esclarecimentos (`2026-12-22`) combinada à meta de `_reversa_sdd/sdd/analytics-dashboard.md#7-requisitos-não-funcionais`: tempo real sem risco de defasagem. | 🟢 |
| Desempenho e timeout | A exportação de planilha em **Desempenho por Produto** (`.xlsx` ou `.csv`) deve suportar até `5.000 linhas` com timeout controlado de `15 segundos`, retornando erro recuperável orientando a reduzir o período se exceder o limite. | Origem em `_reversa_sdd/sdd/analytics-dashboard.md#11-edge-cases-e-tratamento-de-erros`. | 🟡 |
| Disponibilidade e resiliência | O módulo Analítico deve manter disponibilidade mínima de `99,5%` e apresentar botão `"Tentar novamente"` em falhas de consulta sem derrubar a navegação principal; estados de carregamento devem usar esqueletos visuais sem deslocamento de layout. | Origem em `_reversa_sdd/sdd/analytics-dashboard.md#7-requisitos-não-funcionais` e `#8-design-e-interface`. | 🟡 |
| Responsividade e PWA | Todas as telas e gráficos do módulo devem operar corretamente em viewports a partir de `360 px` de largura, dispondo os cartões de KPI em grade `2x2` no celular, rolagem horizontal suave com primeira coluna fixa em tabelas largas e tooltips acionáveis por toque. | Origem em `_reversa_sdd/sdd/analytics-dashboard.md#63-fluxos-alternativos` e `#7-requisitos-não-funcionais`. | 🟡 |
| Segurança | Todos os endpoints analíticos e de exportação devem exigir sessão autenticada (retornando código de Protocolo de Transferência de Hipertexto — HTTP `401` se não autenticado), filtrar obrigatoriamente por `userId` da sessão e neutralizar prefixos de fórmula (`=`, `+`, `-`, `@`) em células de texto exportadas em CSV. | Alinhado a `_reversa_sdd/domain.md#4-modelo-de-acesso-matriz-simplificada` e `_reversa_sdd/sdd/analytics-dashboard.md#7-requisitos-não-funcionais`. | 🟢 |
| Observabilidade | O sistema deve registrar em log de auditoria cada exportação de planilha (`timestamp`, `userId`, formato `.xlsx`/`.csv` e filtros aplicados) e permitir acompanhar latência P95 e taxa de erro das consultas analíticas. | Origem em `_reversa_sdd/sdd/analytics-dashboard.md#12-segurança-e-privacidade` e `#13-plano-de-rollout`. | 🟡 |
| Princípios do projeto | Não há arquivo `.reversa/principles.md` cadastrado neste projeto; nenhum conflito de princípio foi identificado. | Verificação realizada na raiz `.reversa/` em `2026-12-22`. | 🟢 |

## 7. Critérios de Aceitação

```gherkin
Cenário: Navegação pelos sublinks do grupo Analítico no menu lateral (RF-01)
  Dado que o usuário autenticado acessa o sistema em um celular com 360 px ou desktop
  Quando o usuário expande o grupo "Analítico" no menu lateral
  Então visualiza e consegue navegar para "Visão Geral", "Resumo Financeiro", "Desempenho por Anúncio" e "Desempenho por Produto" mantendo o menu acessível

Cenário: Período padrão de Últimos 7 dias e exclusão de cancelados em Visão Geral (RF-02)
  Dado que o usuário possui 2 pedidos pagos nos últimos 7 dias e 1 pedido cancelado no mesmo período
  Quando o usuário abre "Visão Geral" sem informar filtro de período
  Então o filtro "Últimos 7 dias" é aplicado automaticamente e os 4 cartões refletem exclusivamente os 2 pedidos pagos

Cenário: Filtro por canal Venda Manual em Visão Geral (RF-02, RN-07)
  Dado que o usuário possui pedidos de marketplace e pedidos de origem MANUAL
  Quando o usuário seleciona o filtro "Venda Manual" em Loja/Canal
  Então os 4 cartões e o gráfico exibem exclusivamente os valores agregados dos pedidos manuais

Cenário: Período sem vendas evita divisão por zero (RF-02, RF-03)
  Dado que não existem pedidos válidos no período selecionado pelo usuário
  Quando a página "Visão Geral" é renderizada
  Então os cartões exibem R$ 0,00 e 0,00%, o Ticket Médio exibe R$ 0,00 e o gráfico apresenta estado vazio com ação para conectar lojas ou explorar o catálogo de Dropshipping

Cenário: Tooltip do gráfico "Resumo de Receitas" em BRT (RF-03)
  Dado que o usuário possui um pedido registrado às 22h30 no Horário de Brasília (BRT) do dia 10
  Quando o usuário toca ou posiciona o cursor sobre o dia 10 no gráfico "Resumo de Receitas"
  Então o tooltip contabiliza esse pedido no dia 10 e exibe Faturamento, Líq. do Marketplace, Lucro, Ticket Médio, Vendas e Unidades Vendidas

Cenário: Alerta visual para margem negativa (RF-02, RF-06)
  Dado que a soma de custos e taxas de um produto ou período supera o faturamento bruto
  Quando o usuário visualiza o cartão em "Visão Geral" ou a linha em "Desempenho por Produto"
  Então o sistema exibe Lucro e Margem (%) negativos formatados claramente com indicador visual vermelho

Cenário: Ativação e desativação do modo de privacidade (RF-04)
  Dado que o usuário está visualizando valores monetários em "Visão Geral"
  Quando o usuário clica no ícone de olho para ativar o modo de privacidade
  Então todos os valores monetários nos cartões e tabelas analíticas são substituídos por máscara visual até novo clique

Cenário: Ordenação e busca em Desempenho por Anúncio (RF-05)
  Dado que o usuário possui anúncios com vendas nos últimos 120 dias
  Quando o usuário busca por um SKU ou título e ordena pela coluna "30 dias" em ordem decrescente
  Então a tabela exibe apenas os anúncios compatíveis com a busca ordenados do maior para o menor volume vendido em 30 dias

Cenário: Inclusão de todos os produtos e filtro por origem em Desempenho por Produto (RF-06, RN-07)
  Dado que o usuário vendeu produtos próprios (OWN) e de dropshipping no período filtrado
  Quando a página "Desempenho por Produto" carrega e o usuário alterna o filtro de origem entre "Todos", "Produtos Internos" e "Dropshipping"
  Então "Todos" lista ambos os tipos somando 100,00% em "Represent. (%)", cada filtro específico isola somente sua origem com recálculo proporcional e cada linha permite abrir seu gráfico de evolução

Cenário: Exportação segura de planilha em .xlsx e .csv (RF-07)
  Dado que o usuário aplicou filtros de período, canal e origem em "Desempenho por Produto" e um título inicia com "="
  Quando o usuário aciona "Exportar Planilha" e seleciona ".xlsx" ou ".csv"
  Então o download é gerado no formato escolhido contendo somente as linhas filtradas, neutraliza o caractere inicial de fórmula no CSV, omite dados pessoais de compradores e grava registro de auditoria

Cenário: Falha ou timeout na exportação de planilha acima do limite (RF-07)
  Dado que a consulta para exportação ultrapassa 5.000 linhas ou excede 15 segundos
  Quando o usuário aciona "Exportar Planilha"
  Então o sistema retorna erro recuperável orientando a reduzir o período sem interromper a visualização da tabela

Cenário: Matriz comparativa com Venda Manual no Resumo Financeiro (RF-08, RN-07)
  Dado que o usuário registrou vendas em Mercado Livre, Shopee e de origem MANUAL nos últimos 6 meses
  Quando o usuário abre a página "Resumo Financeiro"
  Então cada canal — incluindo o bloco "Venda Manual" — exibe Faturamento, Líq. do Marketplace, Lucro Bruto e Margem (%) agregados mês a mês

Cenário: Acesso não autenticado ou tentativa de ler dados de outro usuário (RF-01, RF-07)
  Dado que uma requisição é enviada sem sessão válida ou tenta filtrar uma conta pertencente a outro usuário
  Quando o servidor processa a chamada analítica ou de exportação
  Então o sistema retorna erro HTTP 401 para sessão ausente ou exclui/bloqueia qualquer dado fora do userId autenticado
```

## 8. Prioridade MoSCoW

| Item | MoSCoW | Justificativa |
|------|--------|---------------|
| RF-01 | Must | Substitui a tela provisória de `/analitico` e estrutura os quatro sublinks oficiais no menu lateral. |
| RF-02 | Must | Núcleo de decisão diária do vendedor com recorte padrão `Últimos 7 dias`. |
| RF-03 | Must | Tendência temporal diária e ticket médio formam a principal entrega visual de **Visão Geral**. |
| RF-04 | Should | Importante para consulta discreta no trabalho, mas não bloqueia o cálculo principal. |
| RF-05 | Must | Essencial para identificar queda de tração por anúncio nas janelas de 30/60/90/120 dias. |
| RF-06 | Must | Mostra rentabilidade consolidada por produto (próprios e dropshipping) com separação por filtro. |
| RF-07 | Must | Viabiliza análise externa dos dados filtrados com escolha entre `.xlsx` e `.csv` e proteção contra injeção de fórmulas. |
| RF-08 | Must | Entrega comparação mensal direta entre Mercado Livre, Shopee, TikTok Shop e Venda Manual. |
| RNF de desempenho (`< 800 ms` P95) | Should | Consultas diretas com índices atendem tempo real no MVP e podem ser otimizadas incrementalmente se necessário. |
| RNF de segurança e isolamento por `userId` | Must | Inegociável para proteger dados financeiros confidenciais dos lojistas. |
| RNF de responsividade PWA (`>= 360 px`) | Must | Persona principal consulta **Visão Geral** pelo celular durante o expediente. |

## 9. Esclarecimentos

### Sessão 2026-12-22

- **Q:** Pedidos de origem `MANUAL` e itens `DROPSHIPPING` devem entrar nas quatro visões analíticas?
  **R:** Opção **1a** — Incluir todos os pedidos (`MARKETPLACE` e `MANUAL`) e todos os produtos (`OWN` e `DROPSHIPPING`) nas quatro visões, separando somente por filtros (`"Produtos Internos"` e `"Venda Manual"`).
- **Q:** Qual formato o botão `"Exportar Planilha"` em **Desempenho por Produto** deve gerar?
  **R:** Opção **2c** — Oferecer escolha entre `.xlsx` e `.csv`.
- **Q:** Qual deve ser o período padrão inicial ao abrir **Visão Geral** sem filtro selecionado?
  **R:** Opção **3c** — `Últimos 7 dias`.
- **Q:** Como tratar o desempenho das consultas agregadas nesta primeira entrega do módulo Analítico?
  **R:** Opção **4a** — Consultas agregadas diretas sobre `sales_orders` e `sales_order_items` com índices analíticos (tempo real, sem tabela de snapshot materializado).
- **Q:** Como organizar a navegação entre as quatro visões em `/analitico`?
  **R:** Opção **5e** — Alterar sublinks no grupo `Analítico` do menu lateral seguindo o padrão de `Vendas > Curva ABC`, usando os nomes oficiais: **Visão Geral** (substitui `"Dashboard"`), **Resumo Financeiro** (substitui `"Resumo"`), **Desempenho por Anúncio** e **Desempenho por Produto** (substitui `"Produtos Internos"`).

## 10. Lacunas

Nenhuma lacuna aberta — todas as dúvidas (`[DÚVIDA]`) foram resolvidas na sessão de `2026-12-22`.

## 11. Histórico de alterações

| Data | Alteração | Autor |
|------|-----------|-------|
| 2026-12-22 | Versão inicial gerada por `/reversa-requirements` para `008-analytics-dashboard` | reversa |
| 2026-12-22 | Esclarecimentos da sessão `/reversa-clarify` integrados (5 decisões; 3 `[DÚVIDA]` resolvidas) | reversa |