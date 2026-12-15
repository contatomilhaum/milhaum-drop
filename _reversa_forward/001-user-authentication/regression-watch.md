# Regression Watch: Autenticação, Cadastro de Usuário e Perfil PWA

> Identificador: `001-user-authentication`
> Data: `2026-12-14`
> Cenário: Greenfield (`prd.md` + `_reversa_sdd/sdd/user-authentication.md`; sem código legado pré-existente)

## 1. Watch principal (Regras 🟢 confirmadas do legado)

> Vazio — não há regras 🟢 extraídas de código pré-existente nesta rodada greenfield.

| ID | Origem (arquivo, seção) | Regra esperada após mudança | Tipo de verificação | Sinal de violação |
|----|-------------------------|-----------------------------|---------------------|-------------------|

## 2. Observações (sem peso de regressão até futura extração `/reversa`)

> Os itens abaixo refletem requisitos originados da spec SDD (🟡) e dos esclarecimentos desta rodada. Ganharão peso de regressão quando uma extração `/reversa` futura os confirmar como 🟢 sobre o código-fonte.

| ID | Origem (arquivo, seção) | Regra observada | Tipo de verificação | Sinal de violação |
|---|---|---|---|---|
| W001 | `_reversa_sdd/sdd/user-authentication.md#61` (RF-01) | Cadastro inicial aceita nome, e-mail inédito e senha >= 8 caracteres, iniciando com `cpf = null`, `profileCompleted = false` e `accessTier = DEMO`. | `presença` | Exigência de CPF ou assinatura no formulário inicial de cadastro. |
| W002 | `_reversa_sdd/sdd/user-authentication.md#61` (RF-02, RN-03) | Login social aceita exclusivamente Google OAuth 2.0 (PKCE + `state`), vincula por `email_verified` sem duplicar usuário e não cria usuário parcial em falha/timeout (10 s). | `presença` | Outro provedor social adicionado ou usuário parcial persistido após cancelamento. |
| W003 | `_reversa_forward/001-user-authentication/requirements.md#5` (RF-03) | Sessão opaca em cookie `HttpOnly` com validade deslizante de 30 dias no PWA e bloqueio de 15 min após 5 falhas em 15 min. | `presença` | Token salvo em `localStorage` ou ausência de rate limit de 5 tentativas. |
| W004 | `_reversa_forward/001-user-authentication/requirements.md#5` (RF-04) | Recuperação de senha com link único de 30 min, teto 3/60 min, cooldown 60 s e orientação via e-mail sem criar senha local para contas Google-only. | `presença` | Criação de `passwordHash` para conta Google-only no fluxo de esqueci a senha. |
| W005 | `_reversa_forward/001-user-authentication/requirements.md#5` (RF-05, RF-06) | Trava `CompletarPerfil` exige CPF válido e único (módulo 11), telefone, data de nascimento e endereço completo com CEP, expondo `/api/profile/completeness`. | `presença` | Liberação de `profileCompleted = true` apenas com CPF sem os demais campos obrigatórios. |
| W006 | `_reversa_sdd/sdd/user-authentication.md#61` (RF-07) | Logout remove sessão do banco e limpa cookie `milhaum_session`, redirecionando rotas privadas para `/login`. | `presença` | Rota privada acessível ou sessão válida no banco após `POST /api/auth/logout`. |
| W007 | `_reversa_forward/001-user-authentication/requirements.md#5` (RF-09) | Usuários novos iniciam com `accessTier = DEMO` e `assertActiveSubscription` bloqueia operações reais até ativação da assinatura. | `presença` | Conexão de loja ou operação real permitida com `accessTier = DEMO`. |

## 3. Histórico de re-extrações

> Vazio — será preenchido quando `/reversa` for executado sobre o código implementado.

## 4. Arquivadas

> Vazio.
