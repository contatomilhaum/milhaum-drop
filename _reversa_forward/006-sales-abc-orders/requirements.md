# Requirements: Módulo Vendas — Meus Pedidos e Curva ABC

> Identificador: `006-sales-abc-orders`
> Data: `2026-12-16`
> Pasta da extração reversa: `_reversa_sdd/`
> Confidência: 🟢 CONFIRMADO, 🟡 INFERIDO, 🔴 LACUNA / DÚVIDA

## 1. Resumo executivo

Este requisito especifica o módulo **Vendas** (listagem detalhada de pedidos multicanal em `Vendas > Meus Pedidos` e classificação de rentabilidade em `Curva ABC`) do **milhaum** para pequenos e médios vendedores online (persona **Arthur — Novo empreendedor digital**). A funcionalidade substitui as páginas provisórias atuais por uma visão financeira transparente de cada venda, decompondo valor bruto, comissão do canal, taxa logística, imposto, custo do produto, custo eventual, lucro líquido e margem percentual, além de classificar produtos vendidos nas faixas `A`, `B`, `C` e `Z` por faturamento bruto acumulado, integrar o acionamento de pedidos ao fabricante de dropshipping e oferecer a ação `"Efetuar venda manual"` para anúncios não conectados em `/gerenciamento/anuncios`.

## 2. Contexto a partir do legado

> Nota: Não há arquivo `.reversa/principles.md` definido no projeto. As decisões abaixo ancoram-se na extração atual em `_reversa_sdd/` (consolidada na re-extração de `2026-12-16`), nos contratos de fronteira já existentes no domínio e nos esclarecimentos confirmados na sessão `2026-12-16`.

| Fonte | Trecho relevante | Confidência |
|-------|------------------|-------------|
| `_reversa_sdd/architecture.md#4-dívidas-técnicas-e-pontos-de-atenção` | Páginas de `Vendas` (`/vendas`) e `Curva ABC` (`/vendas/curva-abc`) ainda operam em estado provisório, enquanto o módulo de dropshipping já define contratos de fronteira para pedidos ao fabricante. | 🟢 |
| `_reversa_sdd/domain.md#5-lacunas-e-pontos-pendentes-lacuna` | Módulos `Vendas` e `Curva ABC` pendentes de implementação; ganchos de sincronização pós-autenticação de lojas ainda operam sem execução externa. | 🟢 |
| `_reversa_sdd/domain.md#3-regras-de-negócio-principais` | Regras confirmadas impõem tier `ACTIVE` (assinatura ativa) para conexões de marketplace (`RN-MKT-01`), perfil completo com `CPF` (Cadastro de Pessoas Físicas) único (`RN-AUTH-05`) e bloqueio de pedido direto na vitrine de dropshipping (`RN-DRP-01`). | 🟢 |
| `_reversa_sdd/state-machines.md#2-cataloglistingstatus-cataloglistingstatus` | Todo anúncio cadastrado nasce no estado `NOT_CONNECTED` (`"Não conectado"`), podendo alternar localmente para `CONNECTED` (`"Conectado"`). | 🟢 |
| `_reversa_sdd/inventory.md#1-resumo-da-superfície` | Rotas `/vendas` e `/vendas/curva-abc` listadas no inventário como páginas provisórias aguardando domínio próprio. | 🟢 |
| `_reversa_sdd/code-analysis.md#24-módulo-dropshipping-srcmodulesdropshipping` | Módulo `dropshipping` mantém contratos tipados de fronteira para validação de assinatura ativa, validação de perfil completo, reserva atômica de estoque e despacho ao fabricante. | 🟢 |
| `_reversa_sdd/catalogo-e-favoritos-dropshipping/design.md#riscos-e-lacunas` | Fronteira de despacho ao fabricante definida sem serviço consumidor em `Vendas > Meus Pedidos` até a inclusão confirmada nesta entrega. | 🟢 |
| `_reversa_sdd/sdd/sales-abc-orders.md#6-requisitos-funcionais` | Especificação planejada do `MVP` (*Minimum Viable Product* — Produto Mínimo Viável) define filtros avançados, demonstrativo financeiro expandido, custo eventual, alíquota de imposto e classificação nas curvas `A`, `B`, `C` e `Z`. | 🟡 |
| `_reversa_sdd/questions.md#pergunta-4` | Alinhamento sobre ativação das travas de perfil completo e assinatura `ACTIVE` no fluxo de pedidos de dropshipping em `Vendas`, resolvido na sessão `2026-12-16`. | 🟢 |

