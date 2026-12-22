# Requirements: Venda Manual por Variação e PIX/Documentos no Pedido ao Fabricante

> Identificador: `007-sales-manual-variants-and-supplier-pix`
> Data: `2026-12-16`
> Pasta da extração reversa: `_reversa_sdd/`
> Confidência: 🟢 CONFIRMADO, 🟡 INFERIDO, 🔴 LACUNA / DÚVIDA

## 1. Resumo executivo

Esta entrega corrige o cálculo da venda manual para anúncios com múltiplas variações e amplia o fluxo de despacho ao fabricante de dropshipping no **milhaum**. Em `"Efetuar venda manual"`, anúncios unitários com mais de uma variação passam a exigir seleção explícita da(s) variação(ões) vendida(s) e da quantidade de cada item (evitando somar o custo de todas as variações). Em `"Criar pedido ao fabricante"`, o sistema gera QR Code PIX a partir de uma tabela referencial de chaves por marca do produto e disponibiliza upload de comprovantes de pagamento e etiqueta de despacho (`PDF`, `PNG`, `JPG` ou `WebP`), além da opção `"Desejo enviar documentos pelo WhatsApp"` e envio posterior de documentos em `/vendas`.

## 2. Contexto a partir do legado

| Fonte | Trecho relevante | Confidência |
|---|---|---|
| `_reversa_sdd/addenda/006-sales-abc-orders.md#resumo-da-entrega` | Entrega `006` introduziu `"Efetuar venda manual"` para anúncios `NOT_CONNECTED` e `SupplierOrderService` em `/vendas`. | 🟢 |
| `_reversa_sdd/code-analysis.md#23-módulo-management-srcmodulesmanagement` | Anúncios não-kit com variações armazenam `1` `CatalogListingItem` por variação selecionada. | 🟢 |

## 3. Personas e cenários de uso

| Persona | Objetivo | Cenário-chave |
|---|---|---|
| **Arthur — Novo empreendedor digital** | Testar toda a jornada de venda manual com variações corretas, pagar o fabricante via PIX sem taxas na plataforma e anexar comprovantes/etiqueta (ou combinar via WhatsApp). | Arthur registra venda manual selecionando apenas a(s) variação(ões) vendida(s) e quantidade; em `/vendas`, abre `"Criar pedido ao fabricante"`, lê o QR Code PIX da marca do produto, anexa o comprovante (ou marca envio pelo WhatsApp) e envia a etiqueta na hora ou depois. |

## 4. Regras de negócio novas ou alteradas

1. **RN-01:** Seleção explícita de variações e quantidades na venda manual (`RF-01`): anúncios unitários (`!isKit`) com múltiplas variações exigem seleção de `>= 1` variação e respectiva quantidade (`>= 1`) para compor custo e itens do pedido; anúncios de item único ou kits aceitam quantidade vendida (`>= 1`). 🟢
2. **RN-02:** Tabela referencial de chave PIX por marca do produto de dropshipping (`RF-02`): a geração do payload PIX EMVCo e QR Code busca a chave PIX pela `brand` do `SupplierProduct` (case-insensitive) com fallback padrão, usando o valor `unitCostSnapshot * quantity`. 🟢
3. **RN-03:** Exigência de comprovante de pagamento vs. envio via WhatsApp e etiqueta opcional (`RF-03`): para finalizar `"Criar pedido ao fabricante"`, o vendedor deve anexar ao menos `1` comprovante de pagamento (`PDF`, `PNG`, `JPG` ou `WebP` até `5 MB`) **ou** marcar `"Desejo enviar documentos pelo WhatsApp"`. A etiqueta de despacho é opcional na criação e pode ser enviada/atualizada depois em `/vendas`. 🟢

## 5. Requisitos Funcionais

