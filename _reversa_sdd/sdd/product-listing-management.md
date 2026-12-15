# Spec: Gerenciamento de Produtos Próprios e Anúncios

> Selo 🟡 PLANEJADO em todos os itens. Especificação orientada a comportamento para o componente `product-listing-management` do projeto **milhaum**.

**Versão:** 1.0
**Status:** Rascunho
**Autor:** reversa-spec-sdd
**Data:** 2026-12-14
**Reviewers:** N/A

---

## 1. Resumo

🟡 O componente `product-listing-management` corresponde ao módulo **Gerenciamento** do MVP, permitindo cadastrar produtos internos manualmente ou via planilha (SKU interno, custo, custo extra e imagem), importar/associar anúncios existentes nos marketplaces conectados e publicar um anúncio unificado em múltiplos marketplaces com um clique.

---

## 2. Contexto e Motivação

**Problema:**
🟡 Vendedores perdem horas cadastrando o mesmo anúncio separadamente no Mercado Livre, Shopee e TikTok Shop, e não conseguem calcular o lucro real porque os anúncios nos marketplaces não conhecem o preço de custo nem os custos extras do produto interno.

**Evidências:**
🟡 Baseado no [`prd.md`](../prd.md) e nas telas de referência do Gestor Seller: tela `Gerenciamento > Produtos Internos` (busca, paginação, `+ Importar por planilha`, `+ Novo Produto`, colunas SKU Interno, Imagem, Título, Preço de Custo, Custo Extra, Marketplaces Associados e ações de associar/editar/excluir) e modal `Associar anúncios` (colunas "Anúncios Não Associados" e "Anúncios Associados" com SKU, ASIN/Meli ID e botão Desassociar).

**Por que agora:**
🟡 Sem o vínculo entre Produto Interno (com custo) e os Anúncios nos marketplaces, o módulo Vendas e o Analítico não conseguem calcular lucro líquido e margem por pedido.

---

## 3. Goals (Objetivos)

- 🟡 G-01: Permitir cadastro de produtos próprios (manual e em lote via planilha) com SKU interno e custos em menos de 2 minutos.
- 🟡 G-02: Permitir publicação única integrada de um produto para 1 a 3 marketplaces conectados (Mercado Livre, Shopee, TikTok Shop) em um único fluxo.
- 🟡 G-03: Garantir associação e desassociação visual entre produtos internos e anúncios já ativos nas contas conectadas.
- 🟡 G-04: Garantir que >= 95% das vendas sincronizadas encontrem custo unitário mapeado via associação de SKU/anúncio.

**Métricas de sucesso:**
| Métrica | Baseline atual | Target | Prazo |
|---|---|---|---|
| 🟡 Tempo de cadastro e publicação multi-marketplace | 🟡 15–30 min manual por canal | 🟡 < 3 minutos para publicar em 3 canais | 🟡 3 meses |
| 🟡 Taxa de sucesso na importação por planilha | 🟡 N/A | 🟡 >= 95% em planilhas dentro do modelo | 🟡 3 meses |
| 🟡 Cobertura de produtos com custo associado | 🟡 0% | 🟡 >= 95% dos itens vendidos | 🟡 3 meses |

---

## 4. Non-Goals (Fora do Escopo)

- 🟡 NG-01: Edição em massa de campanhas de tráfego pago (Ads) a partir dos anúncios (fora do escopo do MVP).
- 🟡 NG-02: Controle de estoque físico multi-almoxarifado ou emissão de etiquetas/NF-e de envio.
- 🟡 NG-03: Associação ou publicação na Amazon ou marketplaces fora da tríade Mercado Livre, Shopee e TikTok Shop no MVP.
- 🟡 NG-04: Editor avançado de imagens com inteligência artificial para fotos de anúncios nesta versão.

---

## 5. Usuários e Personas

**Usuário primário:** 🟡 **Arthur — Novo empreendedor digital** (realiza cadastros de produtos próprios ou associações à noite e nos finais de semana pelo computador, buscando rapidez e zero retrabalho).
**Usuário secundário:** 🟡 Nenhum no MVP.

