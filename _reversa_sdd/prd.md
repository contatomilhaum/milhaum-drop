# PRD: milhaum

> Selo 🟡 PLANEJADO. Documento gerado a partir de ideation + personas.

**Versão:** 1.0
**Data:** 2026-12-14T11:32:00-03:00
**Autor:** reversa-drafter
**Status:** rascunho

---

## 1. Problema

🟡 Vendedores online de pequeno e médio porte utilizam diferentes plataformas de marketplace (Mercado Livre, Shopee e TikTok Shop), onde cada canal opera com painel e formato de dados isolados. Isso gera dois gargalos operacionais críticos: no início da operação, pela necessidade de cadastrar e replicar anúncios manualmente em cada canal; e no fechamento das vendas, pela falta de clareza visual sobre faturamento, comissões, taxas, impostos, custos de produto e lucro real líquido. Além disso, as alternativas atuais (como Gestor Seller, Bling e Olist) são complexas e caras para pequenos empreendedores e não oferecem um catálogo de dropshipping integrado de fabricantes.

### Quem sente
🟡 **Arthur — Novo empreendedor digital** (pequeno/médio vendedor que tem outro emprego principal e busca renda extra no e-commerce): sente o problema à noite e nos finais de semana ao tentar cadastrar produtos e publicar anúncios rapidamente, e durante os intervalos do trabalho diário ao precisar verificar pelo celular se suas lojas estão dando lucro ou prejuízo.

---

## 2. Personas-alvo

🟡 Referência completa em [`personas.md`](./personas.md). Resumo:

- **Arthur - Novo empreendedor digital**: 🟡 Profissional com outro emprego principal que busca renda extra vendendo online (produtos próprios ou via dropshipping), possui nível técnico iniciante a intermediário e precisa de um hub simples para publicar anúncios multicanal à noite/fins de semana e acompanhar o fechamento financeiro sem prejuízo pelo celular durante o dia.

---

## 3. Métricas de sucesso

🟡 A métrica primária de validação do MVP nos primeiros 3 meses mede a adoção paga pelo público-alvo de pequenos e médios empreendedores:

| Métrica | Unidade | Alvo | Prazo |
|---|---|---|---|
| 🟡 Usuários pagantes ativos | 🟡 Assinantes pagos | 🟡 20 usuários pagantes | 🟡 3 meses após lançamento |

---

## 4. Escopo (in)

🟡 O MVP do **milhaum** será entregue como **aplicação Web Responsiva + PWA** com 4 módulos principais e conexão de lojas multicanal:

- 🟡 **Conexão de Contas de Marketplaces (Nível Conta/Loja):** autenticação única por conta/loja do usuário (OAuth/API, com suporte a múltiplas contas por canal) para **Mercado Livre**, **Shopee** e **TikTok Shop**, servindo de base para sincronização de pedidos e publicação/associação de anúncios sem reautenticar por anúncio.
- 🟡 **Módulo Vendas (com Curva ABC):**
  - 🟡 Listagem de pedidos multicanal com filtros avançados (período, marketplace, conta e busca), exibindo modalidade logística, marketplace/conta, item (imagem, título, SKU), quantidade, preço unitário, total, líquido do marketplace, imposto, custo do produto, custo extra, lucro e margem (%).
  - 🟡 Visão expandida do pedido com data de criação, data de aprovação, ID do pedido, identificador externo no canal e demonstrativo financeiro detalhado (`Total dos Itens`, `Comissão`, `Taxa logística`, `Imposto`, `Custo dos produtos`, `+ Adicionar custo eventual` e `Lucro do pedido`).
  - 🟡 **Curva ABC:** 4 cartões consolidados (Curva A, B, C e Z) com unidades vendidas, produtos distintos, faturamento e lucro bruto (%), além de tabela ranqueada por produto com badge de classificação.
- 🟡 **Módulo Analítico (com Dashboard):**
  - 🟡 **Dashboard:** filtros por período, marketplace e conta; 4 KPIs principais (`Faturamento`, `Líquido do Marketplace`, `Lucro Bruto`, `Margem %`) e gráfico temporal "Resumo de Receitas" com tooltip detalhando faturamento, líquido, lucro, ticket médio, número de vendas e unidades vendidas.
  - 🟡 **Desempenho por Anúncio:** tabela com busca, paginação e filtros mostrando volume de vendas em janelas de 30, 60, 90 e 120 dias por anúncio/conta.
  - 🟡 **Produtos Internos (Analítico):** visão consolidada por produto com custo unitário médio, preço médio, unidades vendidas, faturamento total, representatividade (%), lucro, margem (%) e exportação em planilha.
  - 🟡 **Resumo Comparativo:** tabela comparativa mês a mês por marketplace (faturamento, líquido do marketplace, lucro bruto e margem).
