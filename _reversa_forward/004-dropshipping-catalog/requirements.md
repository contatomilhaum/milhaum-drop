# Requirements: Catálogo de Dropshipping e Integração com Anúncios

> Identificador: `004-dropshipping-catalog`
> Data: `2026-12-16`
> Pasta da extração reversa: `_reversa_sdd/`
> Confidência: 🟢 CONFIRMADO, 🟡 INFERIDO, 🔴 LACUNA / DÚVIDA

## 1. Resumo executivo

Este requisito especifica o módulo **Dropshipping** do **milhaum** para pequenos e médios vendedores de comércio eletrônico (persona Arthur) operarem sem capital imobilizado em estoque próprio. O módulo permite explorar o **Catálogo de Fabricantes** em base própria (com imagens isoladas em pasta dedicada de armazenamento de objetos), salvar produtos na lista pessoal **"Meus Anúncios"**, expandir variações com `SKU` (Stock Keeping Unit — Unidade de Manutenção de Estoque) e disponibilidade de estoque, e acionar **"Criar Anúncio"** para montar Anúncios em **Gerenciamento > Anúncios** utilizando a estrutura preparada na entrega `003-product-listing-management`. Diferente do sistema de referência anterior, o usuário **não** cria pedidos ao fabricante diretamente na página do produto de Dropshipping; o Registro Interno de pedidos ao fabricante passa a integrar os requisitos do fluxo **Vendas > Meus Pedidos**.

## 2. Contexto a partir do legado

> Nota: Projeto em modo greenfield sem código-fonte legado prévio e sem arquivo `.reversa/principles.md` definido; decisões ancoradas nos artefatos de especificação em `_reversa_sdd/`, nos adendos vigentes das entregas `001-user-authentication`, `002-marketplace-connections` e `003-product-listing-management` em `_reversa_sdd/addenda/`, e nos esclarecimentos confirmados pelo usuário na sessão `2026-12-16`.

| Fonte | Trecho relevante | Confidência |
|-------|------------------|-------------|
| `_reversa_sdd/sdd/dropshipping-catalog.md#1-resumo` | Catálogo virtual de fabricantes, lista pessoal "Meus Anúncios" e consulta de variações e estoque por `SKU`. | 🟢 |
| `_reversa_sdd/sdd/dropshipping-catalog.md#6-requisitos-funcionais` | Requisitos de catálogo (`RF-01`), "Meus Anúncios" com paginação de `10` itens (`RF-02`), sanfona de variações (`RF-03`), modal `RemoverAnuncio` (`RF-04`) e proteção anti-duplo clique (`RF-07`), tendo `RF-05`/`RF-06` (pedido direto na página de Dropshipping) realocados para `Vendas > Meus Pedidos` em `2026-12-16`. | 🟢 |
| `_reversa_sdd/sdd/dropshipping-catalog.md#11-edge-cases-e-tratamento-de-erros` | Recálculo de paginação na remoção do último item da página e reversão segura em falhas de rede ao favoritar/desfavoritar. | 🟢 |
| `_reversa_sdd/prd.md#4-escopo-in` | Módulo Dropshipping como um dos quatro pilares do `MVP` (Minimum Viable Product — Produto Mínimo Viável) em aplicação Web Responsiva e `PWA` (Progressive Web App — Aplicação Web Progressiva). | 🟡 |
| `_reversa_sdd/personas.md#persona-1-arthur---novo-empreendedor-digital` | Vendedor com outro emprego principal que escolhe produtos de catálogo à noite para montar anúncios sem imobilizar capital em estoque. | 🟡 |
| `_reversa_sdd/addenda/001-user-authentication.md#impacto-por-artefato-da-extração` | Trava cadastral `CompletarPerfil` (`CPF` — Cadastro de Pessoas Físicas — com `11` dígitos e único, telefone, data de nascimento e endereço completo com `CEP` — Código de Endereçamento Postal) e regime `DEMO` (demonstração) vs. `ACTIVE` (assinatura ativa). | 🟢 |
| `_reversa_sdd/addenda/002-marketplace-connections.md#resumo-da-entrega` | Conexões autorizadas por conta/loja para Mercado Livre, Shopee e TikTok Shop e manutenção da trava `ACTIVE` para operações reais nos canais. | 🟢 |
| `_reversa_sdd/addenda/003-product-listing-management.md#resumo-da-entrega` | Tabela de anúncios em `Gerenciamento > Anúncios` já modela o campo de produtos de dropshipping (`dropshipping_product_ids`), regra de herança `1` vs. `> 1` produtos, galeria de até `8` imagens e rótulos `Altura/Largura/Comprimento Embalagem (cm)`. | 🟢 |

