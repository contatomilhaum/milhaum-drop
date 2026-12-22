# Onboarding de Teste: Gestão de Produtos do Dropshipping (Admin)

> Identificador: `010-admin-dropshipping-catalog`
> Data: `2026-12-22`

## Passo 1 — Acessar como `ADMIN`
1. Certifique-se de estar logado com uma conta `ADMIN` (promovida via `npm run admin:promote -- <email>`).
2. Confirme que **Administrador > Produtos do Dropshipping** aparece no menu lateral (e não aparece para usuários `USER`).
3. Abra `/admin/dropshipping` e verifique as 3 abas: **Catálogo**, **Importar planilha** e **Cadastrar fornecedor**.

## Passo 2 — Cadastrar fornecedor e chave PIX
1. Abra a aba **Cadastrar fornecedor**.
2. Cadastre um fornecedor (ex.: `Marca Teste`, chave PIX, nome e cidade do recebedor).
3. Tente cadastrar `marca teste` novamente → esperado: HTTP `409` (`BRAND_KEY_ALREADY_EXISTS`).
4. Confirme que em `admin_audit_logs` existe `ADMIN_SUPPLIER_PIX_CREATED` sem a chave PIX completa no `metadata`.

## Passo 3 — Cadastrar produto, galeria e variações
1. Na aba **Catálogo**, clique em **Novo produto**.
2. Preencha fornecedor/marca, SKU único, título, custo base, faça upload de uma imagem JPG/PNG/WebP (`<= 5 MB`) e adicione 2 variações.
3. Salve → abra `/dropshipping` e confirme que o novo produto aparece imediatamente.
4. Tente cadastrar outro produto com o mesmo SKU (mesmo em minúsculas) → esperado: HTTP `409`.

## Passo 4 — Inativação e exclusão segura
1. No produto recém-criado (0 pedidos, 0 anúncios, 0 favoritos), teste **Inativar** → confirme que some de `/dropshipping` e aparece sob filtro **INATIVOS**.
2. Teste **Excluir** em um produto que possua favorito ou anúncio ou pedido vinculado → esperado: HTTP `409` exibindo as 3 contagens e oferecendo **Inativar produto**.
3. Teste **Excluir** no produto sem vínculos → esperado: remoção concluída e evento em `admin_audit_logs`.

## Passo 5 — Importação em massa
1. Abra a aba **Importar planilha**.
2. Baixe o modelo `.xlsx` ou `.csv`.
3. Envie o arquivo com uma linha nova válida e uma linha com erro → confirme pré-visualização `CRIAR` / `ERRO`.
4. Corrija e confirme a importação → verifique os produtos criados/atualizados no catálogo.
