# Requirements: Gerenciamento de Produtos Próprios e Anúncios

> Identificador: `003-product-listing-management`
> Data: `2026-12-15`
> Pasta da extração reversa: `_reversa_sdd/`
> Confidência: 🟢 CONFIRMADO, 🟡 INFERIDO, 🔴 LACUNA / DÚVIDA

## 1. Resumo executivo

Este requisito especifica o módulo **Gerenciamento** (Produtos Próprios e Anúncios) do **milhaum** para pequenos e médios vendedores de comércio eletrônico (persona Arthur), estruturado em duas etapas distintas: primeiro a criação do **Produto** (sem qualquer vínculo com marketplaces, concentrando `SKU` — Stock Keeping Unit — Unidade de Manutenção de Estoque — interno, imagem por URL — Uniform Resource Locator — ou upload, custos e características padrão como marca, `NCM` — Nomenclatura Comum do Mercosul, peso e dimensões); e depois a criação do **Anúncio** interno a partir de produtos próprios (com seletor de dropshipping já modelado e preparado para a feature seguinte), aplicando herança automática quando houver um único produto ou preenchimento manual quando houver múltiplos produtos. Nesta entrega, os Anúncios concluem com modelo e contrato prontos para futura integração e publicação nos marketplaces conectados, enquanto as chamadas externas às APIs (Application Programming Interface — Interface de Programação de Aplicações) de publicação e o fluxo contrário de importação de anúncios preexistentes permanecem fora do escopo atual do MVP (Minimum Viable Product — Produto Mínimo Viável).

## 2. Contexto a partir do legado

> Nota: Projeto em modo greenfield sem código-fonte legado prévio e sem arquivo `.reversa/principles.md` definido; decisões ancoradas nos artefatos de especificação em `_reversa_sdd/`, nos adendos vigentes das features `001-user-authentication` e `002-marketplace-connections` em `_reversa_sdd/addenda/`, e nos esclarecimentos confirmados pelo usuário em `2026-12-15`.

| Fonte | Trecho relevante | Confidência |
|-------|------------------|-------------|
| `_reversa_sdd/sdd/product-listing-management.md#1-resumo` | Cadastro manual ou em lote via planilha de produtos internos com custos e base para anúncios multi-canal. | 🟢 |
| `_reversa_sdd/sdd/product-listing-management.md#6-requisitos-funcionais` | Listagem paginada em `Gerenciamento > Produtos`, formulário de produto interno, importação `.xlsx` (planilha eletrônica OpenXML) e `.csv` (Comma-Separated Values — Valores Separados por Vírgula) e gestão de anúncios em `Gerenciamento > Anúncios`. | 🟢 |
| `_reversa_sdd/sdd/product-listing-management.md#11-edge-cases-e-tratamento-de-erros` | Tratamento de `SKU` duplicado em cadastro manual e planilha, limite de arquivo de 5 MB (megabytes) e exclusão preservando histórico de custos. | 🟢 |
| `_reversa_sdd/prd.md#4-escopo-in` | Módulo Gerenciamento como um dos quatro pilares do MVP em aplicação Web Responsiva + PWA (Progressive Web App — Aplicação Web Progressiva). | 🟡 |
| `_reversa_sdd/personas.md#persona-1-arthur---novo-empreendedor-digital` | Vendedor iniciante a intermediário que cadastra produtos e prepara anúncios à noite ou nos fins de semana buscando rapidez e zero retrabalho. | 🟡 |
| `_reversa_sdd/addenda/001-user-authentication.md#impacto-por-artefato-da-extração` | Regime de acesso pós-cadastro inicia em modo demonstração (`DEMO`), exigindo assinatura ativa (`ACTIVE`) para operações reais externas em marketplaces. | 🟢 |
| `_reversa_sdd/addenda/002-marketplace-connections.md#resumo-da-entrega` | Conexões OAuth (Open Authorization — protocolo de autorização aberta) por conta/loja em Mercado Livre, Shopee e TikTok Shop e padrão de gancho de extensão para desacoplar entregas sequenciais do MVP. | 🟢 |

## 3. Personas e cenários de uso