## 3. Personas e cenários de uso

| Persona | Objetivo | Cenário-chave |
|---------|----------|---------------|
| Arthur — Novo empreendedor digital | Selecionar produtos de fabricantes parceiros sem imobilizar capital em estoque próprio, conferir variações e disponibilidade e criar Anúncios prontos em `Gerenciamento > Anúncios`. | Arthur acessa `Dropshipping` à noite, explora o Catálogo de Fabricantes, expande as variações para conferir `SKU` e estoque, salva os itens desejados em `"Meus Anúncios"` e clica em `"Criar Anúncio"` (ou os seleciona em `Gerenciamento > Anúncios`), herdando os atributos do fabricante na montagem do Anúncio; posteriormente, quando ocorrerem vendas, gerará o Registro Interno de pedido ao fabricante em `Vendas > Meus Pedidos`. |
| Operação interna / Fabricante parceiro | Manter catálogo próprio estruturado com variações, `SKU`s, custos e saldos de estoque atualizados e receber pedidos estruturados originados do fluxo de Vendas. | A operação mantém os produtos e variações no catálogo próprio do **milhaum** com imagens isoladas, garantindo visibilidade fiel de disponibilidade para criação de Anúncios e futuro atendimento via `Vendas > Meus Pedidos`. |

## 4. Regras de negócio novas ou alteradas

1. **RN-01:** Isolamento estrito de `"Meus Anúncios"` por usuário autenticado: cada lojista visualiza e gerencia exclusivamente sua própria seleção de itens salvos no módulo Dropshipping, sem exposição de dados entre contas distintas. 🟢
   - Origem no legado: `_reversa_sdd/sdd/dropshipping-catalog.md#12-segurança-e-privacidade` (projeto greenfield)
   - Tipo: nova
2. **RN-02:** Base própria para o Catálogo de Fabricantes e isolamento de mídias: os produtos, variações (`SKU` único, preço de custo e saldo de estoque) e atributos opcionais dos fabricantes residem em base de dados própria do **milhaum** (eliminando dependência de consulta em tempo real ao catálogo externo anterior); todas as imagens do catálogo de Dropshipping são armazenadas no serviço de armazenamento de objetos em pasta/prefixo dedicado (`dropshipping/`), separado das imagens de Produtos Próprios. 🟢
   - Origem no legado: `_reversa_sdd/sdd/dropshipping-catalog.md#14-open-questions` (`OQ-01`, resolvido na sessão `2026-12-16`)
   - Tipo: alterada
3. **RN-03:** Remoção do pedido direto na página de Dropshipping e realocação para `Vendas > Meus Pedidos`: diferente do fluxo de referência anterior, o módulo **Dropshipping** (`Catálogo` e `"Meus Anúncios"`) oferece apenas a ação `"Criar Anúncio"` no card do produto (além de `"Ver variações"` e `"Remover"`), **sem** botão ou fluxo para gerar pedido ao fabricante diretamente da página do produto de Dropshipping; o **Registro Interno de pedidos ao fabricante** (com resumo formatado copiável, opção de envio em aplicativo de mensagens instantâneas, gancho de extensão para integrações futuras, trava `CompletarPerfil` e validação atômica de estoque) passa a compor os requisitos do fluxo **`Vendas > Meus Pedidos`** (`005-sales-abc-orders`). 🟢
   - Origem no legado: `_reversa_sdd/sdd/dropshipping-catalog.md#6-requisitos-funcionais` (`RF-05` e `RF-06`, alterados na sessão `2026-12-16`)
   - Tipo: alterada