**Jornada atual (sem a feature):**
1. 🟡 Arthur abre cada marketplace em uma aba diferente e digita título, descrição, preço, fotos e estoque três vezes.
2. 🟡 Controla o preço de custo de cada SKU em uma planilha separada para tentar descobrir se ganhou dinheiro no fim do mês.

**Jornada futura (com a feature):**
1. 🟡 Arthur cadastra seu produto interno (ou importa sua planilha de custos) em `Gerenciamento > Produtos Internos`.
2. 🟡 Com um clique, publica o anúncio nas contas conectadas de Mercado Livre, Shopee e TikTok Shop — ou abre o modal `Associar anúncios` para vincular anúncios que já existiam nas lojas.
3. 🟡 Passa a ver automaticamente os custos aplicados em cada venda futura daquele anúncio.

---

## 6. Requisitos Funcionais

### 6.1 Requisitos Principais

| ID | Requisito | Prioridade | Critério de Aceite |
|---|---|---|---|
| RF-01 | 🟡 O sistema deve listar os produtos internos do usuário com busca por SKU ou título, paginação configurável (10/25/50 itens por página), colunas `SKU Interno`, `Imagem`, `Título`, `Preço de Custo`, `Custo Extra`, ícones de `Marketplaces Associados` e ações de associar, editar e excluir. | Must | Dado um usuário com 15 produtos cadastrados, quando digita um SKU ou título na busca e seleciona 10 itens/página, então a tabela filtra e pagina corretamente exibindo os ícones dos canais associados. |
| RF-02 | 🟡 O usuário deve poder criar e editar manualmente um produto interno informando SKU interno (único por usuário), título, preço de custo (>= 0), custo extra (>= 0), imagem (upload ou URL) e origem (`PROPRIO` ou `DROPSHIPPING`). | Must | Dado um formulário válido com SKU inédito `JC-001` e custo `R$ 20,00`, quando o usuário salva, então o produto é persistido e exibido imediatamente na listagem de Produtos Internos. |
| RF-03 | 🟡 O usuário deve poder importar produtos internos em lote via planilha (`.xlsx` ou `.csv` usando modelo baixável), validando linhas antes de confirmar a gravação. | Must | Dado uma planilha com 10 linhas válidas e 2 inválidas (SKU vazio ou custo negativo), quando enviada, então o sistema exibe resumo de validação permitindo importar as válidas ou corrigir e reporta o número exato das linhas com erro. |
| RF-04 | 🟡 O usuário deve poder associar e desassociar anúncios já sincronizados das contas conectadas a um produto interno através do modal `Associar anúncios`, exibindo duas listas pesquisáveis (`Anúncios Não Associados` e `Anúncios Associados`) com canal, título, SKU e ID externo (`Meli ID`, `Item ID Shopee`, `Product ID TikTok`). | Must | Dado um produto interno e 2 anúncios não associados na conta Shopee, quando o usuário seleciona um anúncio e clica em `Confirmar`, então o anúncio passa para `Anúncios Associados` e o ícone da Shopee aparece na linha do produto. |
| RF-05 | 🟡 O usuário deve poder criar e publicar um anúncio unificado em um clique para uma ou mais contas conectadas (Mercado Livre, Shopee, TikTok Shop) a partir de um produto interno (próprio ou originado do Dropshipping), preenchendo título, descrição, preço de venda, estoque e categoria/atributos obrigatórios mapeados e recebendo de volta os IDs externos já associados automaticamente. | Must | Dado um produto interno válido e 2 contas conectadas selecionadas, quando o usuário aciona "Publicar nos marketplaces", então o sistema envia a criação para as APIs selecionadas e grava os anúncios retornados já vinculados ao produto interno. |
| RF-06 | 🟡 O sistema deve permitir a exclusão segura de um produto interno mediante confirmação explícita, mantendo histórico de custos em pedidos já consolidados sem apagar vendas passadas. | Must | Dado um produto com vendas passadas, quando o usuário confirma sua exclusão, então o produto sai da lista ativa de gerenciamento e as vendas antigas preservam o snapshot do custo aplicado na data da venda. |