- 🟡 **Módulo Gerenciamento (Anúncios e Produtos Próprios):**
  - 🟡 Cadastro manual de produtos próprios (SKU interno, imagem, título, preço de custo e custo extra) e importação via planilha.
  - 🟡 Cadastro único e publicação integrada de anúncios para múltiplos marketplaces em um clique usando as contas conectadas.
  - 🟡 Fluxo de associação/desassociação entre produtos internos e anúncios já existentes por marketplace (ex.: vínculo via SKU e ID externo do anúncio).
- 🟡 **Módulo Dropshipping (Catálogo de Fabricantes e Fluxo de Pedido):**
  - 🟡 Catálogo virtual de produtos de fabricantes parceiros com variações (cor/tamanho/etc.), SKU por variante e disponibilidade/quantidade de estoque em tempo real.
  - 🟡 Lista "Meus Anúncios" do lojista com busca por nome, paginação (10 itens/página), estado vazio contextual e remoção com confirmação.
  - 🟡 Tabela expansível de variações por card de produto e proteção de UX contra duplo clique durante requisições.
  - 🟡 Trava de validação cadastral (verificação de CPF preenchido no perfil do vendedor antes da criação do pedido, com fluxo para completar perfil quando ausente).
  - 🟡 Criação de pedido direto para o fabricante com produto pré-selecionado (e suporte a resumo de variação, SKU e quantidade para envio/acompanhamento).
- 🟡 **Experiência Web Responsiva + PWA:** layout adaptado para operação completa em desktop (cadastros e planilhas) e uso ágil mobile/instalável em PWA (consulta de vendas, dashboard e alertas de margem pelo celular).

---

## 5. Não-objetivos (out)

🟡 Itens explicitamente fora do escopo deste MVP:

- 🟡 **Módulo Financeiro completo:** contas a pagar, contas a receber, conciliação bancária e fluxo de caixa gerencial ficam fora do MVP (apenas os indicadores financeiros de venda/margem nos módulos Vendas e Analítico estão inclusos).
- 🟡 **Módulo de Ads (Tráfego Pago):** gestão, integração e cálculo de custo de campanhas de anúncios pagos (e métricas pós-Ads/MPA) ficam fora do MVP.
- 🟡 **Emissor de Nota Fiscal:** emissão de NF-e, NFC-e, NFS-e ou obrigações fiscais ficam fora do MVP.
- 🟡 **Outros marketplaces fora da tríade inicial:** integrações com Amazon ou outros canais além de Mercado Livre, Shopee e TikTok Shop ficam fora do MVP.
- 🟡 **Apps nativos em lojas (App Store / Google Play):** não haverá publicação de aplicativos nativos separados nesta fase; a entrega mobile será via Web Responsivo + PWA.

---

## 6. Restrições

🟡 Conjunto de restrições conhecidas e lacunas a definir na arquitetura/planejamento:

| Tipo | Descrição |
|---|---|
| 🟡 Técnica | 🟡 Entrega obrigatória em formato **Web Responsivo + PWA**; conexões de API com marketplaces devem ocorrer no nível de conta/loja do usuário (não por anúncio). Stack específica (linguagem, framework, banco e hospedagem): 🟡 [INDEFINIDO, validar com usuário]. |
| 🟡 Prazo | 🟡 Meta de atingir 20 usuários pagantes em 3 meses exige MVP enxuto e entrega ágil. Cronograma interno de lançamento: 🟡 [INDEFINIDO, validar com usuário]. |
| 🟡 Compliance | 🟡 Coleta e armazenamento de CPF (exigido na trava de pedido de dropshipping) e tokens OAuth de lojas exigem proteção de dados (LGPD). Requisitos legais/fiscais específicos dos fabricantes e termos das APIs: 🟡 [INDEFINIDO, validar com usuário]. |
| 🟡 Orçamento | 🟡 Produto voltado para pequeno/médio empreendedor demanda custo operacional enxuto. Limite de orçamento de infraestrutura/APIs: 🟡 [INDEFINIDO, validar com usuário]. |

---

## 7. Dependências externas

🟡 Serviços e integrações externas necessárias para o funcionamento completo do MVP:

- 🟡 **API Oficial / OAuth do Mercado Livre:** autenticação de conta, sincronização de pedidos, tarifas/comissões e publicação/associação de anúncios.
- 🟡 **API Oficial / OAuth da Shopee:** autenticação de conta, sincronização de pedidos, taxas e publicação/associação de anúncios.
- 🟡 **API Oficial / OAuth do TikTok Shop:** autenticação de conta, sincronização de pedidos, taxas e publicação/associação de anúncios.
- 🟡 **Catálogo e Fluxo de Pedidos dos Fabricantes (Dropshipping):** fonte de dados de produtos, variações e estoque por SKU dos fabricantes parceiros e canal de envio/recebimento de pedidos (no `handoff.md` o modelo de referência operava em Wix Ecom V3/Velo; forma definitiva de integração no novo sistema: 🟡 [INDEFINIDO, validar com usuário]).

---

