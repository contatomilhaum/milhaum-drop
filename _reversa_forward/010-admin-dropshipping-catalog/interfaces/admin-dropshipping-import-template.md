# Contrato de Arquivo: Modelo de Importação de Dropshipping (`.xlsx` / `.csv`)

> Identificador: `010-admin-dropshipping-catalog`
> Limite: `5 MB` (`MAX_SPREADSHEET_BYTES`).
> Neutralização: leitura com `sanitizeSpreadsheetTextCell` e geração com `escapeFormulaCellForExport`.

## Colunas do modelo

| Coluna | Obrigatória | Tipo | Descrição |
|--------|-------------|------|-----------|
| `sku_fornecedor` | Sim (produto pai) | texto (`<= 80`) | SKU único do produto pai (`supplierSku`). |
| `sku_pai` | Apenas em variação | texto (`<= 80`) | Quando preenchido, identifica a linha como variação do `sku_fornecedor` correspondente. |
| `fornecedor` | Sim (produto pai) | texto (`<= 150`) | Nome do fornecedor (`supplierName`). |
| `marca` | Não | texto (`<= 120`) | Marca usada para vincular chave PIX (`brand`). |
| `titulo` | Sim | texto (`<= 255`) | Título do produto ou nome da variação (`title`/`variantName`). |
| `descricao` | Não | texto (`<= 5000`) | Descrição do produto pai. |
| `variacao_atributos` | Não | texto | Formato `Cor=Preto\|Tamanho=M` (linhas de variação). |
| `preco_custo` | Sim | decimal `>= 0` | Aceita `.` ou `,` decimal (ex.: `45,90` ou `45.90`). |
| `controlar_estoque` | Não | `SIM`/`NAO` | Padrão `SIM`. |
| `estoque` | Não | inteiro `>= 0` | Quantidade disponível (`0` padrão). |
| `disponibilidade` | Não | `IN_STOCK`/`OUT_OF_STOCK` | Apenas variação (padrão `IN_STOCK`). |
| `ativo` | Não | `SIM`/`NAO` | Padrão `SIM`. |
| `ncm` | Não | texto (`<= 20`) | NCM fiscal. |
| `peso_kg` | Não | decimal `> 0` | Peso em kg. |
| `altura_cm` | Não | decimal `> 0` | Altura da embalagem. |
| `largura_cm` | Não | decimal `> 0` | Largura da embalagem. |
| `comprimento_cm` | Não | decimal `> 0` | Comprimento da embalagem. |
| `imagens_urls` | Não | texto | Até `8` URLs seguras separadas por `\|`. |