4. **RN-04:** Integração direta com `Gerenciamento > Anúncios` via `dropshipping_product_ids` e regra de herança completa: ao vincular produtos do Catálogo de Fabricantes a um Anúncio em `Gerenciamento > Anúncios` (seja pelo seletor de Dropshipping ou pelo atalho `"Criar Anúncio"` em `"Meus Anúncios"`), o sistema referencia diretamente os itens do Catálogo de Fabricantes sem duplicá-los na tabela de Produtos Próprios; com `1` único produto vinculado, o Anúncio herda de forma editável descrição, marca, `NCM` (Nomenclatura Comum do Mercosul), peso e dimensões de embalagem (`Altura Embalagem (cm)`, `Largura Embalagem (cm)`, `Comprimento Embalagem (cm)`), mantendo a galeria de até `8` imagens do Anúncio separada e editável; com `> 1` produtos vinculados (kit), o sistema soma os custos do fabricante e libera preenchimento direto no Anúncio. 🟢
   - Origem no legado: `_reversa_sdd/addenda/003-product-listing-management.md#resumo-da-entrega` e `_reversa_sdd/sdd/dropshipping-catalog.md#6-requisitos-funcionais` (`RF-08`, refinado na sessão `2026-12-16`)
   - Tipo: alterada
5. **RN-05:** Regime de acesso `DEMO` vs. assinatura ativa (`ACTIVE`): usuários em modo demonstração (`DEMO`) podem explorar livremente o Catálogo de Fabricantes, adicionar ou remover produtos em `"Meus Anúncios"` e montar Anúncios internos em `Gerenciamento > Anúncios`; a exigência de assinatura `ACTIVE` (em conjunto com a trava cadastral `CompletarPerfil`) aplica-se às operações reais nos marketplaces e à geração de pedidos ao fabricante no fluxo **`Vendas > Meus Pedidos`**. 🟢
   - Origem no legado: `_reversa_sdd/addenda/001-user-authentication.md#impacto-por-artefato-da-extração` e `_reversa_sdd/addenda/002-marketplace-connections.md#resumo-da-entrega` (confirmado na sessão `2026-12-16`)
   - Tipo: nova
6. **RN-06:** Exclusão segura em `"Meus Anúncios"` preservando vínculos e histórico: remover um produto de `"Meus Anúncios"` exige confirmação explícita no modal `RemoverAnuncio` e exclui apenas a referência na lista pessoal do lojista, mantendo íntegros os Anúncios já criados em `Gerenciamento > Anúncios` e eventuais registros históricos futuros de vendas/pedidos. 🟢
   - Origem no legado: `_reversa_sdd/sdd/dropshipping-catalog.md#6-requisitos-funcionais` (`RF-04`) e `_reversa_sdd/addenda/003-product-listing-management.md#impacto-por-artefato-da-extração`
   - Tipo: nova
7. **RN-07:** Visibilidade de variações e estoque por `SKU`: produtos com variações exibem para cada variante seu nome, `SKU` exclusivo e status de estoque (quantidade numérica, `"Sim"` ou `"Esgotado"` em destaque visual vermelho quando saldo igual a `0`), permitindo ao lojista conferir disponibilidade antes de criar Anúncios e impedindo seleção de variante esgotada em fluxos de compra futuros. 🟢
   - Origem no legado: `_reversa_sdd/sdd/dropshipping-catalog.md#6-requisitos-funcionais` (`RF-03`) e `#11-edge-cases-e-tratamento-de-erros`
   - Tipo: nova

## 5. Requisitos Funcionais

