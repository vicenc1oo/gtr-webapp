# GTR WebApp

Aplicação web de gestão da equipa de Trampolins (TR e DMT — Duplo-Mini-Trampolim) do
**Sporting Clube de Portugal**: mapa geral de ginastas, fichas individuais, cálculo de
dificuldade (DD) de séries, catálogos de saltos e séries, progressão de saltos a treinar
e gestão de acessos.

> **Demonstração com dados fictícios.** A aplicação de produção do Sporting Clube de
> Portugal não é pública. Este repositório contém o código-fonte e um ambiente de
> demonstração separado, alimentado apenas com ginastas, resultados e fotografias fictícios.

## Demo

- Aplicação: [gtr-webapp.vercel.app](https://gtr-webapp.vercel.app)
- Email: `admin@demo.pt`
- Palavra-passe: `WebTeste23`

A conta é apenas da demonstração e todos os dados são fictícios. Inclui o catálogo
de séries TR/DMT e uma ficha de ginasta com séries preenchidas para exploração.

## Funcionalidades

- **Autenticação e papéis** com Supabase Auth e RLS:
  - `admin` — gere utilizadores, épocas, catálogos, colunas de PBs e ginastas;
  - `treinador` — edita ginastas, séries, saltos a treinar e personal bests;
  - `ginasta` — vê apenas o próprio perfil, séries, progressão e PBs.
- **Mapa geral** por época, escalão, sexo e divisão, com vista de tabela/cartões,
  pares de sincronizado e URLs legíveis por ginasta (`/ginasta/<slug>`).
- **Ficha individual** do ginasta: séries TR e DMT, elementos, DD, dados de voo
  (TOF/HD), notas, observações e fotografia.
- **Personal bests** no Catálogo Técnico: tabela editável por treinadores,
  colunas extra configuráveis pelos admins, histórico de evolução e edição do
  próprio PB pelo ginasta.
- **Cálculo de dificuldade** para TR e DMT, com catálogo editável de saltos antigos
  sem código FIG reconhecido.
- **Catálogo Técnico** com DD de saltos, séries TR/DMT, saltos a treinar e Personal
  Bests.
- **Transição de épocas**, arquivo de ginastas, transporte de PBs/slugs/histórico e
  auditoria de alterações de papéis.
- **CI** com lint, testes unitários e build.

## Stack

- React 19 + Vite + JavaScript + Tailwind CSS v4
- Supabase (Postgres, Auth, RLS, Storage privado)
- Vitest + Testing Library (SSR) para testes
- GitHub Actions (CI e backup opcional)
- Vercel / qualquer host estático

## Estrutura

```
src/
  components/     componentes de UI (fichas, catálogos, séries, ginastas)
  context/        autenticação e estado global dos dados
  hooks/          lógica reutilizável de páginas e editores
  lib/            regras de negócio (DD TR/DMT, escalões, séries, exportação)
  lib/data/       camada de acesso ao Supabase
  pages/          páginas da aplicação
  data/           tabelas de nomes, dificuldades e dados de elite (fictícios)
supabase/
  migrations/001_schema.sql  schema completo (tabelas, RLS, funções, storage)
  migrations/002_seguranca_e_integridade.sql  segurança e integridade
  migrations/003_competition_pbs.sql  PBs de competição (TR/DMT) e versões de séries
  migrations/004_competition_pb_history.sql  histórico dos PBs de competição
  seed.sql                   dados fictícios para a demo
scripts/          verificação de migrations, testes da base de dados e teste de RLS
tests/            testes unitários
docs/             templates de email do Supabase Auth
```

## Começar localmente

Requisitos: Node.js 20+ e um projeto Supabase (o plano gratuito chega para a demo).

```bash
git clone https://github.com/<teu-utilizador>/gtr-webapp.git
cd gtr-webapp
npm ci
cp .env.example .env.local   # preencher com a URL e a publishable key do teu projeto
npm run dev
```

### Configurar o Supabase

1. Criar um projeto novo (por exemplo `gtr-webapp-demo`).
2. **SQL Editor**: executar `supabase/migrations/001_schema.sql`, depois
   `supabase/migrations/002_seguranca_e_integridade.sql`,
   `supabase/migrations/003_competition_pbs.sql`,
   `supabase/migrations/004_competition_pb_history.sql` e por fim
   `supabase/seed.sql` (só em desenvolvimento/demo). A `002`, `003` e `004` registam-se em
   `gtr_migrations.applied` e não fazem nada se já estiverem aplicadas. Em alternativa, com a CLI:
   `supabase db push` e `supabase db reset`.
3. **Authentication → Providers → Email**: ativar Email; desativar
   *Allow new users to sign up* e manter *Confirm email* ativo.
4. **Authentication → URL Configuration**: definir a Site URL e os redirects
   (`https://<dominio-demo>/**`, `http://localhost:5173/**` e as rotas
   `/update-password` correspondentes).
5. **Authentication → Email Templates**: em *Invite user* e *Reset password*, usar
   links com `token_hash` para a rota `/update-password`. Exemplos completos em
   [`docs/email-templates.md`](docs/email-templates.md).
6. **Authentication → Users**: criar as contas de demonstração e promover a conta
   admin no SQL Editor:

   ```sql
   insert into public.app_roles (user_id, role)
   select id, 'admin' from auth.users where lower(email) = lower('admin@demo.pt')
   on conflict (user_id) do update set role = excluded.role;
   ```

   As restantes contas (`treinador@demo.pt`, `ginasta@demo.pt`) entram como
   `ginasta`; o admin altera os papéis e associa o ginasta em `/conta →
   Utilizadores e papéis`.

7. **Storage**: o bucket privado `athlete-photos` é criado pela migration, com as
   políticas de acesso incluídas.

### Variáveis de ambiente

| Variável | Onde | Descrição |
| --- | --- | --- |
| `VITE_SUPABASE_URL` | `.env.local` / Vercel | URL do projeto Supabase |
| `VITE_SUPABASE_PUBLISHABLE_KEY` (ou `VITE_SUPABASE_ANON_KEY`) | `.env.local` / Vercel | Chave pública do projeto (protegida por RLS) |

Nunca colocar a `service_role`/secret key no frontend nem no repositório.

## Scripts

```bash
npm run dev                  # servidor de desenvolvimento
npm run build                # build de produção
npm test                     # testes unitários (Vitest)
npm run lint                 # ESLint
npm run db:migrations:check  # confirma a sequência de migrations
npm run db:test              # migrations e testes de acesso numa base Postgres vazia (requer DB_URL)
npm run db:rls:test          # testes de RLS contra um projeto de desenvolvimento
```

`npm run db:test` usa `DB_URL` (por exemplo `postgresql://postgres:postgres@localhost:5432/postgres`,
numa base vazia), constrói a base com os stubs do Supabase e as migrations e corre
`scripts/db/rls-tests.sql` numa transação revertida.

O teste de RLS (`scripts/test-rls.mjs`) requer `SUPABASE_URL`, `SUPABASE_ANON_KEY`,
`ADMIN_EMAIL`/`ADMIN_PASSWORD` e `GINASTA_EMAIL`/`GINASTA_PASSWORD`, e deve correr
apenas contra a demo.

## CI, workflows e secrets

- `.github/workflows/test.yml` corre em cada push/PR: `npm ci`, lint, testes e build,
  e um job de base de dados (Postgres 17) que corre `scripts/db/test-db.sh`.
  Não precisa de secrets.
- `.github/workflows/backup.yml` é um **esqueleto opcional** de backup diário da base
  de dados para Cloudflare R2 (e cópia das fotografias do bucket). Só corre por
  `workflow_dispatch`; se os secrets não estiverem definidos, os passos terminam sem
  erro. Para ativar o agendamento, descomentar o bloco `schedule`.

Secrets opcionais para o backup (em Settings → Secrets and variables → Actions):
`SUPABASE_DB_URL`, `SUPABASE_URL`, `SUPABASE_SECRET_KEY`, `R2_ACCOUNT_ID`,
`R2_BUCKET`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`. Em produção deve usar-se
um projeto/ambiente separado e credenciais próprias.

## Licença

[MIT](LICENSE).