### 6.2 Fluxo Principal (Happy Path)

1. O usuário acessa `Gerenciamento > Produtos` (`/gerenciamento/produtos`) e clica em `+ Novo Produto` (ou seleciona um produto importado do módulo Dropshipping).
2. O usuário preenche SKU interno, título, imagem, preço de custo e custo extra e salva o produto interno.
3. O usuário clica em "Publicar anúncio" (ou no ícone de associar anúncios para anúncios preexistentes).
4. Na publicação unificada, o usuário seleciona as contas conectadas desejadas (Mercado Livre, Shopee, TikTok Shop), informa preço de venda/estoque e confirma a publicação em 1 clique.
5. O sistema envia as requisições para as APIs dos canais selecionados, armazena os anúncios criados e vincula cada anúncio ao produto interno.
6. Resultado: o produto exibe os ícones dos marketplaces associados e passa a alimentar o cálculo de lucro real nas vendas recebidas.

### 6.3 Fluxos Alternativos

**Fluxo Alternativo A — Associação de Anúncios Já Existentes (Modal Associar Anúncios):**
1. O usuário já possuía anúncios criados diretamente nos marketplaces antes de usar o **milhaum**.
2. Ao clicar no ícone de associação na linha do produto interno, o modal exibe à esquerda os anúncios sincronizados sem vínculo e à direita os já associados (com botão `Desassociar`).
3. O usuário pesquisa pelo título/SKU, move os anúncios desejados para `Anúncios Associados` e clica em `Confirmar`.

**Fluxo Alternativo B — Importação por Planilha:**
1. O usuário clica em `+ Importar por planilha`, baixa o template padrão e envia seu arquivo `.xlsx`/`.csv`.
2. O sistema valida cabeçalhos, SKUs duplicados e formatos numéricos e aplica criação/atualização em lote dos produtos internos.

---

## 7. Requisitos Não-Funcionais

| ID | Requisito | Valor alvo | Observação |
|---|---|---|---|
| RNF-01 | Performance | Listagem paginada < 300ms; importação de até 500 linhas em planilha < 10s | Publicação externa multi-canal com feedback de progresso por canal |
| RNF-02 | Disponibilidade | >= 99,5% uptime | Falha em um marketplace não impede salvar produto interno nem publicar nos outros |
| RNF-03 | Segurança | Validação estrita de `user_id` em produtos, planilhas e anúncios; sanitização de arquivos CSV/XLSX contra formula injection | Upload de imagens limitado a formatos seguros (JPG, PNG, WebP) até 5 MB |
| RNF-04 | Usabilidade | Tabela responsiva com adaptação em cards no celular (PWA) para consulta e edição rápida | Desktop prioriza importação por planilha e modal de dupla coluna |

---

## 8. Design e Interface

**Componentes afetados:** Páginas `Gerenciamento > Produtos` (`/gerenciamento/produtos`), `Gerenciamento > Anúncios` (`/gerenciamento/anuncios`), formulário de produto/publicação unificada, modal `Associar anúncios` e modal `Importar por planilha`.

**Comportamento esperado:**
Segue o padrão visual de referência do Gestor Seller: barra superior com campo `Pesquisar...`, seletor `10 itens por página`, botões verdes `+ Importar por planilha` e `+ Novo Produto`, tabela limpa com badges dos marketplaces coloridos quando associados (e apagados/opacos quando não associados) e três botões de ação à direita (associar, editar, excluir). No celular (PWA), o modal de duas colunas empilha em abas ("Não Associados" / "Associados") para caber confortavelmente em 360px.