## 3. Personas e cenários de uso

| Persona | Objetivo | Cenário-chave |
|---------|----------|---------------|
| **Arthur — Novo empreendedor digital** (pequeno ou médio vendedor online com outro emprego principal, usando computador à noite e celular durante o dia) | Verificar em poucos segundos pelo celular se cada venda gerou lucro ou prejuízo, registrar vendas manuais de anúncios não conectados para validar toda a jornada ponta a ponta e identificar quais produtos concentram faturamento. | Arthur cria um anúncio em `/gerenciamento/anuncios` (com produto próprio ou de dropshipping) e, mesmo sem conectá-lo a um marketplace, aciona `"Efetuar venda manual"` informando o valor recebido da venda; depois abre `/vendas` em `PWA` (*Progressive Web App* — Aplicação Web Progressiva) para conferir imposto, custos, lucro e margem, lança um custo eventual se precisar, aciona o pedido ao fabricante para itens de dropshipping e analisa a `Curva ABC`. |

## 4. Regras de negócio novas ou alteradas

1. **RN-01:** Cálculo transparente de lucro e margem por item e por pedido: o lucro do item e do pedido resulta da equação `Líquido do Marketplace - Imposto - Custo do Produto - Custo Extra/Eventual`, com precisão exata de `2` casas decimais; quando `Total` bruto for igual a `0,00`, a margem é definida como `0,00%` sem erro de divisão por zero, aplicando selo visual verde (`>= 20%`), amarelo (`> 0%` e `< 20%`) ou vermelho (`<= 0%`). 🟡
   - Origem no legado: `_reversa_sdd/sdd/sales-abc-orders.md#61-requisitos-principais` e `#11-edge-cases-e-tratamento-de-erros`
   - Tipo: nova
2. **RN-02:** Congelamento histórico (*snapshot*) de custos na venda: ao registrar ou sincronizar um pedido, o sistema grava o custo unitário e o custo extra vigentes do produto associado no momento da venda, impedindo que reajustes posteriores no catálogo distorçam o lucro de vendas passadas. 🟡
   - Origem no legado: `_reversa_sdd/sdd/sales-abc-orders.md#15-decisões-tomadas-decision-log`
   - Tipo: nova
3. **RN-03:** Idempotência de sincronização por loja e pedido externo: para pedidos vindos de lojas conectadas, a combinação entre conta de marketplace conectada e identificador externo do pedido deve ser única por usuário, impedindo duplicação em retentativas; pedidos de venda manual recebem identificador único próprio por registro para permitir múltiplas vendas manuais do mesmo anúncio. 🟡
   - Origem no legado: `_reversa_sdd/sdd/sales-abc-orders.md#15-decisões-tomadas-decision-log`
   - Tipo: nova
4. **RN-04:** Exclusividade e inclusão do despacho de dropshipping em `Vendas > Meus Pedidos`: mantém-se a proibição de criar pedidos ao fabricante diretamente no catálogo de dropshipping (`RN-DRP-01`), centralizando o registro ao fabricante nesta entrega `006-sales-abc-orders` dentro de `/vendas` (tanto para pedidos sincronizados quanto para pedidos originados por venda manual de anúncios com itens de dropshipping), sob exigência de assinatura `ACTIVE`, perfil completo com `CPF` válido, reserva atômica de estoque da variação e resumo copiável do destinatário. 🟢
   - Origem no legado: `_reversa_sdd/domain.md#3-regras-de-negócio-principais` (`RN-DRP-01`, `RN-AUTH-05`, `RN-MKT-01`) e `_reversa_sdd/catalogo-e-favoritos-dropshipping/design.md#riscos-e-lacunas` (confirmado na sessão `2026-12-16`)
   - Tipo: alterada
