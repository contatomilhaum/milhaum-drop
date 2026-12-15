# Investigation: Autenticação, Cadastro de Usuário e Perfil PWA

> Identificador: `001-user-authentication`
> Data: `2026-12-14`
> Roadmap: `_reversa_forward/001-user-authentication/roadmap.md`

## 1. Contexto da pesquisa

Como o **milhaum** é um projeto greenfield em fase MVP (meta de 20 usuários pagantes em 3 meses), a investigação concentrou-se em escolher uma stack produtiva que atenda simultaneamente:
- Experiência Web Responsiva (360 px a 1440 px) e PWA instalável para consultas diárias no celular (`_reversa_sdd/personas.md`).
- Baixa fricção de cadastro e alta segurança para dados sensíveis (CPF, endereço completo, data de nascimento, e-mail, tokens de sessão) sob LGPD (`_reversa_sdd/prd.md#6-restrições`).
- Facilidade de evolução incremental pós-MVP caso os módulos futuros (Marketplaces e Dropshipping) exijam workers assíncronos ou separação de API.

## 2. Alternativas avaliadas

### 2.1 Stack de aplicação (Web + PWA + Backend)

| Opção | Prós | Contras | Decisão |
|---|---|---|---|
| **Next.js (App Router + TypeScript + Tailwind) fullstack** | Único código TypeScript, SSR/RSC + Route Handlers, deploy simples na Vercel, ótima compatibilidade com Prisma e Resend. | Serverless impõe limite de timeout para jobs longos futuros (ex.: sync de marketplaces). | **Escolhida** (mitigado com camadas desacopladas em `src/modules/`). |
| React (Vite) + Fastify/NestJS | API sempre ativa para cron/webhooks futuros. | Dois repositórios/deploys, CORS e maior setup inicial para MVP solo. | Descartada para o MVP; caminho natural de extração futura se necessário. |
| React (Vite) + FastAPI (Python) | Excelente para ciência de dados/planilhas. | Duas linguagens e incompatibilidade natural com Prisma/Drizzle escolhidos para o projeto. | Descartada. |
| Django + HTMX | Admin pronto. | Incompatível com Prisma/Drizzle e Vercel nativo; menos fluido para UI rica interativa estilo Gestor Seller. | Descartada. |

### 2.2 Estratégia de sessão persistente (30 dias deslizantes no PWA)

| Estratégia | Prós | Contras | Decisão |
|---|---|---|---|
| **Token opaco em cookie `HttpOnly` + tabela `Session` no PostgreSQL (hash SHA-256)** | Logout imediato real (RF-07), renovação deslizante controlada no servidor (RF-03), zero exposição de segredos em `localStorage`, resposta típica < 50 ms com índice na PK/hash. | Exige 1 consulta indexada ao banco por requisição autenticada (ou cache leve de curta duração). | **Escolhida**. |
| JWT stateless puro em cookie | Sem consulta ao banco na validação. | Não permite invalidação imediata no logout (RF-07) nem controle preciso de sessão deslizante sem blocklist no banco/Redis. | Descartada. |
| Token no `localStorage` | Fácil leitura no cliente. | Vulnerável a XSS; incompatível com requisito de proteção contra leitura por scripts (`RNF Segurança`). | Descartada. |

### 2.3 Integração Google OAuth 2.0

| Estratégia | Prós | Contras | Decisão |
|---|---|---|---|
| **Cliente OAuth 2.0 enxuto (Authorization Code + PKCE + `state` assinado)** | Controle explícito de timeout (10 s), sem criação de usuário parcial em erro, vinculação controlada apenas quando `email_verified = true`, e regra explícita de bloqueio de senha local para contas Google-only. | Exige implementar ~120 linhas de integração e testes unitários de callback. | **Escolhida** (pode usar `arctic` ou `fetch` nativo com `jose` para validar `id_token`). |
| Auth.js / NextAuth completo | Rápido para casos padrão. | Opinião rígida sobre tabelas e fluxos que costuma conflitar com regras customizadas de `access_tier`, trava de Google-only e rate limit específico. | Descartada. |
| Supabase Auth | Auth gerenciado pronto. | Cria dependência de provedor externo para regras de negócio centrais (`CompletaPerfil`, bloqueio Google-only, auditoria LGPD própria). | Descartada. |

### 2.4 Derivação/Hash de senha

- Em Node.js 24 (ambiente verificado localmente: `v24.15.0`), `node:crypto.scrypt` é nativo, sem dependências C++ que quebrem em builds serverless da Vercel, e oferece resistência forte a força bruta com custo configurável (`N=16384, r=8, p=1`) e sal aleatório de 16 bytes por senha. Alternativamente, `argon2` / `@node-rs/argon2` pode ser usado se empacotado adequadamente para Linux x64 serverless. Vamos adotar **Argon2id via `@node-rs/argon2` ou `node:crypto.scrypt` atrás de uma interface `PasswordHasher`**, evitando acoplamento e garantindo execução limpa tanto em Windows local quanto em Vercel Linux.

## 3. Padrões aplicáveis e regras de domínio verificadas

1. **Validação de CPF (Módulo 11):** Normalização para 11 dígitos numéricos, rejeição imediata de sequências repetidas (`00000000000` .. `99999999999`) e conferência dos dois dígitos verificadores antes da verificação de unicidade no PostgreSQL.
2. **Renovação deslizante de 30 dias:** Para evitar escrita no banco em toda requisição GET paralela de tela, renovar `Session.expires_at = now + 30 dias` quando faltar menos de 29 dias (ou após intervalo mínimo de `last_seen_at > 1 hora`), garantindo janela deslizante de 30 dias sem sobrecarga de escrita no PostgreSQL.
3. **PWA no Next.js App Router:** Uso nativo de `src/app/manifest.ts` + ícones 192x192 e 512x512 + `public/sw.js` mínimo (sem cachear respostas privadas `/api/auth/*` ou `/api/profile*`, evitando vazamento de dados autenticados em cache offline).
4. **Proteção contra dupla submissão:** Bloqueio no botão de UI durante `isSubmitting` + constraint `UNIQUE` no PostgreSQL tratada como erro semântico (409 Conflict no cadastro/CPF).

## 4. Fontes consultadas

- `_reversa_sdd/prd.md` — Restrições Web+PWA, LGPD e escopo MVP.
- `_reversa_sdd/personas.md` — Jornada mobile/desktop de Arthur.
- `_reversa_sdd/sdd/user-authentication.md` — Especificação base do componente.
- `_reversa_forward/001-user-authentication/requirements.md` — Requisitos consolidados após `/reversa-clarify`.