| ID | Requisito | Prioridade | Critério de aceite | Confidência |
|----|-----------|------------|--------------------|-------------|
| RF-01 | O sistema deve disponibilizar em `Dropshipping > Catálogo` a vitrine de produtos de fabricantes ativos em base própria exibindo imagem principal (armazenada em pasta/prefixo dedicado `dropshipping/`), título, fabricante, preço de custo para o lojista, indicador de estoque agregado, busca por nome ou `SKU` e botão alternável `"Adicionar aos anúncios"` / `"Remover dos anúncios"`. | Must | Dado um produto ativo no Catálogo de Fabricantes, quando o usuário clica em `"Adicionar aos anúncios"`, o item é gravado em `"Meus Anúncios"` para aquele usuário e o botão alterna imediatamente para `"Remover dos anúncios"`. | 🟢 |
| RF-02 | O sistema deve disponibilizar a visão `"Meus Anúncios"` filtrada pelo usuário autenticado, com busca por nome ou `SKU` (acionável pela tecla `Enter` e botão `"Limpar"`), paginação fixa de `10` itens por página e estados vazios contextuais (`"Você ainda não possui anúncios na sua lista."` com botão para explorar o catálogo, ou `"Nenhum anúncio encontrado com essa busca."` com botão `"Limpar"`). | Must | Dado um usuário com `14` produtos salvos em `"Meus Anúncios"`, ao acessar a página visualiza `10` itens na página `1` e `4` itens na página `2`; ao pesquisar termo sem correspondência, visualiza `"Nenhum anúncio encontrado com essa busca."` e o botão `"Limpar"`. | 🟢 |
| RF-03 | O sistema deve exibir, em cada card de produto com variações (no Catálogo e em `"Meus Anúncios"`), o botão alternável `"Ver variações"` que expande e recolhe sem recarregar a página uma tabela interna com as colunas `Variação`, `SKU` e `Estoque` (quantidade numérica, `"Sim"` ou `"Esgotado"` em destaque visual vermelho). | Must | Dado um produto com `3` variações onde uma delas possui saldo `0`, quando o usuário aciona `"Ver variações"`, a tabela expande exibindo as `3` linhas com seus `SKU`s e destacando `"Esgotado"` em vermelho na variante sem estoque. | 🟢 |
| RF-04 | O sistema deve exigir confirmação explícita via modal `RemoverAnuncio` antes de remover um produto de `"Meus Anúncios"`, atualizando a lista em tela e retornando automaticamente para a página `N - 1` caso o último item restante da página `N` (`N > 1`) seja removido. | Must | Dado um usuário na página `2` com `1` único item restante, quando aciona remover e confirma no modal `RemoverAnuncio`, o item é excluído da lista pessoal e a interface exibe automaticamente a página `1`. | 🟢 |
| RF-05 | O sistema deve aplicar trava contra duplo clique em todos os botões de ação assíncrona e aberturas de modais no Catálogo e em `"Meus Anúncios"`, exibindo estado `"Aguarde..."` e desabilitando simultaneamente botões de remover, criar anúncio, buscar, limpar e alternar favorito até a conclusão ou cancelamento da ação. | Should | Dado um clique em `"Remover"`, `"Adicionar aos anúncios"` ou `"Criar Anúncio"` enquanto uma requisição está em andamento, os botões permanecem desabilitados com rótulo `"Aguarde..."` impedindo submissões duplicadas. | 🟢 |
| RF-06 | O sistema deve modelar o Catálogo de Fabricantes em base de dados própria com suporte completo a atributos opcionais por produto (descrição, galeria de imagens de referência no prefixo `dropshipping/`, marca, `NCM`, peso, `Altura Embalagem (cm)`, `Largura Embalagem (cm)`, `Comprimento Embalagem (cm)`) e variações com `SKU`, preço de custo e saldo de estoque individuais. | Must | Dado o cadastro/carga de um produto de fabricante com descrição, marca, `NCM`, dimensões de embalagem, imagens no prefixo `dropshipping/` e `2` variações com `SKU`s e custos próprios, todos os dados ficam persistidos e disponíveis para consulta no Catálogo e herança em Anúncios. | 🟢 |
| RF-07 | O sistema deve disponibilizar nos cards de `"Meus Anúncios"` exclusivamente a ação `"Criar Anúncio"` (além de `"Ver variações"` e `"Remover"`, **sem** botão de criação direta de pedido), direcionando para `Gerenciamento > Anúncios` com o produto pré-selecionado, e habilitar o seletor de produtos de Dropshipping em `Gerenciamento > Anúncios` alimentando `dropshipping_product_ids` com preço de custo do fabricante, seleção de variações (com preço de venda e estoque individuais ou em kit) e regra de herança editável `1` produto vs. `> 1` produtos (mantendo a galeria de até `8` imagens do Anúncio separada). | Must | Dado um item salvo em `"Meus Anúncios"`, quando o usuário clica em `"Criar Anúncio"` ou abre o seletor de Dropshipping em `Gerenciamento > Anúncios`, o produto aparece disponível sem duplicação em Produtos Próprios, preenche o campo de dropshipping do Anúncio com custo do fabricante e aplica herança editável de marca/`NCM`/peso/dimensões/descrição quando `1` produto (ou soma de custos quando kit `> 1` produtos), sem exibir opção `"Criar Pedido"` na página de Dropshipping. | 🟢 |
| RF-08 | O sistema deve preparar o contrato e a estrutura de fronteira do **Registro Interno de pedidos ao fabricante** (incluindo referência ao produto/variação de dropshipping, validação de trava `CompletarPerfil` e exigência de assinatura `ACTIVE`, validação atômica de estoque, resumo copiável/envio via aplicativo de mensagens e gancho de despacho) para ser exposto no fluxo **`Vendas > Meus Pedidos`** (`005-sales-abc-orders`), garantindo que nenhuma criação de pedido ocorra diretamente a partir da tela do produto de Dropshipping. | Must | Dado o módulo Dropshipping entregue, a tela do catálogo e de `"Meus Anúncios"` não exibe fluxo direto de criação de pedido ao fabricante, enquanto a especificação e os contratos de vínculo de produto/variação de dropshipping ficam prontos para consumo pelo fluxo `Vendas > Meus Pedidos`. | 🟢 |