5. **RN-05:** Exclusão de pedidos cancelados ou devolvidos na `Curva ABC`: pedidos com status cancelado ou devolvido permanecem consultáveis na listagem de `Vendas` via filtro de status, porém não entram nos totalizadores padrão nem no ranqueamento da `Curva ABC`. 🟡
   - Origem no legado: `_reversa_sdd/sdd/sales-abc-orders.md#11-edge-cases-e-tratamento-de-erros` (`EC-02`)
   - Tipo: nova
6. **RN-06:** Limite de escopo financeiro e fiscal no `MVP`: despesas com publicidade paga (`Ads` / Margem Pós-Ads), conciliação bancária e emissão de `NF-e` (Nota Fiscal Eletrônica) permanecem fora dos cálculos e da interface deste módulo. 🟡
   - Origem no legado: `_reversa_sdd/prd.md#5-não-objetivos-out` e `_reversa_sdd/sdd/sales-abc-orders.md#4-non-goals-fora-do-escopo`
   - Tipo: nova
7. **RN-07:** Hierarquia de alíquota de imposto e critério da `Curva ABC`: o cálculo do campo `Imposto` aplica a alíquota configurada na conta de marketplace conectada (`0,00%` a `100,00%`) e utiliza a alíquota padrão global do usuário como reserva (*fallback*) quando a conta não possuir alíquota própria (inclusive em pedidos de venda manual, que não possuem conta conectada); na `Curva ABC`, as faixas `A` (até `80%`), `B` (acima de `80%` até `95%`) e `C` (acima de `95%` até `100%`) são calculadas sobre o **faturamento bruto acumulado** no período, enquanto `Curva Z` agrupa produtos sem vendas no recorte. 🟢
   - Origem no legado: `_reversa_sdd/sdd/sales-abc-orders.md#14-open-questions` (`OQ-01` e `OQ-02`, esclarecidos na sessão `2026-12-16`)
   - Tipo: nova
8. **RN-08:** Venda manual exclusiva para anúncios não conectados (sem simulação automática): o sistema não gera vendas simuladas automaticamente; apenas anúncios com status `NOT_CONNECTED` (`"Não conectado"`) na tela `/gerenciamento/anuncios` exibem a ação `"Efetuar venda manual"`, solicitando exclusivamente o valor da venda recebido (`>= 0,00`, quantidade padrão `1` por item da composição do anúncio) e registrando o pedido real em `Vendas` com comissão `R$ 0,00`, taxa logística `R$ 0,00`, `Líquido` igual ao valor informado, `Imposto` pela alíquota global do usuário e *snapshot* de custo dos itens do anúncio. Anúncios com status `CONNECTED` (`"Conectado"`) não exibem nem aceitam registro de venda manual. 🟢
   - Origem no legado: `_reversa_sdd/state-machines.md#2-cataloglistingstatus-cataloglistingstatus` (requisito solicitado pelo usuário na sessão `2026-12-16`)
   - Tipo: nova

## 5. Requisitos Funcionais

