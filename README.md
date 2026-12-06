# XadrezMineiros

Gerenciador de torneios de xadrez: o organizador cria torneios suíços ou de pontos corridos, inscreve jogadores, lança resultados e acompanha a classificação; os jogadores criam conta, se inscrevem e veem rodadas e classificação em páginas públicas.

Stack: Next.js 16, React 19, Prisma 7 + MySQL 8.4, Better Auth (e-mail/senha e Google), Tailwind 4.

## Requisitos

- Node 24
- Docker (para o MySQL local)

## Rodando localmente

```bash
git clone <url-do-repositorio> && cd XadrezMineiros
npm ci
cp .env.example .env        # depois preencha o .env (veja abaixo)
docker compose up -d        # MySQL na porta 3307 (cria também o banco xadrez_test)
npx prisma migrate deploy
npm run criar-admin -- --email voce@exemplo.com --senha 'SenhaForte123' --nome 'Seu Nome'
npm run dev                 # http://localhost:3000
```

No `.env`:

- `DATABASE_URL` e `DATABASE_URL_TEST` já vêm corretos para o Docker do projeto.
- `BETTER_AUTH_SECRET`: um segredo aleatório (por exemplo `openssl rand -base64 32`). **Obrigatório em produção.**
- `BETTER_AUTH_URL`: `http://localhost:3000`. O servidor de dev precisa rodar nessa porta, senão o login falha com "Invalid origin".
- `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET`: opcionais (sem eles o botão do Google não aparece).
- `SMTP_*`: opcionais. Sem SMTP, os links de redefinição de senha são impressos no console do servidor em desenvolvimento.

`docker/init.sql` só roda quando o volume do MySQL é criado pela primeira vez; se o volume já existia, crie o banco `xadrez_test` manualmente.

## Credenciais do Google

1. Acesse o [Google Cloud Console](https://console.cloud.google.com/), crie ou escolha um projeto.
2. Em **APIs e serviços > Tela de permissão OAuth**, configure o app (tipo externo, e-mail de suporte, escopos `email` e `profile`).
3. Em **Credenciais > Criar credenciais > ID do cliente OAuth**, escolha **Aplicativo da Web**.
4. Em **URIs de redirecionamento autorizados** adicione:
   - desenvolvimento: `http://localhost:3000/api/auth/callback/google`
   - produção: `https://xadrez.proximoturno.com.br/api/auth/callback/google`
5. Copie o ID e o segredo do cliente para `GOOGLE_CLIENT_ID` e `GOOGLE_CLIENT_SECRET`.

## Testes

```bash
npm test            # unitários (sem banco)
npm run test:int    # integração, contra o MySQL de teste (xadrez_test)
npm run test:e2e    # Playwright: faz o build e sobe o app na porta 3100
```

Na primeira vez no e2e: `npx playwright install chromium`.

Os testes de integração e o e2e **compartilham o banco `xadrez_test`** (ambos apagam os dados): rode um de cada vez, nunca em paralelo.

## Regras do suíço

O número de rodadas de um torneio suíço deve ser no máximo o número de jogadores ativos menos 2 (por exemplo, 4 jogadores permitem até 2 rodadas). Acima disso o emparceiramento trava; use pontos corridos ou reduza as rodadas.