**Estados da UI:**
- Estado vazio: mensagem "Nenhum produto interno cadastrado. Adicione manualmente, importe uma planilha ou escolha no catálogo Dropshipping."
- Estado de carregamento: skeleton na tabela e status individual por marketplace durante a publicação em 1 clique (ex.: "Mercado Livre: Publicado ✅ | Shopee: Enviando...").
- Estado de erro: exibição por canal em caso de falha parcial na publicação (permitindo reenviar apenas o canal que falhou) e relatório linha a linha em erros de planilha.
- Estado de sucesso: atualização imediata dos ícones de marketplaces na tabela e toast de confirmação.

---

## 9. Modelo de Dados

**Entidades novas ou modificadas:**

```
InternalProduct {
  id: uuid (PK)
  user_id: uuid (FK -> User.id)
  internal_sku: string (único por user_id)
  title: string
  image_url: text (nullable)
  cost_price: decimal(12,2)
  extra_cost: decimal(12,2) (default 0.00)
  source_type: enum ("OWN", "DROPSHIPPING")
  dropshipping_product_id: uuid (nullable)
  created_at: timestamp
  updated_at: timestamp
}

MarketplaceListing {
  id: uuid (PK)
  user_id: uuid (FK -> User.id)
  connection_id: uuid (FK -> MarketplaceConnection.id)
  internal_product_id: uuid (FK -> InternalProduct.id, nullable)
  marketplace: enum ("MERCADO_LIVRE", "SHOPEE", "TIKTOK_SHOP")
  external_listing_id: string (Meli ID / Shopee Item ID / TikTok Product ID)
  external_sku: string (nullable)
  title: string
  sale_price: decimal(12,2)
  stock_quantity: integer
  status: enum ("ACTIVE", "PAUSED", "ERROR")
  synced_at: timestamp
}
```

**Migrações necessárias:** Sim — criação das tabelas `InternalProduct` e `MarketplaceListing`.

---

## 10. Integrações e Dependências

| Dependência | Tipo | Impacto se indisponível |
|---|---|---|
| `marketplace-connections` (contas OAuth ativas) | Obrigatória (para sincronizar e publicar anúncios) | Cadastro e edição de produtos internos continuam funcionando offline de API; publicação e sync ficam bloqueados com orientação para conectar/reconectar |
| APIs de Publicação/Catálogo (Mercado Livre, Shopee, TikTok Shop) | Obrigatória (para publicação em 1 clique) | Falha de um canal retorna erro isolado sem abortar publicação nos demais canais selecionados |
| Armazenamento de arquivos/mídia (Object Storage) | Obrigatória (para upload de fotos e planilhas) | Impede upload novo; produtos com URL externa ou sem imagem continuam editáveis |

---

## 11. Edge Cases e Tratamento de Erros

| Cenário | Trigger | Comportamento esperado |
|---|---|---|
| EC-01: Publicação parcial (sucesso em 2 canais e falha em 1) | Usuário publica em ML, Shopee e TikTok, e a API do TikTok retorna erro de categoria/atributo | O sistema persiste e associa os anúncios criados no ML e Shopee, exibe o erro detalhado do TikTok e oferece botão "Corrigir e reenviar para TikTok". |
| EC-02: SKU interno duplicado no cadastro ou planilha | Usuário tenta cadastrar SKU já existente para o mesmo `user_id` | No cadastro manual, bloqueia com erro inline; na planilha, exibe opção de "Atualizar custos existentes" ou "Ignorar duplicados". |
| EC-03: Timeout ou indisponibilidade da API do marketplace ao publicar | API externa não responde em 15s ou retorna HTTP 5xx | O sistema aplica retry idempotente (evitando duplicar anúncio) e, se persistir a falha, exibe erro recuperável mantendo os dados preenchidos no formulário. |
| EC-04: Planilha malformada ou acima do limite | Arquivo não é `.csv`/`.xlsx`, excede 5 MB ou faltam colunas obrigatórias | O sistema rejeita antes de processar o lote e exibe o motivo exato com link para baixar o modelo oficial. |
| EC-05: Tentativa de associar anúncio já vinculado a outro produto interno | Usuário tenta vincular um `MarketplaceListing` já associado a outro `InternalProduct` | O sistema exibe aviso informando o produto atual e solicita confirmação para transferir o vínculo. |