| ID | Requisito | Prioridade | Critério de aceite | Confidência |
|----|-----------|------------|--------------------|-------------|
| RF-01 | O sistema deve persistir pedidos em base local com uma porta de sincronização extensível pronta para Mercado Livre, Shopee e TikTok Shop (suportando ingestão idempotente por loja conectada e identificador externo via sincronização/webhook) e suportar o registro explícito de pedidos reais via `"Efetuar venda manual"` (`RF-10`), sem geração automática de vendas simuladas. | Must | Dado um pedido recebido pela porta de sincronização de uma loja conectada duas vezes com o mesmo identificador externo, apenas um pedido é persistido; dado um usuário novo sem vendas manuais ou sincronizadas, nenhuma venda simulada artificial é criada automaticamente. | 🟢 |
| RF-02 | O sistema deve listar os pedidos em `Vendas` (`/vendas`) com paginação de `20` pedidos por página e filtros por período (`Últimos 7 dias`, `Últimos 15 dias`, `Últimos 30 dias`, `Esse mês` e intervalo personalizado), origem/canal (`Mercado Livre`, `Shopee`, `TikTok Shop` e `Venda Manual`), conta/loja conectada, busca por identificador do pedido ou `SKU` (*Stock Keeping Unit* — Unidade de Manutenção de Estoque) ou título, status, modalidade logística e faixa de margem (positiva ou negativa). | Must | Dado um conjunto de pedidos de marketplaces conectados e de vendas manuais em datas distintas, quando o usuário filtra por intervalo de datas, canal/origem e margem negativa, apenas os pedidos correspondentes são listados com paginação e totalizador consistentes. | 🟡 |
| RF-03 | O sistema deve exibir em cada cartão de pedido o cabeçalho (status, data e hora, modalidade logística, ícone e nome da origem — loja conectada ou `"Venda Manual"`), a tabela de itens (`QTD`, `TOTAL`, `PREÇO UNIT.`, `LÍQUIDO DO MARKETPLACE`, `IMPOSTO`, `CUSTO DO PRODUTO`, `CUSTO EXTRA`, `LUCRO` e `MARGEM (%)`), o selo colorido de margem e o indicador `"Custo não associado"` com atalho `"Associar produto"` quando o item não tiver produto vinculado ou tiver custo `0,00` sem vínculo. | Must | Dado um pedido com produto de venda `R$ 60,00`, líquido `R$ 36,95`, imposto `R$ 6,00`, custo `R$ 20,00` e custo extra `R$ 0,00`, o cartão exibe lucro `R$ 10,95` e margem `18,25%` com selo amarelo; se não houver vínculo com produto cadastrado, exibe o alerta `"Custo não associado"`. | 🟡 |
| RF-04 | O sistema deve permitir expandir qualquer cartão de pedido para exibir `Data de criação`, `Data de aprovação`, identificador interno do pedido, identificador externo do anúncio/pedido no canal e o demonstrativo financeiro completo (`+ Total dos Itens`, `- Comissão`, `- Taxa logística`, `- Imposto`, `- Custo dos produtos`, `- Custo extra/eventual` e `= Lucro do pedido`). | Must | Dado um cartão recolhido na tela `/vendas`, quando o usuário aciona a expansão do cartão, o painel detalhado abre abaixo dos itens exibindo todas as datas, identificadores e parcelas aritméticas até o lucro final. | 🟡 |
| RF-05 | O sistema deve permitir adicionar e remover custos eventuais (`valor >= 0,00` e descrição opcional de até `120` caracteres) dentro da visão expandida do pedido, recalculando imediatamente o lucro e a margem do pedido. | Must | Dado um pedido expandido com lucro inicial de `R$ 10,95`, quando o usuário adiciona custo eventual de `R$ 2,95` e confirma, o lucro do pedido passa para `R$ 8,00` e a margem é recalculada imediatamente na interface e persistida. | 🟡 |
| RF-06 | O sistema deve permitir configurar a alíquota padrão de imposto percentual (`0,00%` a `100,00%`) por conta de marketplace conectada, com uma alíquota padrão global por usuário usada como reserva (*fallback*) quando a conta não tiver configuração específica ou quando o pedido for de `"Venda Manual"`, calculando automaticamente o campo `Imposto` sobre o valor total do pedido. | Should | Dado uma conta com alíquota própria de `12,00%` e padrão global do usuário de `8,00%`, ao calcular pedidos de `R$ 100,00` da conta e de uma venda manual, os valores de `Imposto` resultam respectivamente em `R$ 12,00` e `R$ 8,00`; valores fora de `0` a `100` são rejeitados. | 🟢 |
| RF-07 | O sistema deve disponibilizar a tela `Curva ABC` (`/vendas/curva-abc`) aplicando os mesmos filtros de período, canal/origem e conta, exibindo `4` cartões consolidados (`Curva A` até `80%`, `Curva B` até `95%`, `Curva C` até `100%` sobre o faturamento bruto acumulado e `Curva Z` para produtos sem vendas no período) com `Unidades Vendidas`, `Produtos diferentes`, `Faturamento`, `Lucro Bruto` (valor e percentual) e tabela ranqueada ordenável por colunas com destaque em vermelho para margem negativa. | Must | Dado um período com pedidos válidos (sincronizados e/ou manuais), pedidos cancelados e produtos cadastrados sem venda, quando o usuário acessa `/vendas/curva-abc`, os pedidos cancelados são excluídos da soma, a classificação `A/B/C` segue o faturamento bruto acumulado, os itens sem venda vão para `Curva Z` e os `4` cartões exibem totais consistentes junto com `Lucro Bruto` e `Margem (%)`. | 🟢 |
| RF-08 | O sistema deve oferecer botão de privacidade visual (ícone de olho para ocultar ou revelar valores monetários na tela) e layout responsivo em `PWA` a partir de `360 px` (pixels) de largura sem rolagem horizontal. | Should | Dado o usuário na tela `/vendas` ou `/vendas/curva-abc` em dispositivo de `360 px` ou computador, quando ativa o modo de privacidade visual, todos os valores monetários são ocultados por máscara fixa; no celular, o cartão reorganiza os valores verticalmente mantendo título, `Líquido`, `Lucro` e `Margem (%)` legíveis. | 🟡 |
| RF-09 | O sistema deve implementar em `/vendas` o fluxo de acionamento de pedido ao fabricante de dropshipping consumindo os contratos de fronteira preparados no módulo de catálogo (tanto para vendas sincronizadas quanto para vendas manuais de anúncios com itens de dropshipping), exigindo assinatura `ACTIVE`, perfil completo com `CPF` válido, endereço de entrega e reserva atômica de estoque da variação, além de gerar resumo copiável do destinatário. | Must | Dado um usuário `ACTIVE` com perfil completo e estoque disponível na variação, quando aciona o registro ao fabricante a partir do item de pedido em `/vendas`, o estoque é reservado atomicamente e o pedido ao fabricante é criado com resumo copiável do destinatário; se estiver em `DEMO`, sem `CPF` ou sem estoque, a operação é bloqueada com mensagem orientativa. | 🟢 |
| RF-10 | O sistema deve exibir o botão `"Efetuar venda manual"` exclusivamente nos anúncios com status `"Não conectado"` (`NOT_CONNECTED`) na tela `/gerenciamento/anuncios`, abrindo um formulário que solicita somente o valor da venda recebido em reais (`>= 0,00`), criando um pedido real em `Vendas` com origem `"Venda Manual"`, quantidade padrão `1` por item do anúncio (com rateio proporcional quando for kit), comissão `R$ 0,00`, taxa logística `R$ 0,00`, `Líquido` igual ao valor informado, `Imposto` pela alíquota global do usuário e *snapshot* de custo dos itens vinculados (`OWN` e/ou `DROPSHIPPING`). | Must | Dado um anúncio `"Não conectado"` composto por item de dropshipping com custo `R$ 40,00` e custo extra `R$ 5,00` sob alíquota global de `10,00%`, quando Arthur aciona `"Efetuar venda manual"` informando `R$ 100,00`, o pedido real aparece em `/vendas` com total `R$ 100,00`, imposto `R$ 10,00`, lucro `R$ 45,00`, margem `45,00%`, contabiliza na `Curva ABC` e habilita a criação de pedido ao fabricante em `/vendas`; anúncios `"Conectado"` não exibem nem aceitam venda manual. | 🟢 |