| Persona | Objetivo | Cenário-chave |
|---------|----------|---------------|
| Arthur — Novo empreendedor digital | Cadastrar primeiro seus produtos com custos e características padrão (manualmente ou por planilha) e, em seguida, montar anúncios unitários ou kits com múltiplos produtos prontos para posterior integração às lojas conectadas. | Arthur acessa `Gerenciamento > Produtos` à noite pelo computador, cadastra um produto com `SKU Interno`, título, preço de custo, imagem (via URL ou upload) e características padrão opcionais (sem vínculo com marketplaces); depois acessa `Gerenciamento > Anúncios`, monta um anúncio selecionando um único produto (herdando as características e podendo ajustá-las) ou vários produtos (preenchendo os dados do kit) e salva o anúncio pronto para a etapa dedicada de publicação nos marketplaces. |

## 4. Regras de negócio novas ou alteradas

1. **RN-01:** Jornada em duas etapas distintas e ausência de vínculo com marketplaces no Produto: o cadastro de Produto (`Gerenciamento > Produtos`) concentra exclusivamente dados internos, custos e características padrão do item, sem qualquer vínculo direto com marketplaces; a integração com marketplaces só existe após a criação do Anúncio (`Gerenciamento > Anúncios`). 🟢
   - Origem no legado: n/a (projeto greenfield; confirmado pelo usuário na sessão `2026-12-15`, refinando `_reversa_sdd/sdd/product-listing-management.md#15-decisões-tomadas-decision-log`)
   - Tipo: alterada
2. **RN-02:** Composição do Anúncio por lista de produtos próprios e lista de produtos de dropshipping: um Anúncio pertence a um único usuário e modela explicitamente a **lista de produtos próprios** e a **lista de produtos de dropshipping** vinculados; nesta entrega (`003`), a seleção de produtos próprios fica totalmente operacional enquanto a estrutura de dropshipping é criada no banco de dados e preparada na interface ("Em breve / disponível após módulo Dropshipping") para conexão direta na feature `004-dropshipping-catalog`. 🟢
   - Origem no legado: n/a (projeto greenfield; confirmado pelo usuário na sessão `2026-12-15`)
   - Tipo: nova
3. **RN-03:** Campos obrigatórios do Produto e regra de herança vs. preenchimento no Anúncio: no cadastro de Produto, apenas `SKU Interno`, `Título` e `Preço de Custo` são obrigatórios, enquanto `Custo Extra`, `Imagem`, `Marca`, `NCM`, `Peso` e `Dimensões` (altura, largura, comprimento) são opcionais; no Anúncio com **1 único produto vinculado**, essas informações são herdadas automaticamente do Produto e permanecem editáveis tanto no Produto quanto no Anúncio caso falte algum dado ou o vendedor deseje ajustar; no Anúncio com **mais de 1 produto vinculado** (kit ou combo), o usuário preenche essas informações diretamente no Anúncio. 🟢
   - Origem no legado: n/a (projeto greenfield; confirmado pelo usuário na sessão `2026-12-15`)
   - Tipo: nova
4. **RN-04:** Fronteira de publicação externa e exclusão do fluxo contrário no MVP: nesta entrega (`003`), o ciclo concentra-se no cadastro completo do Produto e na criação/gestão completa do Anúncio interno (incluindo estado pronto para publicação e ponto de extensão desacoplado para o futuro motor de publicação multi-canal), sem executar chamadas HTTP (Hypertext Transfer Protocol) reais de criação de anúncios nas APIs de Mercado Livre, Shopee e TikTok Shop; além disso, o fluxo contrário de vincular e importar anúncios já existentes nos marketplaces permanece fora do MVP. 🟢
   - Origem no legado: n/a (projeto greenfield; confirmado pelo usuário na sessão `2026-12-15`, alterando `_reversa_sdd/sdd/product-listing-management.md#61-requisitos-principais`)
   - Tipo: alterada
5. **RN-05:** Unicidade de SKU interno, custos não negativos e isolamento por usuário: todo Produto Interno exige `SKU Interno` único no escopo do usuário autenticado, preço de custo maior ou igual a zero e custo extra maior ou igual a zero (padrão `0,00`); nenhum dado comercial, imagem privada ou custo é acessível a outro usuário. 🟢
   - Origem no legado: n/a (projeto greenfield; ancorado em `_reversa_sdd/sdd/product-listing-management.md#61-requisitos-funcionais` e `#12-segurança-e-privacidade`)
   - Tipo: nova
