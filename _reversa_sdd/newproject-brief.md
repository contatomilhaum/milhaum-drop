# Brief inicial, /reversa-new

> Selo 🟡 PLANEJADO. Documento de entrada do time Code New Project Agents.

**Data:** 2026-12-14T10:55:00-03:00
**Usuário:** Henrique

## Ideia original
Estamos desenvolvendo um sistema online (web/mobile) para gerenciamento de vendas pela internet e marketplaces (copiar referência da URL: https://gestorseller.com.br/). Nosso objetivo para o MVP é criar 4 módulos, 3 deles são apresentados na imagem: "Vendas" (com Curva ABC), "Analitico" (com Dashboard) e "Gerenciamento" (com Anúncios e cadastro manual de Produtos); e 1 deles é apresentado no Handoff chamado "Dropshipping". O usuário utilizará nosso sistema para gerenciar suas lojas virtuais, no caso ele poderá vender seus produtos próprios através do cadastro manual de produtos ou poderá escolher um de nossos produtos disponíveis no catálogo virtual de "Dropshipping" vendendo direto de nossos fabricantes.

## Referências de entrada

### 1. Referência visual e funcional — Gestor Seller (9 telas + `https://gestorseller.com.br/`)
- **Módulo Vendas:**
  - Listagem de pedidos com filtros avançados, seletor de período, loja/marketplace e conta; cards com status, data/hora, modalidade logística (ex.: FBA), marketplace/conta, item (imagem, título, SKU externo), QTD, Total, Preço Unit., Líquido do Marketplace, Imposto, Custo do Produto, Custo Extra, Lucro e Margem (%).
  - Expansão do pedido com Data de criação, Data de aprovação, ID do pedido, identificador externo (ex.: ASIN) e demonstrativo financeiro (`Total dos Itens`, `Comissão`, `Taxa FBA`, `Imposto`, `Custo dos produtos`, `+ Adicionar custo eventual`, `Lucro do pedido`).
  - **Curva ABC:** 4 cards resumo (Curva A, B, C, Z) com Unidades Vendidas, Produtos diferentes, Faturamento, Lucro Bruto (%) e Lucro Pós Ads (%); tabela ranqueada por produto com Unidades Vendidas, Fat. Total, Lucro, Lucro Pós Ads, MPA (%) e badge de Curva.
- **Módulo Analítico:**
  - **Dashboard:** filtros de período, loja e conta; 4 KPIs principais (Faturamento, Líq. do Marketplace, Lucro Bruto, Margem %) e gráfico temporal "Resumo de Receitas" com tooltip (Faturamento, Líq. do Marketplace, Lucro, Ticket Médio, Vendas, Unidades Vendidas).
  - **Desempenho Por Anúncio / Vendas Por Anúncios:** busca, paginação, filtros de loja/conta e tabela por SKU/título/conta com vendas em 30, 60, 90 e 120 dias.
  - **Produtos Internos:** busca, exportação por planilha, filtros e tabela analítica com Custo Unitário Médio, Preço Médio, Unidades Vendidas Totais, Total Faturado, Representatividade (%), Lucro, Margem (%), Custo Ads, Lucro Pós Ads e MPA (%).
  - **Resumo (Financeiro/Analítico):** visão comparativa mensal por marketplace (ex.: Mercado Livre, Shopee) com Faturamento, Líq. do Marketplace, Lucro Bruto, Margem, Custo de ads, Lucro Bruto pós ads e MPA.
- **Módulo Gerenciamento:**
  - **Produtos Internos:** busca, paginação, importação por planilha, criação manual (`+ Novo Produto`), listagem com SKU Interno, Imagem, Título, Preço de Custo, Custo Extra e Marketplaces Associados, com ações de associar anúncios, editar e excluir.
  - **Associações de Anúncios (Amazon, Mercado Livre, Shopee):** modal "Associar anúncios" dividindo "Anúncios Não Associados" e "Anúncios Associados" por marketplace (ex.: SKU, ASIN, Meli ID).

### 2. Referência de Dropshipping — `handoff.md` ("Meus Anúncios" e Fluxo de Vendas)
- Fonte: `c:\Users\hstrg\.gemini\antigravity\brain\68bf8a5d-61ab-4a3d-ac84-09837780a605\milhaum_lite\handoff.md` (implementação prévia em Wix Velo).
- **Catálogo virtual de fabricantes:** produtos e inventário por variante/SKU (`StoreCatalog/Products`, `StoreCatalog/Inventory`) com preço, mídia, opções de variação e status/quantidade de estoque.
- **Meus Anúncios (seleção do lojista):** lista de produtos do catálogo de dropshipping favoritados/selecionados pelo usuário (`MeusAnuncios`), com busca por nome, paginação (10 itens/página), estado vazio contextual e remoção com confirmação.
- **Sanfona de variações:** tabela expansível no card exibindo variação, SKU da variante e estoque (numérico, "Sim" ou "Esgotado").
- **Trava de perfil/CPF e criação de pedido ao fabricante:** validação de dados cadastrais (CPF preenchido no perfil/CRM) antes de abrir o fluxo de criação de pedido com produto pré-selecionado, além de opção de envio via WhatsApp com resumo de variação, SKU e quantidade e travas de UX contra duplo clique.

---
Gerado por /reversa-new em 2026-12-14T10:55:00-03:00