## 6. Requisitos Não Funcionais

| Tipo | Requisito | Evidência ou justificativa | Confidência |
|------|-----------|----------------------------|-------------|
| Desempenho | A listagem paginada de `Vendas` e a agregação da `Curva ABC` devem responder no `P95` (Percentil 95) em menos de `500 ms` (milissegundos) para até `5.000` pedidos por usuário. | `_reversa_sdd/sdd/sales-abc-orders.md#7-requisitos-não-funcionais` (`RNF-01`). | 🟡 |
| Precisão Financeira | Todos os valores monetários devem operar com aritmética decimal exata de `2` casas decimais (evitando erros binários de ponto flutuante em centavos) e percentuais com `2` casas decimais. | `_reversa_sdd/sdd/sales-abc-orders.md#7-requisitos-não-funcionais` (`RNF-03`). | 🟡 |
| Segurança e Privacidade | Todas as rotas de páginas e interfaces de dados exigem sessão autenticada; cada usuário visualiza e edita apenas seus próprios pedidos, vendas manuais, custos eventuais, configurações de imposto e pedidos ao fabricante, sem expor dados pessoais do comprador final na listagem financeira padrão e registrando auditoria para criação de venda manual, inclusões/remoções de custo eventual, alterações de alíquota e despachos ao fabricante. | `_reversa_sdd/sdd/sales-abc-orders.md#12-segurança-e-privacidade` e `_reversa_sdd/domain.md#4-modelo-de-acesso-matriz-simplificada`. | 🟢 |
| Disponibilidade e Resiliência | Dados de pedidos já sincronizados e de vendas manuais permanecem disponíveis mesmo quando a `API` (*Application Programming Interface* — Interface de Programação de Aplicações) de um marketplace falhar ou exceder o tempo limite de `10 s` a `15 s` (segundos), exibindo apenas um aviso discreto de falha de sincronização recente. | `_reversa_sdd/sdd/sales-abc-orders.md#7-requisitos-não-funcionais` (`RNF-02`) e `_reversa_sdd/architecture.md#3-integrações-externas-e-resiliência`. | 🟢 |
| Concorrência e Idempotência | Sincronizações concorrentes do mesmo pedido externo e reservas de estoque em variações de dropshipping devem executar de forma atômica e idempotente, evitando registros duplicados ou saldo negativo. | `_reversa_sdd/sdd/sales-abc-orders.md#11-edge-cases-e-tratamento-de-erros` (`EC-03`) e `_reversa_sdd/code-analysis.md#24-módulo-dropshipping-srcmodulesdropshipping`. | 🟢 |