6. **RN-06:** Política explícita para SKU duplicado na importação por planilha: ao importar produtos via planilha `.xlsx` ou `.csv`, o sistema valida todas as linhas previamente e exige que o usuário escolha explicitamente antes de confirmar a gravação entre **Atualizar produtos existentes** (*upsert* de título, custos, imagem e características padrão) ou **Ignorar SKUs duplicados**. 🟢
   - Origem no legado: n/a (projeto greenfield; resolvido na sessão `2026-12-15`, originado em `_reversa_sdd/sdd/product-listing-management.md#14-open-questions` — `OQ-02`)
   - Tipo: nova
7. **RN-07:** Exclusão segura preservando histórico financeiro e trava `DEMO` vs. `ACTIVE`: a exclusão de um Produto ou Anúncio exige confirmação explícita e preserva snapshots de custo em vendas históricas consolidadas; usuários em modo demonstração (`DEMO`) podem operar o cadastro interno de Produtos e montar Anúncios em rascunho, mantendo-se a trava de assinatura ativa (`ACTIVE`) no contrato do ponto de extensão para futuras ações reais em marketplaces. 🟢
   - Origem no legado: n/a (projeto greenfield; ancorado em `_reversa_sdd/addenda/001-user-authentication.md#impacto-por-artefato-da-extração` e `_reversa_sdd/sdd/product-listing-management.md#15-decisões-tomadas-decision-log`)
   - Tipo: nova

## 5. Requisitos Funcionais

