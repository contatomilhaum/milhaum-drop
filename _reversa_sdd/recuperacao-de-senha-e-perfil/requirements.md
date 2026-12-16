# Recuperação de Senha e Perfil

> Especificação executável gerada pelo Redator (`/reversa`, nível `essencial`). Foca no **QUE** a unit `recuperacao-de-senha-e-perfil` entrega.

## Visão Geral
Gerencia a recuperação de senha por e-mail com token de uso único e cotas anti-abuso, além do preenchimento e validação do perfil cadastral completo (CPF, telefone, data de nascimento e endereço) e checagem de assinatura ativa (`RF-09`).

## Responsabilidades
- Receber solicitação de recuperação de senha sem vazar existência do e-mail (`POST /api/auth/forgot-password`). 🟢
- Proteger envio de e-mails de reset com cooldown (60s) e limite de janela (3 solicitações/60 min). 🟢
- Validar e consumir token de uso único (TTL 30 min), atualizar `passwordHash` e revogar todas as sessões ativas do usuário (`POST /api/auth/reset-password`). 🟢
- Exibir completude cadastral e permitir consulta e atualização integral do perfil (`GET /api/profile/completeness`, `GET/PUT /api/profile`). 🟢
- Fornecer trava operacional `assertActiveSubscription` para recursos restritos a assinantes `ACTIVE`. 🟢

## Regras de Negócio
- **Anti-enumeração no reset:** `requestReset` sempre retorna HTTP 200 com mensagem genérica, independentemente de o e-mail existir no banco (`password-reset.service.ts:88-91`). 🟢
- **Contas Google-only:** Caso o usuário não possua `passwordHash`, `requestReset` envia e-mail orientando o uso do login Google e nunca emite token; `confirmReset` rejeita com HTTP 400 `GOOGLE_ONLY_ACCOUNT` (`password-reset.service.ts:44-58,117-124`). 🟢
- **Cota de redefinição:** `consumePasswordResetQuota` bloqueia requisições em menos de 60 segundos (`429 PASSWORD_RESET_COOLDOWN`) e após 3 envios em 60 minutos (`429 PASSWORD_RESET_QUOTA_EXCEEDED`) (`rate-limit.service.ts:106-157`). 🟢
- **Token de uso único e revogação global:** Tokens expiram em 30 minutos (`RESET_TOKEN_TTL_MS`), são consumidos atomicamente e revogam todas as sessões do usuário após redefinição (`password-reset.service.ts:103-143`). 🟢
- **Validação cadastral e unicidade de CPF:** CPF deve passar pelos dígitos verificadores (`isValidCpf`), ser único no sistema (`409` em conflito), CEP deve ter 8 dígitos, telefone 10–13 dígitos, UF 2 letras e data de nascimento > 1900 e anterior ao dia UTC atual; salvar marca `profileCompleted = true` (`validators.ts`, `profile.service.ts`). 🟢

## Requisitos Funcionais

| ID | Requisito | Prioridade | Critério de Aceite |
|----|-----------|-----------|-------------------|
| RF-01 | Solicitação de redefinição de senha | Must | Aplica cota por `emailHash`, envia e-mail via `EmailSender` com `idempotencyKey` e retorna resposta genérica |
| RF-02 | Confirmação de nova senha com token opaco | Must | Valida expiração/uso, grava novo hash `scrypt` e invalida todas as sessões anteriores |
| RF-03 | Consulta de completude do perfil | Should | Retorna `profileCompleted`, lista `missingFields` e `accessTier` |
| RF-04 | Leitura e atualização de perfil cadastral | Must | Valida CPF/telefone/nascimento/endereço via Zod, impede CPF duplicado e atualiza `profileCompleted = true` |

## Requisitos Não Funcionais

| Tipo | Requisito inferido | Evidência no código | Confiança |
|------|--------------------|---------------------|-----------|
| Segurança | Token de reset armazenado apenas como `SHA-256`, TTL 30 min e uso único atômico | `src/modules/auth/password-reset.service.ts:18,59-67,127-141` | 🟢 |
| Segurança | Revogação total de sessões ao alterar senha | `src/modules/auth/password-reset.service.ts:143` | 🟢 |
| Disponibilidade / Anti-abuso | Cooldown de 60s e máximo 3 envios por hora com `Retry-After` | `src/modules/auth/rate-limit.service.ts:9-140` | 🟢 |
| Confiabilidade | Chave de idempotência por minuto (`pw-reset-<userId>-<min>`) nos envios via Resend | `src/modules/auth/password-reset.service.ts:41,77` | 🟢 |

## Critérios de Aceitação

```gherkin
Dado um usuário com senha local solicitando recuperação pela primeira vez
Quando enviar POST /api/auth/forgot-password com e-mail válido
Então um token SHA-256 de 30 minutos é salvo, um e-mail com /recuperar-senha?token=... é disparado e a API retorna HTTP 200 genérico

Dado um segundo pedido de reset para o mesmo e-mail em menos de 60 segundos
Quando enviar POST /api/auth/forgot-password
Então a API retorna HTTP 429 PASSWORD_RESET_COOLDOWN com Retry-After

Dado um token já utilizado ou com expiresAt vencido
Quando enviar POST /api/auth/reset-password
Então a API rejeita com HTTP 410 TOKEN_INVALID_OR_EXPIRED

Dado um usuário autenticado enviando CPF já cadastrado por outra conta
Quando enviar PUT /api/profile
Então a operação é recusada com HTTP 409 sem alterar os dados do usuário
```

## Prioridade (MoSCoW)

| Requisito | MoSCoW | Justificativa |
|-----------|--------|---------------|
| Solicitação e confirmação de reset com revogação de sessões (RF-01, RF-02) | Must | Fluxo crítico de recuperação de conta e segurança pós-comprometimento |
| Atualização e validação de CPF/endereço no perfil (RF-04) | Must | Pré-requisito cadastral e integridade única por CPF |
| Indicador de completude no shell (RF-03) | Should | Usabilidade para lembrar usuário de completar o perfil |

## Rastreabilidade de Código

| Arquivo | Função / Classe | Cobertura |
|---------|-----------------|-----------|
| `src/modules/auth/password-reset.service.ts` | `PasswordResetService` | 🟢 |
| `src/modules/auth/profile.service.ts` | `ProfileService`, `toProfileDetailDto`, `toPublicUserDto` | 🟢 |
| `src/modules/auth/rate-limit.service.ts` | `RateLimitService.consumePasswordResetQuota` | 🟢 |
| `src/modules/auth/validators.ts` | `isValidCpf`, `isValidZip`, `isValidPhone`, `parseBirthDate`, `getMissingProfileFields`, `updateProfileSchema` | 🟢 |
| `src/lib/email/resend.ts` | `ResendEmailSender` | 🟢 |