## 7. Critérios de Aceitação

```gherkin
Cenário: Sincronização idempotente de pedidos multicanal sem vendas simuladas automáticas (RF-01)
  Dado que Arthur possui uma conta Shopee conectada e nenhuma venda manual registrada
  Quando ele acessa Vendas inicialmente
  Então nenhuma venda simulada automática é exibida
  E quando a porta de sincronização processa um pedido externo da conta Shopee duas vezes com o mesmo identificador externo
  Então apenas um pedido é armazenado com valor bruto, comissão, taxa logística, líquido do marketplace e itens corretos

Cenário: Registro de venda manual exclusivamente para anúncio não conectado (RF-10)
  Dado que Arthur visualiza /gerenciamento/anuncios com um anúncio "Não conectado" contendo um produto de dropshipping de custo R$ 40,00 e custo extra R$ 5,00, sob alíquota global de 10,00%
  Quando ele clica em "Efetuar venda manual" no anúncio e informa apenas o valor recebido de R$ 100,00
  Então o sistema cria um pedido real em Vendas com origem "Venda Manual", comissão R$ 0,00, taxa logística R$ 0,00, imposto R$ 10,00, lucro R$ 45,00 e margem 45,00%
  E o pedido passa a compor a listagem de /vendas, os totais da Curva ABC e habilita a criação de pedido ao fabricante de dropshipping em /vendas
  Mas quando o anúncio está com status "Conectado" ou Arthur informa valor negativo como -10,00
  Então a ação "Efetuar venda manual" não fica disponível para o anúncio conectado e valores inválidos são rejeitados com erro de validação

Cenário: Listagem e filtragem avançada em Vendas com estado vazio (RF-02)
  Dado que Arthur está autenticado acessando a tela de Vendas com pedidos em múltiplos canais e vendas manuais
  Quando ele aplica filtro de período para "Últimos 7 dias", seleciona uma origem específica e filtra por "Margem negativa"
  Então a lista exibe somente pedidos dessa origem nesse intervalo com margem menor ou igual a zero
  Mas quando nenhum pedido atende aos filtros selecionados
  Então o sistema exibe a mensagem "Nenhuma venda encontrada para o período e filtros selecionados." e o botão "Limpar filtros"

Cenário: Exibição financeira no cartão, alerta de custo ausente e divisão por zero (RF-03)
  Dado um pedido com venda de R$ 60,00, líquido de R$ 36,95, imposto de R$ 6,00, custo de R$ 20,00 e custo extra de R$ 0,00
  Quando o cartão é exibido na listagem de Vendas
  Então o sistema mostra lucro de R$ 10,95 e margem de 18,25% com selo amarelo
  E quando um item não possui produto próprio ou de dropshipping associado
  Então o cartão exibe o alerta "Custo não associado" com atalho "Associar produto"
  E quando um pedido de bonificação ou venda manual possui total bruto de R$ 0,00
  Então a margem é exibida como 0,00% sem erro aritmético

Cenário: Expansão do cartão de pedido com demonstrativo completo (RF-04)
  Dado que Arthur visualiza um cartão de pedido na listagem de Vendas
  Quando ele clica no controle de expansão do cartão
  Então o painel expandido apresenta Data de criação, Data de aprovação, ID interno, identificador externo no canal e o demonstrativo completo até o Lucro do pedido

Cenário: Inclusão de custo eventual e validação de valor negativo (RF-05)
  Dado um pedido expandido com lucro atual de R$ 10,95
  Quando Arthur informa um custo eventual de R$ 2,95 com descrição "Embalagem reforçada" e salva
  Então o lucro do pedido é recalculado para R$ 8,00 e a margem é atualizada imediatamente com registro de auditoria
  Mas quando Arthur informa um custo eventual negativo como -5,00
  Então o sistema rejeita a operação com erro de validação sem alterar o lucro do pedido

Cenário: Alíquota de imposto por conta com fallback global e rejeição de faixa inválida (RF-06)
  Dado que Arthur definiu alíquota global de 8,00%, configurou 12,00% para a conta A e deixou a conta B sem alíquota específica
  Quando pedidos de R$ 100,00 são calculados para a conta A, para a conta B e para uma Venda Manual
  Então o Imposto calculado é de R$ 12,00 na conta A, R$ 8,00 na conta B e R$ 8,00 na Venda Manual
  Mas quando ele informa alíquota menor que 0% ou maior que 100%
  Então o sistema rejeita a alteração mantendo a alíquota anterior intacta

Cenário: Classificação na Curva ABC por faturamento bruto e exclusão de pedidos cancelados (RF-07)
  Dado que Arthur possui pedidos concluídos, um pedido cancelado e um produto sem vendas no período filtrado
  Quando ele abre a tela Curva ABC
  Então o pedido cancelado não compõe o faturamento nem o ranking da Curva ABC, as faixas A/B/C seguem o faturamento bruto acumulado (80%/15%/5%), o produto sem venda aparece na Curva Z e os 4 cartões consolidam Unidades Vendidas, Produtos diferentes, Faturamento e Lucro Bruto com ordenação por coluna na tabela

Cenário: Modo de privacidade visual e layout responsivo em PWA móvel (RF-08)
  Dado que Arthur acessa Vendas ou Curva ABC em uma tela de 360 px de largura
  Quando ele ativa o botão de privacidade visual com ícone de olho
  Então todos os montantes financeiros são mascarados na tela e os cartões mantêm exibição vertical sem rolagem horizontal

Cenário: Despacho de pedido ao fabricante de dropshipping e bloqueio por regras de acesso (RF-09)
  Dado que Arthur possui assinatura ACTIVE, perfil completo com CPF válido e um pedido (sincronizado ou de venda manual) com item do catálogo de dropshipping com estoque disponível
  Quando ele confirma o envio/registro para o fabricante em Vendas
  Então o estoque da variação é reservado atomicamente e o pedido ao fabricante é registrado com resumo copiável do destinatário
  Mas quando o usuário está em tier DEMO, sem CPF preenchido no perfil ou a variação está sem estoque
  Então o sistema bloqueia o registro informando claramente o requisito pendente
```

