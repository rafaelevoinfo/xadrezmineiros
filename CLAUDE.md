# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

Gerenciador de torneios de xadrez (suíço e pontos corridos): Next.js 16 (App Router), React 19, Prisma 7 + MySQL, Better Auth, Tailwind 4/shadcn. Código, identificadores e textos da UI em português. Leia `AGENTS.md` antes de mexer em APIs do Next (esta versão tem mudanças incompatíveis).

## Comandos

- `npm run dev` / `build` / `start`; `npm run lint`; `npm run typecheck` (`next typegen && tsc --noEmit`)
- `npm test` — unitários (Vitest, projeto `unit`, sem banco)
- `npm run test:int` — integração (projeto `int`) contra o MySQL de teste `xadrez_test`
- `npm run test:e2e` — Playwright (Chromium): faz build e sobe o app na porta 3100 com o banco de teste
- `npm run criar-admin -- --email … --senha … --nome …` — cria ou promove um admin
- `docker compose up -d` — MySQL 8.4 na porta **3307** do host. `docker/init.sql` cria `xadrez_test` só na primeira criação do volume; se o volume já existia, crie o banco à mão.
- `npx prisma migrate deploy` aplica migrações. **Nunca rode `prisma migrate reset`**: o Prisma 7 o recusa sob agente de IA e a trava não deve ser contornada. Os testes aplicam `migrate deploy` e limpam as tabelas com `limparBanco()` (`tests/suporte/limpar-banco.ts`).
- Int e e2e compartilham `xadrez_test`: nunca rode os dois ao mesmo tempo (o e2e usa `workers: 1`).
- O servidor de dev deve rodar na porta da `BETTER_AUTH_URL` (3000); em outra porta o login falha com "Invalid origin". O e2e usa 3100 e define `BETTER_AUTH_URL` para isso.
- Produção: `docker-compose.prod.yml` (MySQL + container `xadrez-migrations` com `prisma migrate deploy` + app standalone) publicado como Compose no Dokploy; passo a passo em `docs/deploy.md`.
- Variáveis em `.env` (veja `.env.example`; não commitar). `DATABASE_URL_TEST` aponta para `xadrez_test`.

## Arquitetura

`lib/` (serviços e regras) → `app/actions/` (Server Actions) → páginas/componentes.

- `lib/`: regras de negócio e acesso ao banco, sem dependência de UI. Falhas esperadas são `ErroDominio(codigo, mensagem)` (`lib/erros.ts`); as actions as convertem em `ResultadoAcao` via `executarAcao`, e a UI mostra `erro` em toast ou no formulário.
- `app/actions/`: toda mutação passa por aqui. Cada action começa com `exigirAdmin()` ou `exigirSessao()` (`lib/sessao.ts`); páginas do admin usam `exigirAdminPagina()`. O `proxy.ts` só repassa o caminho e **não** decide acesso.
- `components/admin/`: telas do admin; `useAcao` executa a action numa transição e trata toast/refresh.
- `lib/torneio/consultas.ts` devolve DTOs: `*Publico` (sem e-mail, CPF, nascimento) para páginas públicas e `*Admin` só para o admin.

### MotorTorneio (`lib/torneio/motor.ts`)

Encapsula a `tournament-organizer` 4.1.1 (fixada; não atualize sem rodar `tests/unit/motor.test.ts` e `tests/int/torneio-*.test.ts`). Contorna limitações da biblioteca: rodada 1 pelo sistema holandês (metade de cima × metade de baixo), escolha do bye, retirados guardados no `meta`, partidas vazias de retirados em pontos corridos, derrotas de atrasados. O estado completo da biblioteca fica em `Torneio.estadoPareamento` (JSON), em ida e volta com `exportar()`/`carregar()`. Toda operação do motor roda numa única transação com a linha do torneio travada (`bloquearTorneio`, `SELECT … FOR UPDATE`, em `lib/torneio/servico.ts`); persista estado e partidas juntos. Regra do suíço: rodadas ≤ jogadores ativos − 2 (a emparceiradora trava acima disso).

## Privacidade e autorização

- CPF, nascimento e e-mail de jogadores só aparecem em telas e DTOs do admin; páginas públicas nunca os expõem (o e2e confere que não há "@" na página do torneio).
- Autorização é sempre no servidor (`exigirAdmin`/`exigirSessao`), nunca só escondendo botões. O usuário só mexe na própria inscrição.
- Papéis (`ADMIN`/`USUARIO`) ficam em `User.role`; mudar papel trava os admins (`lib/usuarios.ts`) para nunca ficar sem nenhum admin.
- Login com Google nunca é ligado sozinho a conta existente com o mesmo e-mail (`disableImplicitLinking`).

## Convenções

Nomes de domínio em português (`torneio`, `rodada`, `partida`, `jogador`, `inscrito`), camelCase, sem prefixos `ip`/`va`. Tipos em PascalCase. Código formatado com Prettier; `npm run lint` e `npm run typecheck` devem passar antes de commitar.