---

## 12. Segurança e Privacidade

- **Autenticação:** Obrigatória em todas as operações de produtos, planilhas e anúncios.
- **Autorização:** Usuário só acessa, edita, associa e exclui `InternalProduct` e `MarketplaceListing` pertencentes ao seu `user_id`.
- **Dados sensíveis:** Valores de custo e margem são dados comerciais confidenciais do vendedor; nunca são expostos em rotas públicas.
- **Auditoria:** Registrar criação/edição de custo de produto, publicação em marketplace (com payload/resposta de erro) e alterações de associação de anúncios.

---

## 13. Plano de Rollout

- **Estratégia:** Liberação incremental começando por cadastro/associação de produtos e publicação no primeiro canal homologado, habilitando os demais canais via feature flag.
- **Como reverter (rollback):** Desativar endpoint/botão de publicação automática via flag (`ONE_CLICK_PUBLISH_ENABLED=false`) mantendo cadastro manual, planilha e associação de anúncios operando normalmente.
- **Monitoramento pós-deploy:** Taxa de erro por canal na publicação em 1 clique, volume de anúncios órfãos (sem produto interno associado) e erros de parsing de planilhas.

---

## 14. Open Questions

| # | Pergunta | Impacto | Dono | Prazo |
|---|---|---|---|---|
| OQ-01 | ⚠️ ABERTO: Na publicação em 1 clique, atributos obrigatórios específicos por categoria de cada marketplace (ex.: marca, NCM, peso/dimensões, variação) serão mapeados manualmente por canal em etapas ou preenchidos com valores padrão? | Alto | Henrique | Antes do `/reversa-plan` |
| OQ-02 | ⚠️ ABERTO: Produtos importados por planilha que já existam pelo `SKU Interno` devem ser atualizados (upsert de custo) ou rejeitados como duplicados? | Médio | Henrique | Antes do `/reversa-plan` |

---

## 15. Decisões Tomadas (Decision Log)

| Decisão | Alternativas consideradas | Racional |
|---|---|---|
| Separar `InternalProduct` (custo/SKU interno) de `MarketplaceListing` (anúncio por canal) | Manter cadastro único acoplado por anúncio | Espelha exatamente a estrutura visual do Gestor Seller e permite que 1 produto tenha múltiplos anúncios em lojas diferentes |
| Suporte simultâneo a publicação em 1 clique e associação de anúncios preexistentes | Apenas publicação nova ou apenas associação | Atende tanto quem está começando do zero (Arthur) quanto quem já tem algum anúncio ativo nos canais |
| Preservar snapshot de custo nas vendas ao excluir produto | Bloquear exclusão ou apagar histórico | Mantém integridade histórica de lucro sem travar a limpeza do catálogo pelo vendedor |

---

## Apêndice

### Referências
- [`prd.md`](../prd.md)
- Telas de referência Gestor Seller (`Produtos` e modal `Associar anúncios`)

### Histórico de Revisões
| Versão | Data | Autor | Mudanças |
|---|---|---|---|
| 1.0 | 2026-12-14 | reversa-spec-sdd | Criação inicial da spec de gerenciamento de produtos e anúncios |


---

## Relatório de Avaliação (spec_scorer.py)

- **Score Total:** 100.0/100 — ⭐ Excelente — Pronta para implementação
- **Breakdown:** Completude 100% (30.0/30) | Testabilidade 100% (25.0/25) | Clareza 100% (20.0/20) | Escopo 100% (15.0/15) | Edge Cases 100% (10.0/10)
- **Gaps críticos:** Nenhum
- **Sugestões:** Nenhuma pendência estrutural (resolver `OQ-01` e `OQ-02` antes do `/reversa-plan`)