## 8. Prioridade MoSCoW

| Item | MoSCoW | Justificativa |
|------|--------|---------------|
| RF-01 (Base local com porta de sincronização extensível sem vendas simuladas) | Must | Estrutura a persistência de pedidos preparada para adaptadores reais sem dados artificiais. |
| RF-10 (Botão `"Efetuar venda manual"` para anúncios não conectados em `/gerenciamento/anuncios`) | Must | Permite validar toda a jornada ponta a ponta (anúncio, venda, Curva ABC e pedido de dropshipping) mesmo sem conectar marketplaces. |
| RF-02 (Listagem de `Vendas` com paginação e filtros avançados) | Must | Fluxo central para localizar vendas por período, origem/loja, conta, `SKU` e margem negativa. |
| RF-03 (Decomposição financeira no cartão e alerta de custo não associado) | Must | Resolve a dor principal do seller de identificar lucro e prejuízo por item e pedido. |
| RF-04 (Visão expandida do pedido com demonstrativo detalhado) | Must | Permite auditar comissões, taxas logísticas, impostos e custos por venda. |
| RF-05 (Inclusão e remoção de custo eventual com recálculo imediato) | Must | Garante que custos operacionais extras reflitam no lucro real do pedido. |
| RF-07 (Tela `Curva ABC` por faturamento bruto acumulado com `4` cartões e tabela ranqueada) | Must | Entrega o segundo sub-módulo obrigatório do componente `sales-abc-orders`. |
| RF-09 (Registro de pedido ao fabricante de dropshipping em `/vendas`) | Must | Conecta as fronteiras já preparadas em `dropshipping` com travas `ACTIVE`/`CPF` e reserva atômica. |
| RNF Desempenho, Precisão Financeira, Segurança e Concorrência | Must | Protege exatidão contábil em centavos, isolamento multi-usuário e estabilidade. |
| RF-06 (Configuração de alíquota de imposto por conta com fallback global) | Should | Automatiza o cálculo do imposto respeitando particularidades por loja conectada e vendas manuais. |
| RF-08 (Privacidade visual e responsividade `PWA` a partir de `360 px`) | Should | Viabiliza consulta discreta pelo celular durante o dia de trabalho. |