| ID | Requisito | Prioridade | Critério de aceite | Confidência |
|----|-----------|------------|--------------------|-------------|
| RF-01 | O sistema deve disponibilizar em `Gerenciamento > Produtos` a listagem paginada dos produtos do usuário com busca por `SKU Interno` ou título, seletor de quantidade por página (`10`, `25` ou `50` itens), colunas `SKU Interno`, `Imagem`, `Título`, `Preço de Custo`, `Custo Extra` e características resumidas (marca/NCM), ações de editar e excluir, estado vazio orientador e sem exibir vínculo ou coluna de marketplaces. | Must | Usuário com 15 produtos cadastrados pesquisa por SKU ou título e alterna paginação entre 10, 25 e 50 itens sem colunas de marketplace; usuário sem produtos visualiza estado vazio com atalhos para cadastrar manualmente ou importar planilha. | 🟢 |
| RF-02 | O sistema deve permitir criar e editar manualmente um Produto informando obrigatoriamente `SKU Interno` (único por usuário), `Título` e `Preço de Custo` (`>= 0`), e opcionalmente `Custo Extra` (`>= 0`, padrão `0,00`), `Imagem` (via URL externa validada ou upload direto em JPG, PNG ou WebP de até 5 MB armazenado em serviço externo de armazenamento de objetos com pré-visualização imediata) e características padrão (`Marca`, `NCM`, `Peso`, `Altura`, `Largura`, `Comprimento`), sem vínculo com marketplaces. | Must | Usuário preenche apenas `SKU Interno` inédito, `Título` e `Preço de Custo` `20,00` (ou inclui imagem por upload/URL e características padrão), salva sem selecionar marketplace e vê o item na listagem; SKU repetido para o usuário, custo negativo ou arquivo de imagem acima de 5 MB/formato inválido são bloqueados com erro claro. | 🟢 |
| RF-03 | O sistema deve permitir baixar planilha modelo padrão (com colunas de `SKU Interno`, `Título`, `Preço de Custo`, `Custo Extra`, `Imagem URL`, `Marca`, `NCM`, `Peso`, `Altura`, `Largura`, `Comprimento`) e importar produtos em lote a partir de arquivo `.xlsx` ou `.csv` de até 5 MB, exibindo pré-validação linha a linha com erros exatos e seletor explícito de política para SKUs existentes ("Atualizar produtos existentes" ou "Ignorar SKUs duplicados") antes da confirmação final. | Must | Usuário envia planilha válida com novos SKUs e SKUs repetidos, visualiza a pré-validação indicando linhas inválidas (se houver) e escolhe entre atualizar existentes ou ignorar duplicados antes de confirmar; arquivo fora do padrão ou maior que 5 MB é rejeitado antes do processamento. | 🟢 |
| RF-04 | O sistema deve disponibilizar em `Gerenciamento > Anúncios` a listagem paginada e pesquisável de Anúncios do usuário e o fluxo de criação/edição de Anúncio contendo título, descrição, preço de venda, quantidade em estoque, imagem opcional, lista de produtos próprios selecionados e estrutura modelada de lista de produtos de dropshipping (exibindo na interface seletor preparado como "Em breve / disponível após módulo Dropshipping"). | Must | Usuário acessa `Gerenciamento > Anúncios`, cria um Anúncio selecionando 1 ou mais produtos próprios cadastrados, informa título, preço de venda e estoque, visualiza o espaço preparado para dropshipping sem quebrar o fluxo e salva o Anúncio, que passa a constar na listagem interna. | 🟢 |
| RF-05 | O sistema deve aplicar automaticamente a regra de herança no Anúncio: quando houver **1 único produto vinculado**, preencher automaticamente marca, NCM, peso e dimensões (e descrição/imagem caso ausentes) com os dados do Produto, permitindo editá-los tanto no Produto quanto no Anúncio; quando houver **mais de 1 produto vinculado**, liberar esses campos para preenchimento direto pelo usuário no Anúncio, recalculando o custo total somado dos itens vinculados como referência de margem. | Must | Usuário seleciona 1 único Produto com marca e NCM preenchidos e o Anúncio herda esses valores automaticamente permitindo edição no Anúncio ou no Produto; ao adicionar um segundo Produto ao mesmo Anúncio, os campos de marca, NCM, peso e dimensões tornam-se editáveis no Anúncio para preenchimento do kit e o custo total exibido soma os itens. | 🟢 |
| RF-06 | O sistema deve modelar o estado de conexão e a interface/contrato de extensão para futura integração do Anúncio com as contas conectadas em `002-marketplace-connections`: todo Anúncio nasce com status `Não conectado` (`NOT_CONNECTED`, sem estados `Rascunho` ou `Pronto para integrar`), e o botão `Conectar` (em mockup nesta entrega) alterna o status para `Conectado` (`CONNECTED`) após validar completude dos campos e preservando a trava `ACTIVE` para futuras ações externas, sem executar chamadas reais de API aos marketplaces nem implementar o fluxo contrário de importação de anúncios externos nesta entrega. | Must | Anúncio recém-criado nasce diretamente com status `Não conectado`; ao acionar o botão mockup `Conectar` em um Anúncio válido, o status alterna para `Conectado` ficando disponível via contrato de extensão para a etapa dedicada de publicação multi-canal; nenhuma requisição externa de criação de anúncio é disparada e não há opção de importar anúncios preexistentes dos marketplaces. | 🟢 |
| RF-07 | O sistema deve permitir excluir com confirmação explícita um Produto ou um Anúncio interno (impedindo ou avisando claramente caso o Produto seja o único vínculo ativo de um Anúncio, ou removendo o vínculo conforme confirmação explícita) e preservando integralmente eventuais snapshots históricos de custo em vendas já consolidadas. | Must | Usuário aciona excluir em um Produto ou Anúncio, visualiza diálogo de confirmação (com aviso caso o Produto esteja vinculado a algum Anúncio) e, após confirmar, o item sai da listagem ativa preservando dados históricos de vendas consolidadas. | 🟡 |

## 6. Requisitos Não Funcionais

