# Roadmap: Autenticação, Cadastro de Usuário e Perfil PWA

> Identificador: `001-user-authentication`
> Data: `2026-12-14`
> Requirements: `_reversa_forward/001-user-authentication/requirements.md`
> Confidência: 🟢 CONFIRMADO, 🟡 INFERIDO, 🔴 LACUNA

## 1. Resumo da abordagem

A feature `001-user-authentication` inaugura a base da aplicação **milhaum** utilizando **Next.js (App Router) + TypeScript + Tailwind CSS** com suporte a **PWA (Progressive Web App)**, persistência em **PostgreSQL via Prisma ORM**, envio transacional via **API da Resend** e deploy alvo em **Vercel**. Para permitir evolução incremental sem reescrita após o MVP, toda a lógica de autenticação, validação de CPF, controle de acesso (`DEMO` vs. `ACTIVE`) e rate limit será isolada em serviços de domínio puros (`src/modules/auth/`), mantendo as rotas e componentes do Next.js como camada fina de entrega. O login social será integrado diretamente ao Google OAuth 2.0 (PKCE + `state` assinado), a sessão será mantida por token opaco em cookie `HttpOnly` com janela deslizante de 30 dias no banco, e o modal reutilizável `CompletarPerfil` garantirá a trava tardia de dados completos sem perder o contexto da operação.

## 2. Princípios aplicados

> Nota: O projeto ainda não possui o arquivo `.reversa/principles.md` cadastrado. Aplicam-se as diretrizes de escopo e não-destrutividade definidas em `_reversa_sdd/` e `AGENTS.md`.

| Princípio | Como a feature se relaciona | Status |
|-----------|------------------------------|--------|
| Desacoplamento de domínio para evolução pós-MVP | Serviços de autenticação e repositórios isolados de Server Actions / Route Handlers do Next.js. | respeita |
| Proteção de dados sensíveis (LGPD) | Senhas nunca retornam em API; tokens/sessões armazenados por hash; CPF/endereço/nascimento isolados por `user_id` da sessão. | respeita |
| Fricção zero na entrada e trava tardia (`CompletarPerfil`) | Cadastro inicial com nome, e-mail e senha (ou Google), entrando em modo demonstração e exigindo dados completos apenas em operações formais. | respeita |

## 3. Decisões técnicas

| ID | Decisão | Justificativa | Alternativas descartadas | Confidência |
|----|---------|---------------|--------------------------|-------------|
| D-01 | Adotar **Next.js (App Router) + TypeScript + Tailwind CSS + PWA** como stack Web Responsiva e mobile | Unifica front-end, BFF/API e manifesto PWA em um único repositório TypeScript com deploy direto na Vercel e menor atrito para o MVP. | React Vite + Fastify/NestJS; React Vite + FastAPI; Django + HTMX | 🟢 |
| D-02 | Isolar regras em camadas (`src/app/` → `src/modules/auth/` → `src/lib/db/`) | Permite extrair workers ou API separada após o MVP sem reescrever regras de domínio nem UI. | Lógica de banco e regra diretamente em Server Components / `route.ts` | 🟢 |
| D-03 | Persistência em **PostgreSQL com Prisma ORM** e migrações via Prisma Migrate | Banco relacional robusto com tipagem forte, suporte nativo a índices únicos nullable e evolução contínua pós-MVP. | SQLite; Supabase Auth gerenciado; Drizzle ORM | 🟢 |
| D-04 | Sessão por **token opaco armazenado como hash SHA-256** na tabela `Session` com cookie `HttpOnly; Secure; SameSite=Lax` e renovação deslizante de 30 dias | Permite revogação imediata no logout (RF-07), rotação/expiração deslizante de 30 dias (RF-03) e consulta rápida (< 400 ms) sem depender de Redis nesta fase. | JWT stateless sem revogação imediata; localStorage token | 🟢 |
| D-05 | Hashing de senha com **Argon2id** (ou fallback compatível `scrypt` nativo do Node.js caso runtime serverless restrinja nativos) | Resistente a força bruta por GPU/ASIC, atendendo `_reversa_sdd/sdd/user-authentication.md#7-requisitos-não-funcionais`. | SHA-256 simples; MD5; texto plano | 🟡 |
| D-06 | Fluxo **Google OAuth 2.0 Authorization Code + PKCE** implementado via endpoints oficiais do Google com timeout de 10 s | Evita lock-in e opacidade de bibliotecas pesadas de auth, garante controle total sobre vinculação por `email_verified` e bloqueio de senha local para contas Google-only. | NextAuth/Auth.js com adapters rígidos; múltiplos provedores sociais | 🟢 |
| D-07 | Envio transacional via **API HTTP da Resend** (timeout de 10 s) para redefinição de senha e aviso Google-only | Entrega simples via HTTPS em ambiente serverless, sem necessidade de servidor SMTP persistente. | Nodemailer + SMTP tradicional; fila de e-mail dedicada no MVP | 🟢 |
| D-08 | Controle de força bruta (5 falhas/15 min -> bloqueio 15 min) e cota de recuperação (3/60 min, cooldown 60 s) persistidos no PostgreSQL | Funciona de forma consistente entre múltiplas instâncias serverless na Vercel sem custo adicional de Redis no MVP. | Rate limit apenas em memória (falha em serverless); Redis obrigatório no MVP | 🟡 |
| D-09 | Campo `access_tier` (`DEMO` \| `ACTIVE`) no `User` + guard centralizado `assertActiveSubscription` | Materializa o modo demonstração pós-cadastro permitindo navegação imediata e bloqueio consistente em conexões/publicações futuras. | Bloqueio total pós-cadastro; feature flags apenas no front-end | 🟢 |