## 6. Requisitos Não Funcionais

| Tipo | Requisito | Evidência ou justificativa | Confidência |
|------|-----------|----------------------------|-------------|
| Desempenho | A busca e paginação em `"Meus Anúncios"` e no Catálogo de Fabricantes devem responder no `P95` (Percentil 95) em menos de `300 ms` via `API` (Application Programming Interface — Interface de Programação de Aplicações) ou em menos de `100 ms` na filtragem em memória após carga inicial. | `_reversa_sdd/sdd/dropshipping-catalog.md#7-requisitos-não-funcionais` (`RNF-01`). | 🟡 |
| Disponibilidade e Confiabilidade | O módulo deve manter disponibilidade mínima de `99,5%`, executar gravações transacionais ao salvar/remover favoritos e vincular itens de dropshipping em Anúncios e respeitar timeout máximo de `10 s` em futuros adaptadores externos de catálogo sem gravar estado inconsistente em falhas de rede. | `_reversa_sdd/sdd/dropshipping-catalog.md#7-requisitos-não-funcionais` (`RNF-02`) e `#11-edge-cases-e-tratamento-de-erros` (`EC-03`, `EC-05`). | 🟡 |
| Segurança e Privacidade | Todas as rotas de `"Meus Anúncios"` e vínculos em Anúncios exigem sessão autenticada e validação estrita de propriedade por usuário; imagens do catálogo de Dropshipping ficam segregadas no prefixo `dropshipping/` no provedor de armazenamento de objetos com validação contra `SSRF` (Server-Side Request Forgery — Falsificação de Requisição do Lado do Servidor) e suporte futuro a migração de provedor de armazenamento; dados pessoais e regras de `LGPD` (Lei Geral de Proteção de Dados) são preservados. | `_reversa_sdd/sdd/dropshipping-catalog.md#12-segurança-e-privacidade`, `_reversa_sdd/addenda/003-product-listing-management.md` e sessão `2026-12-16`. | 🟢 |
| Usabilidade e PWA | As telas do módulo Dropshipping (`/dropshipping`) e o modal `RemoverAnuncio`, bem como o seletor de Dropshipping em `Gerenciamento > Anúncios`, devem operar sem quebra de layout entre `360 px` e `1440 px` (pixels), adaptando cards e mantendo a tabela expansível de variações legível em dispositivos móveis. | `_reversa_sdd/sdd/dropshipping-catalog.md#7-requisitos-não-funcionais` (`RNF-04`) e `#8-design-e-interface`. | 🟡 |
| Observabilidade | O sistema deve registrar trilha de auditoria contendo usuário, timestamp e resumo sem dados sensíveis para eventos de adição/remoção em `"Meus Anúncios"` e vínculo de itens de dropshipping na criação/edição de Anúncios. | `_reversa_sdd/sdd/dropshipping-catalog.md#12-segurança-e-privacidade` e `_reversa_sdd/addenda/003-product-listing-management.md`. | 🟡 |

## 7. Critérios de Aceitação