## 8. Riscos

🟡 Riscos derivados das premissas perigosas, jornada da persona e dependências externas:

| Risco | Impacto | Probabilidade | Mitigação proposta |
|---|---|---|---|
| 🟡 Pequeno/médio empreendedor não estar disposto a pagar pela ferramenta (premissa crítica do `ideation.md`) | 🟡 Alto | 🟡 Média | 🟡 Validar precificação acessível e plano de entrada com foco rápido em mostrar "lucro vs. prejuízo" desde os primeiros pedidos; testar pré-venda/piloto antes de expandir escopo. |
| 🟡 Dropshipping integrado não ser percebido como diferencial suficiente pelos vendedores | 🟡 Alto | 🟡 Média | 🟡 Medir conversão entre lojistas que ativam catálogo de dropshipping vs. produtos próprios e destacar a vantagem de começar sem capital em estoque. |
| 🟡 Burocracia, homologação ou limites nas APIs de Mercado Livre, Shopee e TikTok Shop atrasarem o lançamento | 🟡 Alto | 🟡 Alta | 🟡 Iniciar credenciamento de apps desenvolvedor nos 3 canais em paralelo desde já e suportar importação/associação gradual por canal caso alguma homologação atrase. |
| 🟡 Complexidade de uso para usuário iniciante/intermediário com pouco tempo disponível (uso noturno/mobile) | 🟡 Médio | 🟡 Média | 🟡 Simplificar onboarding (conexão guiada da conta, publicação em 1 clique, PWA leve para consulta rápida no celular e mensagens claras de erro/estado vazio). |
| 🟡 Divergência de estoque em tempo real entre fabricantes de dropshipping e marketplaces conectados | 🟡 Médio | 🟡 Média | 🟡 Sincronização frequente de estoque por variante/SKU e indicação clara de itens esgotados ou com baixo estoque antes da publicação/pedido. |

---

## 9. Critérios de aceite (alto nível)

🟡 Critérios principais derivados da jornada de **Arthur - Novo empreendedor digital**:

- 🟡 **Dado** que Arthur está autenticado no **milhaum**, **Quando** ele conecta suas contas do Mercado Livre, Shopee e TikTok Shop em Configurações, **Então** o sistema armazena a conexão por conta/loja e permite publicar ou associar anúncios sem solicitar nova autorização de API a cada anúncio.
- 🟡 **Dado** que Arthur possui produto próprio cadastrado manualmente (ou importado por planilha) ou selecionou um item do catálogo de Dropshipping em "Meus Anúncios", **Quando** ele aciona a publicação unificada em 1 clique selecionando os marketplaces conectados, **Então** os anúncios são criados/associados nas lojas escolhidas com vínculo ao SKU interno.
- 🟡 **Dado** que Arthur escolheu um produto do catálogo de Dropshipping com variações, **Quando** ele expande o card do produto, **Então** visualiza o nome de cada variação, SKU da variante e disponibilidade de estoque atualizada.
- 🟡 **Dado** que Arthur tenta criar um pedido para o fabricante no módulo Dropshipping, **Quando** seu perfil ainda não possui CPF cadastrado, **Então** o sistema bloqueia a criação do pedido e solicita o preenchimento do CPF antes de liberar o fluxo de pedido.
- 🟡 **Dado** que Arthur recebeu pedidos nos marketplaces conectados, **Quando** ele abre o módulo **Vendas** (ou **Curva ABC**) pelo desktop ou celular (PWA), **Então** visualiza o detalhamento financeiro por item/pedido (líquido, taxas, imposto, custo, custo eventual, lucro e margem %) e a classificação nas curvas A, B, C e Z.
- 🟡 **Dado** que Arthur está no trabalho e acessa o **Dashboard Analítico** via PWA no celular, **Quando** ele filtra por período, marketplace ou conta, **Então** visualiza em poucos segundos o Faturamento, Líquido do Marketplace, Lucro Bruto, Margem %, evolução no gráfico de receitas, desempenho por anúncio (30/60/90/120 dias) e rentabilidade por produto interno.

---

## Pendências de cobertura

🟡 Itens marcados `[INDEFINIDO]` neste PRD que devem ser validados com o usuário antes ou durante a especificação técnica:

- 🟡 **Stack técnica específica** (linguagem, framework web/PWA, banco de dados e infraestrutura de hospedagem).
- 🟡 **Cronograma interno e orçamento disponível** para desenvolvimento e infraestrutura.
- 🟡 **Requisitos formais de compliance/LGPD** e regras comerciais/contratuais com fabricantes de dropshipping.
- 🟡 **Modelo definitivo de integração do Catálogo de Dropshipping** (se o backend do milhaum consumirá APIs do catálogo existente em Wix/outro provedor ou terá base própria sincronizada com os fabricantes).

---

Gerado por reversa-drafter em 2026-12-14T11:32:00-03:00
Fontes: ideation.md, personas.md