## 4. Premissas

> Todas as 4 dúvidas levantadas nos requisitos foram esclarecidas em `/reversa-clarify` (sessão `2026-12-14`), não restando `[DÚVIDA]` aberta.

| Premissa | Origem (`requirements.md` seção) | Risco se errada |
|----------|----------------------------------|-----------------|
| Nenhuma premissa aberta originada de `[DÚVIDA]` | `## 10. Lacunas` (zerada) | n/a |
| Credenciais de ambiente (`DATABASE_URL`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `RESEND_API_KEY`, `SESSION_SECRET`) serão fornecidas antes dos testes integrados em produção/homologação (com adaptador mock/local em desenvolvimento). | Dependência operacional (externa ao documento) | Atraso nos testes ponta a ponta reais com Google e Resend; mitigado com modo de desenvolvimento/mocks testáveis. |

## 5. Delta arquitetural

> Projeto greenfield ancorado nas especificações de `_reversa_sdd/sdd/user-authentication.md` e `_reversa_sdd/prd.md` (não há `_reversa_sdd/architecture.md` legado).

| Componente | Arquivo de origem no legado | Tipo de mudança | Resumo |
|---|---|---|---|
| Fundação Web/PWA (`milhaum-web`) | `_reversa_sdd/prd.md#4-escopo-in` | componente-novo | Estrutura inicial Next.js App Router + TypeScript + Tailwind + manifesto PWA (`manifest.ts`) e Service Worker básico. |
| Domínio `user-authentication` | `_reversa_sdd/sdd/user-authentication.md#6-requisitos-funcionais` | componente-novo | Serviços de cadastro, login, sessão deslizante, Google OAuth, recuperação com cooldown, validação de perfil e auditoria. |
| Contratos HTTP de Auth e Perfil | `_reversa_sdd/sdd/user-authentication.md#61-requisitos-principais` | contrato-novo | Route Handlers `/api/auth/*` e `/api/profile*` com validação de entrada, cookies `HttpOnly` e códigos de status consistentes. |
| Interface de Entrada, Perfil e `CompletarPerfil` | `_reversa_sdd/sdd/user-authentication.md#8-design-e-interface` | componente-novo | Telas `/login`, `/cadastro`, `/recuperar-senha`, `/perfil`, banner de modo demonstração e modal reutilizável `CompletarPerfil`. |
| Persistência e Migração Inicial | `_reversa_sdd/sdd/user-authentication.md#9-modelo-de-dados` | componente-novo | Schema Prisma PostgreSQL com `User`, `Session`, `PasswordResetToken`, rate limit e `AuthAuditLog`. |

