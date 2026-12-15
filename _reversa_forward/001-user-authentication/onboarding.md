# Onboarding de Teste: Autenticação, Cadastro de Usuário e Perfil PWA

> Identificador: `001-user-authentication`
> Data: `2026-12-14`
> Público-alvo: Pessoa desenvolvedora ou QA testando a feature pela primeira vez após a implementação (`/reversa-coding`).

## 1. Pré-requisitos do ambiente

1. **Node.js 24+** instalado (`node -v`).
2. **PostgreSQL 15+** acessível localmente ou em nuvem (ex.: Supabase, Neon ou PostgreSQL local).
3. Copie `.env.example` para `.env` na raiz do projeto e preencha:
   - `DATABASE_URL="postgresql://..."`
   - `SESSION_SECRET="<string aleatória >= 32 bytes>"`
   - `APP_URL="http://localhost:3000"`
   - `GOOGLE_CLIENT_ID="..."` e `GOOGLE_CLIENT_SECRET="..."` (com redirect URI `http://localhost:3000/api/auth/google/callback`)
   - `RESEND_API_KEY="..."` e `EMAIL_FROM="milhaum <no-reply@seudominio.com>"` *(opcional em dev: sem a chave, o adaptador registra log seguro local de envio)*

## 2. Subir banco, migrações e aplicação

> A migração inicial já foi gerada em `prisma/migrations/0001_init_user_authentication/migration.sql`.

```powershell
# 1. Instalar dependências (caso ainda não instalado)
npm.cmd install

# 2. Aplicar a migração inicial no seu PostgreSQL
npx.cmd prisma migrate deploy

# 3. Validar tipagem TypeScript, suíte de testes e build de produção
npm.cmd run typecheck
npm.cmd test
npm.cmd run build

# 4. Iniciar servidor de desenvolvimento
npm.cmd run dev
```

Acesse `http://localhost:3000` no navegador (ou teste responsividade em DevTools com larguras `360px` e `1440px`).

## 3. Roteiro de verificação funcional (passo a passo)

1. **Cadastro inicial enxuto (RF-01, RF-09):**
   - Acesse `/cadastro`.
   - Informe nome completo, e-mail inédito e senha com 8+ caracteres e clique em **"Criar conta gratuita"**.
   - Verifique que o botão entra em estado de carregamento (`Autenticando...`, bloqueando duplo clique), redireciona para `/` em **modo demonstração** (`accessTier = DEMO`) e grava o cookie `milhaum_session` (`HttpOnly`).
   - Tente cadastrar novamente com o mesmo e-mail: deve exibir erro no campo e-mail (`409`) sem duplicar conta.
2. **Bloqueio de modo demonstração (RF-09):**
   - Em `/`, confirme o banner de modo demonstração e clique em **"Conectar loja"**: deve exibir aviso informando que é necessário ativar uma assinatura.
3. **Login Google OAuth e vinculação (RF-02, RN-03):**
   - Em `/login`, clique em **"Continuar com Google"**.
   - Conclua o consentimento no Google e confirme o login em `/`.
   - Teste cancelar o consentimento no Google: deve voltar para `/login` com aviso claro e sem criar registro parcial no banco.
4. **Bloqueio por força bruta e sessão PWA (RF-03):**
   - Em `/login`, erre a senha 6 vezes seguidas para o mesmo e-mail: na 6ª tentativa deve retornar bloqueio de 15 minutos (`429`) com tempo restante.
   - Em produção (`npm.cmd run start` após `npm.cmd run build`), verifique o manifesto `/manifest.webmanifest` e a opção de instalar o PWA no navegador.
5. **Recuperação de senha com limites e regra Google-only (RF-04):**
   - Acesse `/recuperar-senha` e envie uma solicitação para conta local: confirme retorno neutro na tela.
   - Tente enviar novamente antes de 60 segundos (deve respeitar cooldown) e acima de 3 vezes em 60 minutos (deve bloquear cota).
   - Teste solicitar recuperação para um e-mail cadastrado **apenas via Google**: a tela mantém resposta neutra e o e-mail enviado orienta acessar via "Continuar com Google" sem gerar token de senha.
6. **Trava `CompletarPerfil` e página `/perfil` (RF-05, RF-06):**
   - Em `/`, clique em **"Testar trava de pedido Dropshipping"**: como o perfil está incompleto, abre o modal `CompletarPerfilModal`.
   - Preencha CPF inválido: deve bloquear com erro específico no campo CPF.
   - Preencha CPF válido, telefone, data de nascimento e endereço completo com CEP e salve: atualiza `profileCompleted: true` e retoma o fluxo pendente.
7. **Logout (RF-07):**
   - Clique em **"Sair"** e tente acessar `/perfil` diretamente pela URL: deve redirecionar para `/login`.