| Tipo | Requisito | Evidência ou justificativa | Confidência |
|------|-----------|----------------------------|-------------|
| Desempenho | A listagem paginada de Produtos e Anúncios deve responder no P95 (percentil 95) em menos de 300 ms, e a validação e importação de planilhas de até 500 linhas deve concluir em menos de 10 segundos. | `_reversa_sdd/sdd/product-listing-management.md#7-requisitos-não-funcionais` (`RNF-01`). | 🟡 |
| Disponibilidade e Confiabilidade | O módulo deve manter disponibilidade mínima de 99,5%, com gravação transacional na importação por planilha e na criação/edição de Anúncios com múltiplos produtos vinculados para evitar registros parciais inconsistentes; falhas no serviço de armazenamento de imagens devem retornar erro amigável sem perder os demais dados preenchidos no formulário. | `_reversa_sdd/sdd/product-listing-management.md#7-requisitos-não-funcionais` (`RNF-02`) e sessão `2026-12-15`. | 🟢 |
| Segurança e Privacidade | Todas as rotas exigem sessão autenticada e validação estrita de propriedade por `user_id`; valores de custo são confidenciais e nunca expostos publicamente; planilhas `.csv`/`.xlsx` devem ser sanitizadas contra injeção de fórmulas e limitadas a 5 MB; uploads de imagem devem validar assinatura/tipo MIME (Multipurpose Internet Mail Extensions) permitido (`image/jpeg`, `image/png`, `image/webp`) e tamanho máximo de 5 MB, e URLs externas devem aceitar apenas protocolos `http`/`https` válidos. | `_reversa_sdd/sdd/product-listing-management.md#7-requisitos-não-funcionais` (`RNF-03`) e `#12-segurança-e-privacidade`. | 🟢 |
| Usabilidade e PWA | As telas `Gerenciamento > Produtos` e `Gerenciamento > Anúncios` e os modais de produto, importação e criação de anúncio devem operar sem quebra de layout de 360 px a 1440 px, adaptando tabelas para cartões em dispositivos móveis e bloqueando duplo clique durante submissões e uploads. | `_reversa_sdd/sdd/product-listing-management.md#7-requisitos-não-funcionais` (`RNF-04`) e `#8-design-e-interface`. | 🟡 |
| Observabilidade | O sistema deve registrar trilha de auditoria com usuário, data/hora e resumo sem segredos para criação e alteração de Produto e custos, upload de imagem, importação em lote por planilha (quantidade inserida/atualizada/ignorada), criação/edição de Anúncio e exclusões. | `_reversa_sdd/sdd/product-listing-management.md#12-segurança-e-privacidade`. | 🟡 |

## 7. Critérios de Aceitação

```gherkin
Cenário: Cadastro manual de Produto com campos mínimos e upload/URL de imagem sem vínculo de marketplace (RF-01, RF-02)
  Dado que Arthur está autenticado no milhaum na tela Gerenciamento > Produtos
  Quando ele preenche apenas SKU Interno inédito "CAM-001", título "Camiseta Básica" e preço de custo 25,00 (ou adiciona imagem JPG de até 5 MB via upload ou URL https válida e características padrão) e salva
  Então o Produto é gravado sem vínculo com nenhum marketplace e exibido na listagem paginada (10, 25 ou 50 itens) com busca funcional
  Mas quando informa SKU Interno já cadastrado pelo mesmo usuário, custo negativo ou imagem acima de 5 MB ou formato não suportado
  Então o sistema rejeita o salvamento e exibe erro específico no campo sem gravar dados

Cenário: Importação em lote por planilha com escolha de upsert ou ignorar duplicados (RF-03)
  Dado que Arthur acessa Importar por planilha em Gerenciamento > Produtos e baixa o modelo oficial
  Quando envia um arquivo .xlsx ou .csv de até 5 MB contendo 3 novos SKUs, 2 SKUs já existentes na sua conta e 1 linha com preço negativo
  Então a pré-validação aponta exatamente a linha com preço negativo e solicita escolher entre "Atualizar produtos existentes" ou "Ignorar SKUs duplicados" para os 2 SKUs repetidos
  E ao confirmar com "Atualizar produtos existentes", os 3 novos são criados e os 2 existentes têm título, custos e características atualizados sem duplicar SKUs
  Mas quando envia arquivo maior que 5 MB ou em formato não suportado
  Então o sistema rejeita o arquivo antes do processamento exibindo o motivo e o link para o modelo

Cenário: Criação de Anúncio com 1 produto herdando características editáveis vs. múltiplos produtos (RF-04, RF-05)
  Dado que Arthur acessa Gerenciamento > Anúncios e inicia um novo Anúncio
  Quando seleciona 1 único Produto próprio cadastrado (visualizando a aba/seletor de Dropshipping sinalizada como disponível após o módulo Dropshipping)
  Então marca, NCM, peso e dimensões são preenchidos automaticamente de forma idêntica ao Produto, permitindo edição tanto no Produto quanto no Anúncio
  Mas quando seleciona 2 ou mais Produtos no mesmo Anúncio (kit ou combo)
  Então o sistema libera os campos de marca, NCM, peso e dimensões para preenchimento direto pelo usuário no Anúncio e exibe o custo somado dos itens vinculados

Cenário: Estado inicial Não conectado do Anúncio e botão mockup Conectar (RF-06)
  Dado que Arthur criou um Anúncio interno válido com produtos vinculados, preço de venda, estoque e características preenchidas
  Quando o Anúncio é salvo ele já nasce com status Não conectado
  E ao acionar o botão mockup Conectar na listagem
  Então o Anúncio passa para o status Conectado com contrato de extensão disponível para a etapa futura de publicação nos marketplaces
  E nenhuma chamada externa às APIs de publicação de Mercado Livre, Shopee ou TikTok Shop é disparada nem existe fluxo de importação de anúncios externos

Cenário: Exclusão segura de Produto ou Anúncio, responsividade PWA e proteção anti-duplo clique (RF-01, RF-07)
  Dado que Arthur acessa Gerenciamento > Produtos ou Gerenciamento > Anúncios em viewport de 360 px ou 1440 px
  Quando confirma a exclusão de um Produto ou Anúncio após aviso explícito de vínculo (quando aplicável)
  Então o item é removido da listagem ativa sem quebra de layout, o botão bloqueia duplo clique durante a requisição e eventuais registros históricos de vendas preservam o snapshot de custo intacto
```

