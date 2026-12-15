# Contribuir

Obrigado pelo interesse no projeto. Este repositório é um projeto de portefólio
e a fonte de verdade para a demo pública; contribuições são bem-vindas.

## Fluxo sugerido

1. Abre um issue a descrever o problema ou a ideia antes de alterações grandes.
2. Faz fork e cria um branch a partir de `main` (`feat/...`, `fix/...`,
   `docs/...`).
3. Instala dependências com `npm ci` e configura `.env.local` a partir de
   `.env.example` (nunca commitar `.env.local`).
4. Garante que passam antes de abrir o PR:

   ```bash
   npm run lint
   npm test
   npm run build
   npm run db:migrations:check
   ```

5. Se alterares a base de dados, cria uma nova migration em
   `supabase/migrations/` com o próximo número (`002_...sql`); não edites a
   `001_schema.sql` depois de publicada. Se aplicares alterações de schema à
   demo, documenta no PR.
6. Mantém o seed e os testes com dados fictícios — nunca incluir nomes de
   pessoas reais, datas de nascimento reais, fotos reais ou segredos.

## Commits e PR

- Mensagens claras e em português ou inglês, consistentes com o histórico.
- Um PR por tema, com descrição do que mudou e como foi testado.
- O CI (`lint`, testes, build) tem de passar.