## 6. Delta no modelo de dados

- **Resumo das mudanças:** Criação inicial do modelo relacional em PostgreSQL (`User`, `Session`, `PasswordResetToken`, `RateLimitBucket`, `PasswordResetQuota` e `AuthAuditLog`), expandindo a spec original de `user-authentication.md` com `access_tier` (`DEMO` | `ACTIVE`), endereço estruturado completo com CEP, `phone` e `birth_date` obrigatórios na trava `CompletarPerfil`, e suporte a sessão deslizante de 30 dias e auditoria LGPD.
- **Detalhe completo em:** `_reversa_forward/001-user-authentication/data-delta.md`

## 7. Delta de contratos externos

| Contrato | Tipo | Arquivo de detalhe |
|---|---|---|
| Endpoints internos de Autenticação, Sessão e Perfil (`/api/auth/*`, `/api/profile/*`) | HTTP (REST JSON + Cookie) | `_reversa_forward/001-user-authentication/interfaces/auth-http-api.md` |
| Integração Google OAuth 2.0 e API Transacional Resend | HTTP externo (OAuth2 / REST) | `_reversa_forward/001-user-authentication/interfaces/google-oauth-and-email.md` |

## 8. Plano de migração

> Projeto greenfield: trata-se do bootstrap inicial do banco e da aplicação (sem dados prévios para migrar).

1. Inicializar projeto Next.js (App Router, TypeScript, Tailwind CSS), configurar Prisma ORM apontando para PostgreSQL (`DATABASE_URL`) e habilitar configurações de manifesto PWA.
2. Criar o schema Prisma inicial e executar a primeira migração (`prisma migrate dev --name init_user_authentication`) gerando todas as tabelas e índices únicos.
3. Configurar variáveis de ambiente obrigatórias (`DATABASE_URL`, `SESSION_SECRET`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `RESEND_API_KEY`, `EMAIL_FROM`, `APP_URL`) e validar fallback seguro local para desenvolvimento sem chaves reais.

## 9. Riscos e mitigações

| Risco | Impacto | Probabilidade | Mitigação |
|---|---|---|---|
| Escrita fora das pastas do Reversa bloqueada pela política padrão | alto | alta | Solicitar ao usuário a liberação explícita de `.reversa/reversa-config.json` (`allowLegacyEdits: true` e `allowedPaths`) antes de iniciar `/reversa-coding`. |
| Timeout ou indisponibilidade do Google OAuth / Resend em rede instável | médio | média | Aplicar `AbortController` com timeout estrito de 10 s, transação atômica evitando usuário parcial e mensagens neutras/claras com fallback para e-mail/senha. |
| Exposição acidental de PII (CPF, endereço, data de nascimento) em logs ou respostas | alto | baixa | Serializadores explícitos de resposta (DTOs sem `password_hash`), mascaramento/exclusão de PII no `AuthAuditLog` e anonimização de IP. |
| Acoplamento das regras de negócio ao Next.js dificultando evolução futura | médio | média | Manter toda lógica de domínio e acesso Prisma fora de `src/app/`, concentrada em `src/modules/auth/` com testes unitários independentes de HTTP. |
| Falha no fluxo de bloqueio por força bruta em múltiplas instâncias serverless | médio | média | Persistir contadores e janela temporal em tabela transacional PostgreSQL (`RateLimitBucket` / `PasswordResetQuota`) usando operações atômicas. |

## 10. Critério de pronto

- [ ] Todas as ações do `actions.md` marcadas `[X]`
- [ ] `cross-check.md` (se executado) sem CRITICAL nem HIGH
- [ ] `regression-watch.md` gerado
- [ ] Todos os cenários Gherkin de `_reversa_forward/001-user-authentication/requirements.md` cobertos por testes automatizados (unitários + integração) passando
- [ ] Verificação manual dos fluxos principais em desktop (1440 px) e mobile/PWA (360 px) conforme `onboarding.md`

## 11. Histórico de alterações

| Data | Alteração | Autor |
|---|---|---|
| 2026-12-14 | Versão inicial gerada por `/reversa-plan` (stack Next.js + PostgreSQL + Prisma + Resend + Vercel confirmada) | reversa |