## 8. Prioridade MoSCoW

| Item | MoSCoW | Justificativa |
|------|--------|---------------|
| RF-01 (Listagem paginada e busca em `Gerenciamento > Produtos`) | Must | Superfície principal da Etapa 1 da jornada do vendedor. |
| RF-02 (Cadastro manual de Produto com URL/upload de imagem e características opcionais sem vínculo de marketplace) | Must | Base de custos e características padrão reutilizadas nos Anúncios. |
| RF-04 e RF-05 (Criação de Anúncio com lista de produtos próprios, estrutura preparada de dropshipping e regra 1 vs. N produtos) | Must | Núcleo da Etapa 2 da jornada e da modelagem de dados confirmada pelo usuário. |
| RF-03 (Importação em lote via planilha `.xlsx`/`.csv` com escolha de upsert ou ignorar duplicados) | Must | Acelera cadastro de catálogos existentes e garante validação segura de planilhas. |
| RF-06 (Estado de prontidão e contrato de extensão para futura publicação multi-canal, sem fluxo contrário) | Must | Garante que Anúncios nasçam estruturados para a etapa dedicada de publicação nos marketplaces. |
| RF-07 (Exclusão segura preservando histórico financeiro) | Must | Permite manutenção do catálogo sem corromper histórico de pedidos. |
| RNF Desempenho, Segurança/Privacidade e Disponibilidade/Confiabilidade | Must | Protege custos confidenciais, uploads, integridade transacional e responsividade da listagem. |
| RNF Usabilidade/PWA e Observabilidade | Should | Assegura experiência responsiva e trilha de auditoria operacional. |

## 9. Esclarecimentos

### Sessão 2026-12-15

- **Q:** Confirmação da jornada e arquitetura de Gerenciamento (Produtos vs. Anúncios) antes do detalhamento técnico.
  **R:** Confirmado pelo usuário: (1) jornada em 2 etapas distintas — criação do Produto primeiro (sem vínculo com marketplaces, contendo características padrão como marca, NCM, peso e dimensões) e criação do Anúncio em seguida; (2) criação do Anúncio inicia por seleção de produto criado manualmente ou produto do catálogo de dropshipping; (3) integração com marketplaces ocorre apenas após a criação do Anúncio; (4) tabela `Anúncios` referencia lista de produtos próprios e lista de produtos de dropshipping; (5) com 1 único produto vinculado, o Anúncio mantém informações idênticas às do produto (marca, NCM, peso, dimensões, etc.), e com mais de 1 produto vinculado o usuário preenche essas informações; (6) fluxo contrário (vincular e importar anúncios já existentes nos marketplaces) fica fora do MVP por enquanto.
- **Q:** Como `Gerenciamento > Anúncios` deve tratar a lista de produtos de dropshipping nesta entrega (`003`), dado que o módulo completo será construído em `004-dropshipping-catalog`?
  **R:** Opção a — Modelar e criar no banco de dados a estrutura da lista de produtos de dropshipping nos Anúncios desde já, habilitando na interface a seleção de Produtos Próprios e deixando o seletor de Dropshipping preparado ("Em breve / disponível após módulo Dropshipping") até a `004`.
- **Q:** Sobre as características padrão do Produto (`Marca`, `NCM`, `Peso`, `Dimensões`) e a regra de 1 produto vs. mais de 1 produto no Anúncio, qual comportamento adotar?
  **R:** Opção d — No Produto apenas `SKU`, `Título` e `Preço de Custo` são obrigatórios; no Anúncio de 1 produto herda automaticamente e, se faltar algum dado ou desejar ajustar, permite editar tanto no Produto quanto no Anúncio; com mais de 1 produto, o usuário preenche essas informações diretamente no Anúncio.
