# Recuperação de Senha e Perfil — Tarefas de Implementação

> Especificação executável gerada pelo Redator (`/reversa`, nível `essencial`).

## Pré-requisitos
- [ ] Tabelas `users`, `password_reset_tokens`, `password_reset_quotas` e `auth_audit_logs` disponíveis no schema Prisma
- [ ] `APP_URL`, `RESEND_API_KEY` e `EMAIL_FROM` documentados em `.env.example` / `src/lib/env.ts`

## Tarefas

- [ ] T-01, Implementar validadores brasileiros (`isValidCpf`, `isValidZip`, `isValidPhone`, `parseBirthDate`, `getMissingProfileFields`) e schemas Zod
  - Origem no legado: `src/modules/auth/validators.ts:8-180`
  - Critério de pronto: CPF rejeita dígitos repetidos e verifica os dois dígitos verificadores; nascimento exige formato ISO e idade válida (> 1900 e < hoje UTC)
  - Confiança: 🟢

- [ ] T-02, Implementar cota de redefinição de senha (`consumePasswordResetQuota`) no `RateLimitService`
  - Origem no legado: `src/modules/auth/rate-limit.service.ts:106-157`
  - Critério de pronto: Cooldown de 60s e limite de 3 solicitações/hora por `emailHash` com retorno 429 + `Retry-After`
  - Confiança: 🟢

- [ ] T-03, Implementar `PasswordResetService` (`requestReset` e `confirmReset`) + integração `ResendEmailSender`
  - Origem no legado: `src/modules/auth/password-reset.service.ts:20-154`
  - Critério de pronto: Resposta genérica anti-enumeração, tratamento Google-only, consumo atômico em 30 min e limpeza de todas as sessões
  - Confiança: 🟢

- [ ] T-04, Implementar `ProfileService` (`getCompleteness`, `getProfile`, `updateProfile`, `assertActiveSubscription`)
  - Origem no legado: `src/modules/auth/profile.service.ts:1-164`
  - Critério de pronto: Impede CPF duplicado (409), define `profileCompleted = true` e bloqueia `DEMO` quando exigida assinatura ativa
  - Confiança: 🟢

- [ ] T-05, Expor Route Handlers `/api/auth/{forgot-password,reset-password}` e `/api/profile{/completeness}` + páginas `/recuperar-senha` e `/perfil`
  - Origem no legado: `src/app/api/auth/forgot-password/route.ts`, `reset-password/route.ts`, `src/app/api/profile/*`
  - Critério de pronto: Contratos HTTP retornam códigos 200/400/401/409/410/429 conforme `toErrorResponse`
  - Confiança: 🟢

## Tarefas de Teste
- [ ] TT-01, Happy path de solicitação e confirmação de redefinição revogando sessões existentes
- [ ] TT-02, Cota de 60s e 3 pedidos/hora retornando 429 e conta Google-only recebendo aviso sem token
- [ ] TT-03, Atualização completa de perfil zerando `missingFields` e bloqueio de CPF duplicado (409)

## Ordem Sugerida
1. T-01 e T-02 criam validações e controle de cota.
2. T-03 e T-04 implementam serviços de reset e perfil.
3. T-05 conecta endpoints HTTP e telas UI.

## Lacunas Pendentes (🔴)
- Fluxo de checkout/assinatura responsável por promover `User.accessTier` de `DEMO` para `ACTIVE`.