| ID | Requisito | Prioridade | Critério de aceite | Confidência |
|---|---|---|---|---|
| RF-01 | Seleção de variações e quantidades no formulário `"Efetuar venda manual"` e cálculo restrito aos itens selecionados. | Must | Dado anúncio não-kit com 3 variações de custo R$ 30 cada, ao selecionar apenas 1 variação (qtd 2), o custo do pedido é R$ 60,00 (não R$ 90,00). | 🟢 |
| RF-02 | Tabela referencial `SupplierBrandPixKey` por marca e geração de payload PIX EMV + QR Code no modal `"Criar pedido ao fabricante"` e na tela de documentos. | Must | Dado produto da marca `TermoSul`, o sistema exibe QR Code PIX e Copia e Cola com a chave da marca e valor exato de custo ao fabricante. | 🟢 |
| RF-03 | Upload (`PDF`, `PNG`, `JPG`, `WebP` <= 5 MB) de comprovantes de pagamento (obrigatório salvo WhatsApp marcado) e etiqueta de despacho (opcional, enviável depois em `/vendas`), além de checkbox `"Desejo enviar documentos pelo WhatsApp"`. | Must | Sem comprovante e sem WhatsApp marcado, a criação é bloqueada; com WhatsApp marcado, finaliza sem arquivos; etiqueta pode ser anexada posteriormente em `/vendas`. | 🟢 |

## 6. Requisitos Não Funcionais

| Tipo | Requisito | Evidência ou justificativa | Confidência |
|---|---|---|---|
| Segurança | Validação de magic bytes para `PDF` (`%PDF-`) e imagens (`JPG`, `PNG`, `WebP`) até `5 MB` e isolamento por `userId` nas rotas de documentos. | Extensão de `src/lib/storage/object-storage.ts`. | 🟢 |

## 7. Critérios de Aceitação

```gherkin
Cenário: Venda manual com seleção de variação e quantidade (RF-01)
  Dado um anúncio não conectado com 3 variações
  Quando Arthur seleciona 1 variação com quantidade 2 e informa valor recebido R$ 200,00
  Então apenas a variação selecionada compõe o pedido com custo multiplicado por 2

Cenário: QR Code PIX por marca e exigência de comprovante ou WhatsApp (RF-02, RF-03)
  Dado um item de dropshipping da marca TermoSul em /vendas
  Quando Arthur abre Criar pedido ao fabricante
  Então visualiza o QR Code PIX da marca TermoSul e só finaliza após anexar comprovante ou marcar envio via WhatsApp, podendo anexar a etiqueta depois
```

## 8. Prioridade MoSCoW

| Item | MoSCoW | Justificativa |
|---|---|---|
| RF-01, RF-02, RF-03 | Must | Correções e extensões solicitadas diretamente pelo usuário após teste da entrega `006`. |

## 9. Esclarecimentos

### Sessão 2026-12-16
- **Q:** Origem da chave PIX? **R:** Tabela referencial baseada na marca (`brand`) do produto de dropshipping.
- **Q:** Formatos e obrigatoriedade de documentos? **R:** Aceitar `PDF`, `PNG`, `JPG`, `WebP`; comprovante obrigatório na finalização (salvo checkbox `"Desejo enviar documentos pelo WhatsApp"` marcado); etiqueta opcional podendo ser enviada depois.
- **Q:** Seleção na venda manual multivariação? **R:** Permitir selecionar uma ou mais variações com quantidade por variação (e quantidade para item único/kit) + valor recebido da venda.

## 10. Lacunas

Nenhuma lacuna em aberto.

## 11. Histórico de alterações

| Data | Alteração | Autor |
|---|---|---|
| 2026-12-16 | Versão consolidada após feedback de teste e esclarecimentos (`007`) | reversa |


## Emendas

### E001, 2026-12-22

O que muda: Remove o formulário `"DADOS DE ENTREGA AO DESTINATÁRIO"` da criação do pedido ao fabricante (já que os dados do destinatário vêm na etiqueta de despacho) e, ao finalizar `"Efetuar venda manual"` de anúncio contendo produto de Dropshipping, exibe pergunta imediata na tela oferecendo abrir `"Criar pedido ao fabricante"`.
Motivo: Feedback de teste do usuário solicitando remoção dos campos redundantes de endereço e atalho direto pós-venda manual para produtos Dropshipping.
Arquivos previstos: `src/modules/sales/types.ts`, `src/modules/sales/supplier-order.service.ts`, `src/modules/sales/prisma-sales.repository.ts`, `src/components/sales/SupplierOrderModal.tsx`, `src/components/management/ManualSaleModal.tsx`, `src/components/management/ListingsManagementClient.tsx`