- **Q:** Como deve funcionar a jornada após criar o Anúncio até a integração com os Marketplaces (Mercado Livre, Shopee, TikTok Shop)?
  **R:** Opção c — Nesta entrega (`003`), focar na criação completa do Produto e do Anúncio interno (com toda a regra 1 vs. N produtos e estrutura/contrato pronto para integrar), deixando as chamadas reais às APIs de publicação de Mercado Livre, Shopee e TikTok Shop para uma etapa dedicada.
- **Q:** Na importação por planilha de Produtos (`.xlsx` ou `.csv` até 5 MB), como agir ao encontrar um `SKU Interno` já existente para o usuário?
  **R:** Opção a — Exibir escolha explícita na pré-validação antes de confirmar: "Atualizar produtos existentes (*upsert* de título, custos e características)" ou "Ignorar SKUs duplicados".
- **Q:** Para a imagem do Produto no MVP, qual estratégia seguir?
  **R:** Opção b — Suportar URL externa e upload direto de arquivo (JPG, PNG, WebP até 5 MB) armazenado em provedor externo de armazenamento de objetos (object storage).

### Sessão 2026-12-15 (Reabertura — Variações, Galeria de Imagens e Embalagem)

- **Q:** Como estruturar variações/opções nos Produtos (`Cor`, `Tamanho`, `Voltagem`, etc.)?
  **R:** Opção `1a` — O Produto pai define os atributos/opções e possui variantes/combinações, onde cada variação tem seu próprio `variantSku` (único por usuário), preço de custo (ou herda do pai quando vazio), custo extra (ou herda do pai) e imagem opcional.
- **Q:** Como as variações entram na criação do Anúncio (`Gerenciamento > Anúncios`), inclusive em kits?
  **R:** Opção `2a` + kit repetindo produto — Ao selecionar um Produto com variações em anúncio unitário, permite selecionar todas ou parte das variações definindo preço de venda e estoque por variação (com atalho para aplicar o mesmo preço/estoque para todas). Além disso, na escolha de produtos para o anúncio, o Produto nunca desaparece da lista ao ser adicionado, permitindo montar kits com múltiplas variações diferentes do mesmo produto (ex.: kit de 3 camisetas de cores diferentes).
- **Q:** Como a importação por planilha (`.xlsx`/`.csv`) trata variações?
  **R:** Opção `3c` — Suporta linhas filhas na planilha utilizando a coluna opcional `sku_pai` (e `variacao_atributos`) para importar variações em lote vinculadas ao produto pai.
- **Q:** Como funcionam as múltiplas imagens (até 8) na criação do Anúncio?
  **R:** Opção `4b` — Galeria ordenada de até 8 imagens no Anúncio (via URL externa ou upload até 5 MB cada; a primeira imagem é a capa/principal), preenchida diretamente no Anúncio sem herdar automaticamente a imagem do Produto.
- **Q:** Como exibir os rótulos de dimensões de embalagem no frontend?
  **R:** Opção `5a` — Renomear no frontend (Produtos e Anúncios) para `Altura Embalagem (cm)`, `Largura Embalagem (cm)` e `Comprimento Embalagem (cm)`, mantendo `Peso (kg)`.

## 10. Lacunas

Nenhuma lacuna em aberto (todas as dúvidas da versão inicial foram esclarecidas na sessão `2026-12-15`).

## 11. Histórico de alterações

| Data | Alteração | Autor |
|------|-----------|-------|
| 2026-12-15 | Versão inicial gerada por `/reversa-requirements` | reversa |
| 2026-12-15 | Atualização de jornada e escopo (2 etapas Produto → Anúncio, multi-produto, herança 1 vs >1 e remoção do fluxo contrário no MVP) durante `/reversa-clarify` | reversa |
| 2026-12-15 | Esclarecimento de 5 pontos via `/reversa-clarify` (sessão `2026-12-15`) e resolução completa das lacunas | reversa |
| 2026-12-15 | Atualização de status: remoção de `Rascunho`/`Pronto para integrar`, nascimento direto em `Não conectado` e botão mockup `Conectar` -> `Conectado` | reversa |