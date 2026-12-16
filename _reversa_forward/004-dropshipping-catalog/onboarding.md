# Onboarding de Validação: Catálogo de Dropshipping (`004-dropshipping-catalog`)

> Identificador: `004-dropshipping-catalog`
> Data: `2026-12-16`

## 1. Pré-requisitos

1. Banco PostgreSQL (Neon) acessível via `DATABASE_URL` no `.env`.
2. Aplicar todas as migrações até `0006_dropshipping_catalog`:
   ```powershell
   npx.cmd prisma migrate deploy
   npx.cmd prisma migrate status
   ```
3. (Opcional em desenvolvimento / obrigatório em produção para upload direto) `BLOB_READ_WRITE_TOKEN` configurado; em desenvolvimento local sem token, o fallback grava em `public/uploads/dropshipping/`.
4. Iniciar a aplicação:
   ```powershell
   npm.cmd run dev
   ```

## 2. Roteiro de verificação manual passo a passo

### Passo 1: Acesso e Catálogo de Fabricantes (`RF-01`, `RF-03`, `RN-05`)
1. Faça login com um usuário válido (inclusive em modo `DEMO`).
2. Acesse `/dropshipping` pelo menu lateral **Dropshipping**.
3. Caso ainda não tenha salvo nenhum item, valide na aba **"Meus Favoritos"** o estado vazio `"Você ainda não possui produtos em Meus Favoritos."` e clique em **"Explorar Catálogo de Fabricantes"**.
4. Na aba **"Catálogo de Fabricantes"**:
   - Confira imagem, título, nome do fabricante, preço de custo e indicador de estoque agregado.
   - Pesquise por nome ou por `SKU` (inclusive `SKU` de variação) e pressione `Enter`.
   - Clique em **"Ver variações"** em um produto com grade e verifique a tabela interna (`Variação`, `SKU`, `Estoque`), confirmando que itens sem saldo mostram **`"Esgotado"`** em destaque vermelho.
   - Clique no botão de **coração** (contorno vazio → preenchido): observe o estado `"Aguarde..."` (trava anti-duplo clique) e a inclusão do produto em **"Meus Favoritos"**.

### Passo 2: Lista pessoal "Meus Favoritos", paginação e remoção (`RF-02`, `RF-04`, `RF-05`)
1. Volte para a aba **"Meus Favoritos"**.
2. Confirme que não existe botão **"Criar Pedido"** no card (apenas **"Ver variações"**, **"Adicionar aos anúncios"** e o botão de **coração preenchido** para remover dos favoritos).
3. Teste a busca com um termo inexistente (ex.: `XYZ-INEXISTENTE`) e confirme a mensagem `"Nenhum favorito encontrado com essa busca."` + botão **"Limpar"**.
4. Se houver mais de `10` itens salvos, navegue para a página `2`, remova todos os itens da página `2` clicando no coração e confirmando no modal, validando o retorno automático para a página `1`.

### Passo 3: Fluxo "Adicionar aos anúncios" e Integração com Gerenciamento (`RF-07`)
1. Em **"Meus Favoritos"** (ou no Catálogo), clique no botão principal **"Adicionar aos anúncios"** em um produto com atributos completos (marca, `NCM`, peso, dimensões e variações).
2. Confirme o redirecionamento para `/gerenciamento/anuncios?dropshippingProductId=...` com o modal de criação de Anúncio aberto na aba **Dropshipping** e o produto já selecionado:
   - Com **1 único produto** selecionado: valide a herança editável de descrição, marca, `NCM`, peso e dimensões (`Altura/Largura/Comprimento Embalagem (cm)`), e a seleção de variações com preço de venda e estoque individuais.
   - Valide que a galeria de até `8` imagens do Anúncio permanece independente/editável.
   - Adicione um **2º produto** (próprio ou de dropshipping) para formar **Kit**: valide a soma dos custos e a liberação manual dos atributos de embalagem/marca/NCM.
3. Salve o Anúncio e confirme que ele nasce com status **`Não conectado`** e exibe os itens vinculados corretamente na listagem.

## 3. Verificação automatizada

```powershell
npm.cmd run typecheck; if ($LASTEXITCODE -eq 0) { npm.cmd test }; if ($LASTEXITCODE -eq 0) { npm.cmd run build }
```

### Resultados consolidados (2026-12-16)
- `npx.cmd prisma migrate deploy` e `npx.cmd prisma migrate status`: migração `0006_dropshipping_catalog` aplicada com sucesso no PostgreSQL Neon (`Database schema is up to date!`).
- `npm.cmd run typecheck`: aprovado com `0` erros.
- `npm.cmd test`: **18 arquivos, 55 testes aprovados**.
- `npm.cmd run build`: compilação completa de produção Next.js 15 (`✓ Compiled successfully`, 33 páginas geradas).