```gherkin
Cenário: Exploração do Catálogo próprio, imagens isoladas, adição em "Meus Anúncios", busca, paginação e sanfona de variações (RF-01, RF-02, RF-03, RF-05, RF-06)
  Dado que Arthur está autenticado (mesmo em modo DEMO) no milhaum na tela Dropshipping
  Quando ele clica em "Adicionar aos anúncios" em um produto do Catálogo de Fabricantes (com mídia no prefixo dropshipping/ e 3 variações, uma delas com estoque 0) e acessa "Meus Anúncios" com 14 itens salvos
  Então o item aparece salvo apenas na sua conta, a listagem exibe 10 itens na página 1 e 4 itens na página 2, e ao clicar em "Ver variações" a tabela expande exibindo Variação, SKU e Estoque com "Esgotado" em vermelho para a variante sem saldo
  E durante a requisição assíncrona os botões exibem "Aguarde..." bloqueando duplo clique
  Mas quando Arthur pesquisa um termo sem correspondência em "Meus Anúncios"
  Então o sistema exibe "Nenhum anúncio encontrado com essa busca." com botão "Limpar"

Cenário: Estado vazio inicial de "Meus Anúncios" (RF-02)
  Dado que Arthur ainda não adicionou nenhum item em "Meus Anúncios"
  Quando ele acessa a aba "Meus Anúncios"
  Então o sistema exibe a mensagem "Você ainda não possui anúncios na sua lista." com botão direto para explorar o Catálogo de Fabricantes

Cenário: Remoção segura com modal e recálculo automático de página (RF-04, RF-05)
  Dado que Arthur está na página 2 de "Meus Anúncios" visualizando apenas 1 item restante
  Quando ele aciona remover e confirma a exclusão no modal RemoverAnuncio
  Então o item sai de "Meus Anúncios" preservando Anúncios já montados e a tela retorna automaticamente para a página 1
  Mas quando Arthur cancela ou fecha o modal RemoverAnuncio sem confirmar
  Então o item permanece na página 2 e todos os botões são destravados

Cenário: Ação exclusiva "Criar Anúncio" em Dropshipping e integração com Gerenciamento > Anúncios (RF-07, RF-08)
  Dado que Arthur salvou um produto de Dropshipping com marca, NCM, peso, dimensões de embalagem e variações em "Meus Anúncios"
  Quando ele visualiza o card em "Meus Anúncios" ou no Catálogo
  Então não há botão para criar pedido ao fabricante diretamente nessa página, estando disponível a ação "Criar Anúncio"
  E ao clicar em "Criar Anúncio" (ou abrir o seletor de Dropshipping em Gerenciamento > Anúncios)
  Então o produto de Dropshipping é vinculado ao Anúncio via estrutura de produtos de dropshipping sem duplicar em Produtos Próprios, herdando de forma editável descrição, marca, NCM, peso e dimensões quando houver 1 único produto (mantendo a galeria de até 8 imagens do Anúncio separada)
  Mas quando Arthur seleciona mais de 1 produto no mesmo Anúncio (kit)
  Então o sistema soma o custo dos itens vinculados e libera marca, NCM, peso e dimensões para preenchimento direto no Anúncio

Cenário: Falha de rede ao alternar favorito em "Meus Anúncios" (RF-01, RF-05)
  Dado que ocorre erro de rede ou sessão expirada quando Arthur clica em "Adicionar aos anúncios" ou "Remover dos anúncios"
  Quando a requisição falha no servidor
  Então o sistema reverte o estado visual do botão, destrava a interface e exibe mensagem clara de erro sem corromper a lista em memória
```

## 8. Prioridade MoSCoW

| Item | MoSCoW | Justificativa |
|------|--------|---------------|
| RF-01 (Catálogo de Fabricantes em base própria com alternância para `"Meus Anúncios"`) | Must | Porta de entrada para o lojista descobrir produtos, imagens e custos dos fabricantes. |
| RF-02 (`"Meus Anúncios"` isolado por usuário com busca e paginação de `10` itens) | Must | Superfície diária de trabalho do vendedor para gerir sua curadoria pessoal. |
| RF-03 (Tabela expansível `"Ver variações"` com `SKU` e estoque em tempo real) | Must | Evita venda de cor/tamanho esgotado antes da criação e ativação de Anúncios. |
| RF-04 (Modal `RemoverAnuncio` e ajuste automático de paginação) | Must | Garante exclusão segura sem perda acidental nem tela vazia em página inválida. |
| RF-06 (Modelo completo do catálogo em base própria com pasta `dropshipping/` no armazenamento) | Must | Elimina dependência de sistema externo e prepara migração das mídias e dados de catálogo. |
| RF-07 (Atalho `"Criar Anúncio"` sem pedido direto em Dropshipping + seletor e herança em `Gerenciamento > Anúncios`) | Must | Conecta diretamente o módulo Dropshipping à entrega `003` respeitando o fluxo definido pelo usuário. |
| RF-08 (Contrato e fronteira para Registro Interno de pedidos ao fabricante em `Vendas > Meus Pedidos`) | Must | Preserva rastreabilidade e contrato para o próximo módulo `005-sales-abc-orders` sem expor pedido direto no Dropshipping. |
| RF-05 (Proteção de interface contra duplo clique `"Aguarde..."`) | Should | Previne submissões concorrentes acidentais e melhora confiabilidade em uso móvel. |
| RNF Segurança/Privacidade, Disponibilidade/Confiabilidade e Desempenho | Must | Protege isolamento por usuário, mídias no armazenamento dedicado e resposta rápida. |
| RNF Usabilidade/PWA e Observabilidade | Should | Garante legibilidade de `360 px` a `1440 px` e trilha auditável. |

