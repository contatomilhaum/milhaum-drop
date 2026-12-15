# Onboarding de Teste: Conexões de Marketplaces (Contas e OAuth)

> Identificador: `002-marketplace-connections`
> Data: `2026-12-14`
> Público-alvo: Pessoa desenvolvedora ou QA testando a feature pela primeira vez após `/reversa-coding`.

## 1. Pré-requisitos do ambiente

1. Base da entrega `001-user-authentication` configurada (`DATABASE_URL`, `SESSION_SECRET`, `APP_URL`, dependências instaladas).
2. Acrescentar ao `.env` na raiz do projeto:
   - `MARKETPLACE_ENCRYPTION_KEY="<64 caracteres hex (32 bytes) para AES-256-GCM>"` *(opcional em dev/test: possui fallback seguro apenas fora de produção)*
   - Feature flags dos canais:
     - `ENABLE_ML="true"` (ou `"false"`)
     - `ENABLE_SHOPEE="true"` (ou `"false"`)
     - `ENABLE_TIKTOK_SHOP="true"` (ou `"false"`)
   - Credenciais oficiais dos canais habilitados:
     - Mercado Livre: `ML_CLIENT_ID`, `ML_CLIENT_SECRET` (Redirect URI: `${APP_URL}/api/marketplaces/mercado-livre/callback`)
     - Shopee: `SHOPEE_PARTNER_ID`, `SHOPEE_PARTNER_KEY` (Redirect URI: `${APP_URL}/api/marketplaces/shopee/callback`)
     - TikTok Shop: `TIKTOK_SHOP_APP_KEY`, `TIKTOK_SHOP_APP_SECRET` (Redirect URI: `${APP_URL}/api/marketplaces/tiktok-shop/callback`)

## 2. Aplicar migração, rodar testes e subir aplicação

```powershell
# 1. Aplicar a migração 0002_marketplace_connections no PostgreSQL
npx.cmd prisma migrate deploy

# 2. Gerar client Prisma atualizado
npx.cmd prisma generate

# 3. Validar tipagem, suíte completa de testes e build
npm.cmd run typecheck
npm.cmd test
npm.cmd run build

# 4. Iniciar servidor local
npm.cmd run dev
```

## 3. Roteiro de verificação funcional (passo a passo)

1. **Bloqueio em modo demonstração (`DEMO` vs. `ACTIVE`, `RF-01`, `RN-03`):**
   - Faça login com um usuário recém-cadastrado (`accessTier = DEMO`).
   - Acesse `/configuracoes/marketplaces` pelo menu lateral (`Marketplaces`) ou pelo card do painel.
   - Confirme o estado vazio com os três cards de canais (Mercado Livre, Shopee, TikTok Shop) e o aviso de modo demonstração.
   - Tente clicar em **"Conectar"**: o sistema deve bloquear a abertura do OAuth exibindo mensagem clara exigindo assinatura ativa.
2. **Conexão OAuth oficial (usuário `ACTIVE`, `RF-01`, `RF-02`, `RF-06`):**
   - Promova o usuário de teste para `access_tier = 'ACTIVE'` no banco (ex.: via Prisma Studio ou SQL no Neon) para simular assinatura ativa.
   - Em `/configuracoes/marketplaces`, clique em **"Conectar"** em um canal habilitado e com credenciais configuradas.
   - Conclua a autorização no marketplace (ou valide o comportamento de retorno/cancelamento).
   - Confirme o retorno para `/configuracoes/marketplaces` com toast de sucesso, conta listada como `Ativa`, `last_sync_at` inicialmente em branco ("Aguardando módulos de sincronização") e nenhum token exposto no DevTools/Network.
3. **Múltiplas contas e apelido (`RF-03`, `RF-07`):**
   - Conecte uma segunda conta no mesmo marketplace (com `external_seller_id` distinto).
   - Edite o apelido de uma das contas e limpe o apelido da outra: verifique nos seletores globais (`MarketplaceFilterBar`) que a primeira exibe o apelido e a segunda exibe o nome oficial da loja.
4. **Cancelamento e erro de `state` (`RF-02`, `RF-08`):**
   - Inicie a conexão e negue a permissão no marketplace (ou acesse o callback com `state` inválido): o sistema redireciona com banner de aviso claro sem criar registro.
5. **Reconexão e banner global `REAUTH_REQUIRED` (`RF-04`):**
   - Simule em teste ou banco uma conta com status `REAUTH_REQUIRED`: confirme o banner global de alerta no topo do `AppShell` visível em `/` e `/perfil`, e use o botão **"Reconectar"** para restaurar a conta sem duplicar o vínculo.
6. **Desconexão preservando histórico (`RF-05`):**
   - Clique em **"Desconectar"** em uma conta ativa, confirme no modal de confirmação e valide que o status muda para `Desconectada` e os campos de tokens no banco são limpos (`NULL`).
7. **Responsividade PWA (`RF-08`):**
   - Valide `/configuracoes/marketplaces` nas larguras `360px` (mobile) e `1440px` (desktop), verificando ausência de overflow horizontal e bloqueio de duplo clique durante requisições.

## 4. Validação executada na entrega

- **Migração `0002_marketplace_connections`:** aplicada no PostgreSQL **Neon** (`neondb`) com `npx.cmd prisma migrate deploy` e confirmada com `npx.cmd prisma migrate status` (`Database schema is up to date!`).
- **Verificações após última edição de código:**
  - `npm.cmd run typecheck` → **0 erros**
  - `npm.cmd test` → **10/10 arquivos, 30/30 testes passando** (incluindo 5 novas suítes para criptografia AES-256-GCM, adaptadores ML/Shopee/TikTok + resiliência, fluxo OAuth + `DEMO` vs `ACTIVE` + `RN-06`, renovação *single-flight* + `REAUTH_REQUIRED` + desconexão, e contratos de DTO/sanitização)
  - `npm.cmd run build` → **21/21 rotas compiladas com sucesso** (incluindo `/configuracoes/marketplaces` e `/api/marketplaces/*`)
