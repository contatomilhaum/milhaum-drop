# Adendo de Entrega: Autenticação, Cadastro de Usuário e Perfil PWA

> Identificador: `001-user-authentication`
> Data: `2026-12-14T13:57:00-03:00`
> Cenário: `greenfield`

## Vigência

Vigente desde 2026-12-14.

Superado pela re-extração de 2026-12-16.

## Resumo da entrega

Foi entregue o módulo inicial de entrada, controle de acesso em modo demonstração (`DEMO` vs. `ACTIVE`) e gestão de identidade do **milhaum** em aplicação Web Responsiva e PWA (Next.js App Router + TypeScript + Tailwind CSS + PostgreSQL/Prisma ORM + Resend). A entrega cobre cadastro mínimo por e-mail/senha, login social exclusivo via Google OAuth 2.0 (PKCE + vinculação por e-mail verificado), sessão persistente deslizante de 30 dias em cookie `HttpOnly`, proteção contra força bruta, redefinição de senha com limites anti-abuso e orientação para contas Google-only, além da trava cadastral `CompletarPerfilModal` (CPF, telefone, data de nascimento e endereço completo com CEP). Todas as **33 ações** previstas em `actions.md` foram concluídas e registradas em `progress.jsonl`.

## Impacto por artefato da extração

| Artefato | Seção | Tipo de impacto | Delta |
|---|---|---|---|
| `_reversa_sdd/prd.md` | `#4-escopo-in` | `componente-novo` | Aplicação Web Responsiva + PWA inicializada em Next.js App Router + PostgreSQL/Prisma, implementando autenticação, painel base e manifesto PWA (`RF-01`, `RF-02`, `RF-03`, `RF-08`). |
| `_reversa_sdd/prd.md` | `#6-restrições` | `componente-novo` | Stack técnica concretizada (`Next.js + TypeScript + PostgreSQL + Prisma + Resend + Vercel`), substituindo o `[INDEFINIDO]` do PRD para este módulo, com anonimização de IP e proteção de PII sob LGPD. |
| `_reversa_sdd/sdd/user-authentication.md` | `#6-requisitos-funcionais` | `componente-novo` | Implementados `RF-01` a `RF-08` mais `RF-09` (acesso inicial em modo demonstração `DEMO`, exigindo assinatura `ACTIVE` para operações reais), com sessão deslizante de 30 dias, rate limit 5 falhas/15 min e cota de recuperação 3/60 min + cooldown 60 s. |
| `_reversa_sdd/sdd/user-authentication.md` | `#9-modelo-de-dados` | `componente-novo` | Schema PostgreSQL criado via Prisma (`users`, `sessions`, `password_reset_tokens`, `rate_limit_buckets`, `password_reset_quotas`, `auth_audit_logs`), expandindo o rascunho da spec com `access_tier`, endereço estruturado completo, `phone` e `birth_date` obrigatórios na trava `CompletarPerfil`. |
| `_reversa_sdd/sdd/user-authentication.md` | `#14-open-questions` | `componente-novo` | Questões `OQ-01` e `OQ-02` resolvidas em `/reversa-clarify` e materializadas em código: trava exige CPF + telefone + endereço completo + data de nascimento; pós-cadastro entra em modo demonstração (`DEMO`). |

## Regras sob vigilância

- `W001`, `W002`, `W003`, `W004`, `W005`, `W006`, `W007` *(observações greenfield sem peso de regressão até futura re-extração `/reversa`)* — detalhes em `_reversa_forward/001-user-authentication/regression-watch.md`.

## Fontes

- `_reversa_forward/001-user-authentication/legacy-impact.md`
- `_reversa_forward/001-user-authentication/regression-watch.md`
- `_reversa_forward/001-user-authentication/requirements.md`
- `_reversa_forward/001-user-authentication/progress.jsonl`