## 9. Esclarecimentos

### Sessão 2026-12-16

- **Q:** Como deve funcionar a origem e sincronização dos pedidos em `Vendas` (`RF-01`, considerando `DEMO` vs. `ACTIVE` e `NoopMarketplaceSyncHook`)?
  **R:** Base local + porta de sincronização extensível pronta para Mercado Livre, Shopee e TikTok Shop, substituindo qualquer geração de vendas simuladas pelo fluxo explícito de `"Efetuar venda manual"` para anúncios não conectados (`RF-10` / `RN-08`).
- **Q:** O fluxo de pedido ao fabricante de dropshipping (`RF-09` / `RN-04`) deve entrar nesta entrega `006-sales-abc-orders`?
  **R:** Sim, incluir nesta entrega `006` em `/vendas` — consumir os contratos `SupplierOrder*` de dropshipping com trava `ACTIVE` + `CompletarPerfil` (`CPF`), reserva atômica de estoque e resumo copiável do destinatário.
- **Q:** Qual deve ser a granularidade da alíquota padrão de imposto (`RF-06`)?
  **R:** Por conta de marketplace conectada, com padrão global do usuário como reserva (*fallback*) — permite alíquota própria por loja (`0%` a `100%`) e usa a padrão do usuário quando não definida na conta (inclusive em vendas manuais).
- **Q:** Sobre qual métrica devem ser calculados os limiares da `Curva ABC` (`RF-07`)?
  **R:** Sobre o faturamento bruto acumulado (`A` até `80%`, `B` até `95%`, `C` até `100%`, `Z = 0` vendas) — padrão clássico de Pareto, exibindo `Lucro Bruto` e `Margem (%)` nos cartões e na tabela ordenável.
- **Q:** Como o sistema deve tratar o valor informado em `"Efetuar venda manual"` (`RF-10`) e onde a opção deve ficar disponível?
  **R:** O botão `"Efetuar venda manual"` aparece apenas na tela `/gerenciamento/anuncios` para anúncios com status `"Não conectado"` (`NOT_CONNECTED`), solicitando apenas o valor da venda recebido em reais (com comissão e taxa logística `R$ 0,00`, quantidade padrão `1`), a partir do qual o sistema desconta `Imposto` (alíquota global do usuário) + `Custo do Produto` + `Custo Extra` do anúncio para calcular `Lucro`, `Margem (%)`, alimentar a `Curva ABC` e habilitar a criação de pedido ao fabricante em `/vendas`.

## 10. Lacunas

Nenhuma lacuna em aberto (todas as dúvidas da versão inicial e da revisão adicional foram esclarecidas na sessão `2026-12-16`).

## 11. Histórico de alterações

| Data | Alteração | Autor |
|------|-----------|-------|
| 2026-12-16 | Versão inicial gerada por `/reversa-requirements` | reversa |
| 2026-12-16 | Esclarecimento de 4 pontos via `/reversa-clarify` e encerramento das lacunas | reversa |
| 2026-12-16 | Inclusão de `RF-10` e `RN-08` (`"Efetuar venda manual"` apenas para anúncios não conectados em `/gerenciamento/anuncios`, substituindo vendas simuladas automáticas) | reversa |