## 9. Esclarecimentos

### Sessão 2026-12-16

- **Q:** Origem e manutenção do Catálogo de Fabricantes (`OQ-01`): de onde virão os produtos, variações e estoques dos fabricantes no módulo Dropshipping, considerando os `1,4 GB` de imagens atualmente hospedados no WIX?
  **R:** Opção `1a` — Base própria no PostgreSQL do milhaum, iniciando o MVP com armazenamento de imagens no Vercel Blob (já integrado no projeto) em pasta/prefixo separado dos produtos internos (`dropshipping/`), mantendo o contrato desacoplado para migração futura para Cloudflare R2 ao escalar.
- **Q:** Integração entre `"Meus Anúncios"` e `Gerenciamento > Anúncios` (`RF-08`): como um produto do Catálogo de Fabricantes deve entrar na criação de Anúncios?
  **R:** Opção `2a` — Usar a estrutura `dropshipping_product_ids` já preparada na entrega `003`: habilitar o seletor de Dropshipping dentro de `Gerenciamento > Anúncios` (puxando itens de `"Meus Anúncios"` e do catálogo, com preço de custo do fabricante) e adicionar botão atalho `"Criar Anúncio"` em `"Meus Anúncios"` levando direto para o formulário de Anúncio pré-selecionado, sem duplicar em Produtos Próprios.
- **Q:** Herança de atributos e variações do fabricante no Anúncio quando houver `1` único produto de Dropshipping:
  **R:** Opção `3a` — Pacote completo opcional no catálogo do fabricante (descrição, marca, `NCM`, peso, dimensões de embalagem `Altura/Largura/Comprimento Embalagem (cm)`, galeria de imagens de referência e variações com `SKU`/custo/estoque do fabricante), aplicando a mesma regra da `003`: `1` produto herda editável (com galeria de até `8` imagens do Anúncio sempre separada/editável) e `> 1` produtos (kit) soma os custos e libera edição.
- **Q:** Canal de envio e acompanhamento de `Criar Pedido` ao fabricante (`OQ-02`): como ocorre a criação e o envio do pedido ao fabricante?
  **R:** Opção `4e` — Diferente do projeto antigo de Dropshipping (referência), no novo sistema o usuário só tem a opção de `"Criar Anúncio"` com o produto (não consegue mais gerar pedido diretamente da página do produto de Dropshipping). O restante do fluxo passa a ser o Registro Interno em **`Vendas > Meus Pedidos`**, incluído como requisito do sistema (a ser concretizado na superfície de Vendas em `005-sales-abc-orders`).
- **Q:** Regime de acesso `DEMO` vs. `ACTIVE` no módulo Dropshipping:
  **R:** Opção `5a` — Usuários em modo `DEMO` podem explorar o Catálogo de Fabricantes, salvar/remover itens em `"Meus Anúncios"` e montar Anúncios internos; a exigência de assinatura ativa (`ACTIVE`) junto à trava `CompletarPerfil` aplica-se às ações reais em marketplaces e à criação de pedidos ao fabricante no fluxo `Vendas > Meus Pedidos`.

## 10. Lacunas

Nenhuma lacuna em aberto (todas as dúvidas da versão inicial foram esclarecidas na sessão `2026-12-16`).

## 11. Histórico de alterações

| Data | Alteração | Autor |
|------|-----------|-------|
| 2026-12-16 | Versão inicial gerada por `/reversa-requirements` | reversa |
| 2026-12-16 | Esclarecimento das 5 questões via `/reversa-clarify` (base própria + pasta `dropshipping`, vínculo direto com `003` + herança completa `3a`, remoção de pedido direto na página de Dropshipping realocando Registro Interno para `Vendas > Meus Pedidos`, e regra `DEMO` vs. `ACTIVE`) e encerramento completo das lacunas | reversa |
