# Fase 1 — Reescrita do XadrezMineiros em Next.js (com o novo layout)

Data: 2026-12-06

## Intenção

O sistema estava abandonado. O dono vai voltar a usá-lo para **gerenciar os torneios de xadrez que ele mesmo organiza**. Ele tem uma VPS própria e quer sair do Firebase e do banco NoSQL. A fase 1 é uma reescrita completa. Ela junta a modernização técnica com o **novo layout**, que antes estava na fase 2, e com o **cadastro de usuários e a inscrição em torneios**. Do layout atual, só o logo XadrezMineiros é obrigatório manter.

Fica para depois:
- **Categorias de premiação:** os melhores por sexo e por faixa etária. O dono vai explicar como funcionam mais tarde.
- **Torneio offline.**
- **Fase 3:** docker-compose de produção na VPS, em `xadrez.proximoturno.com.br`.

## Objetivos

1. **Um único projeto Next.js full-stack**, no lugar do front Angular/Ionic e da API Express/Firebase.
2. **MySQL via Prisma**, rodando em Docker local.
3. **Emparceiramento** feito pela `tournament-organizer` **4.1.1**, a versão original do npm, sem o fork:
   - suíço com N rodadas;
   - pontos corridos com 1 ou 2 turnos.
4. **Resultados lançados pelo admin.** Não há mais integração com o Lichess.
5. **Jogadores:**
   - cada um tem cadastro próprio;
   - o usuário pode criar conta com Google ou com e-mail e senha;
   - pode se inscrever sozinho quando o torneio permitir;
   - o admin pode incluir jogadores que não têm conta.
6. **Layout novo** na direção visual "Clube clássico", com o logo, funcionando bem no celular.

## Não-objetivos

- Integração com o Lichess de qualquer forma: busca de jogador, resultado automático ou agendador.
- Categorias de premiação. Por enquanto só os dados ficam guardados.
- Migrar os dados do Firestore. O banco começa vazio.
- Confirmação de e-mail no cadastro.
- docker-compose de produção, domínio e HTTPS (fase 3).
- App mobile nativo.

## Anti-objetivos (seria falha mesmo funcionando)

- Escrever um algoritmo de emparceiramento próprio. O emparceiramento vem da biblioteca.
- Expor dados pessoais. CPF, sexo, data de nascimento e e-mail de jogadores **nunca** aparecem em páginas públicas, nem para outros usuários logados.
- Guardar o torneio como um blob JSON no lugar de tabelas relacionais.
- Deixar o visual com cara de template genérico. A identidade vem do logo.

## Restrições

- **Node:** 24.23.0, já instalado e ativo via nvm-windows.
- **Versões:**
  - Next 16.x (App Router).
  - Prisma 7.x estável. O `latest` no npm é a 8 RC, que não deve ser usada.
  - Tailwind 4.
  - MySQL 8.4 LTS.
- **`tournament-organizer` 4.x:** é ESM-only. Deve ser usada só no servidor. A API dela tem:
  - `Manager.createTournament(name, settings)`
  - `createPlayer`, `startTournament`, `enterResult`, `clearResult` e `nextRound`
  - `assignLoss`, `removePlayer`, `getStandings` e `endTournament`
  - `getValues()` e `Manager.loadTournament()`, para persistir e recarregar o estado.
- **Repositório:**
  - O Next.js substitui o conteúdo do repositório `XadrezMineiros`. O código Angular é removido, e o histórico do git o preserva.
  - O trabalho é feito numa branch nova.
  - O `logo_linhas.png` é a exceção ao que é removido: o logo é recortado e vai para `public/`.
  - O repositório `XadrezMineirosApi` fica intocado e será arquivado pelo dono.
- **Convenções de código:** padrão da indústria para TypeScript e React, sem os prefixos `ip`/`va` (decisão do dono).
  - `camelCase` para variáveis e funções.
  - `PascalCase` para componentes e tipos.
  - Nomes de domínio em português (`torneio`, `jogador`, `rodada`).
  - ESLint e Prettier com a configuração padrão do Next.

## Abordagens consideradas

| Decisão | Opções | Escolhida |
|---|---|---|
| Arquitetura | (a) front Angular + Ionic e API separada; (b) Angular puro e API separada; (c) Next.js full-stack | **(c)**, pelo dono. Fica um projeto só, com um deploy só. Login social e UI moderna saem prontos, e o dono já usa Next 16 + Tailwind no ProximoTurno. |
| ORM | `mysql2` com SQL direto; Prisma | **Prisma**, pelo dono. Dá tipos de ponta a ponta e migrações versionadas. |
| Emparceiramento | manter o fork 1.8.6; usar a 4.1.1 original | **4.1.1**, pelo dono. Suíço, round-robin e double-round-robin vêm prontos, com suporte a empate. O formato de "N fases" do fork deixa de existir. |
| Resultados | Lichess automático; manual | **Manual**, pelo dono. A parte do Lichess não estava sendo usada. |
| Visual | A · Clube clássico; B · Moderno escuro; C · Limpo e claro | **A**, pelo dono. |

## Design

### Stack

- **Base:** Next.js 16 (App Router, TypeScript), com Server Components para leitura e Server Actions para escrita.
- **Interface:** Tailwind 4 e shadcn/ui. Os componentes são reestilizados com os tokens da direção A.
- **Dados:** Prisma 7 com MySQL 8.4 e validação com zod.
- **Autenticação:** **Better Auth**, com o adaptador do Prisma. Faz e-mail e senha, Google OAuth e recuperação de senha *(decisão minha; Auth.js v5 ainda está em beta)*.
- **E-mail:** Nodemailer via SMTP configurado por variáveis de ambiente. Em desenvolvimento, sem SMTP configurado, o link de recuperação é impresso no console.
- **Testes:** Vitest para domínio e serviços. Playwright para um teste de ponta a ponta do fluxo principal *(decisão minha)*.
- **Build:** `output: 'standalone'`, para preparar a fase 3.

### Identidade visual: direção A "Clube clássico"

- **Cores** (tirados do logo):
  - fundo creme `#f6f0e4`;
  - superfícies `#fffaf0`;
  - bordas `#e0d3bb`;
  - texto `#2a2118`;
  - texto secundário `#7a6650`;
  - cabeçalho quase preto `#1d1812`;
  - destaque marrom-dourado `#a9711a`.
  - Verde (`#2f8a3c`) e amarelo (`#e8b923`) do milho e do trigo só como acentos raros, por exemplo em estados de sucesso.
- **Tipografia:**
  - títulos em serifa, como a faixa do logo, por exemplo *Libre Baskerville* ou *Lora* via `next/font`;
  - textos, tabelas e controles em sans-serif, por exemplo *Inter*;
  - números tabulares nas tabelas.
- **Logo:**
  - recortar `src/assets/logo_linhas.png` (o arquivo tem linhas-guia; o recorte em `(318,505)–(1302,1108)` já foi validado) para `public/logo.png`;
  - gerar também o favicon a partir do escudo;
  - logo sempre à esquerda no cabeçalho, que é escuro, com uma faixa de 4px em `#a9711a` por baixo;
  - logo grande na página inicial.
- **Celular primeiro:** as colunas viram uma pilha abaixo de cerca de 768px, e as tabelas de classificação ficam legíveis no telefone.
- **Referência:** os mockups aprovados estão em `.superpowers/brainstorm/*/content/direcao-visual.html` (opção A) e `telas.html`.

### Modelo de dados

- **Tabelas de autenticação do Better Auth:** `user`, `session`, `account` e `verification`. O `user` recebe um campo `role` com `ADMIN` ou `USUARIO` (padrão `USUARIO`).
- **`Jogador`:** é a pessoa que joga. Existe com ou sem conta.
  - **Campos:** `id`, `nome` (obrigatório), `sexo` (`M` | `F`, obrigatório), `email` (opcional, único), `rating` (opcional), `dataNascimento` (opcional), `cpf` (opcional, único, só dígitos e validado), `usuarioId` (opcional, único, aponta para `user`), `criadoEm`, `atualizadoEm`.
  - **Quem cria a conta** ganha um `Jogador` ligado a ela.
  - **Quem o admin inclui** recebe só o `Jogador`, sem conta.
- **Ligação de conta a jogador** (opção A, decidida pelo dono):
  - **Login pelo Google:** se o e-mail for igual ao de um `Jogador` sem conta, a conta é ligada automaticamente a ele. O Google já garante que o e-mail é de quem está entrando.
  - **Cadastro por e-mail e senha:** **nunca** liga sozinho, porque não há confirmação de e-mail. Cria um `Jogador` novo. Se o e-mail ou o CPF já pertencer a um `Jogador` existente, o cadastro da conta segue normalmente, mas sem gravar esse dado repetido no jogador novo, e o usuário vê o aviso "procure o organizador para vincular seu histórico".
  - **Tela de admin "Vincular conta a jogador":** liga uma conta a um `Jogador` existente e funde os dois. O jogador antigo fica com as inscrições. O jogador criado no cadastro, se não tiver inscrições, é excluído. Se tiver, as inscrições dele são transferidas, desde que não haja dois inscritos iguais no mesmo torneio.
- **Completar perfil:** depois do primeiro login com Google, ou sempre que faltar `sexo`, o usuário é levado a "completar perfil" antes de conseguir se inscrever.
- **`Torneio`:**
  - **Campos:** `id`, `nome`, `descricao`, `tipo` (`SUICO` | `PONTOS_CORRIDOS`), `qtdeRodadas`, `ritmo` (texto informativo, por exemplo `"10+0"`), `dataInicio`, `status` (`CRIADO` | `EM_ANDAMENTO` | `FINALIZADO`), `inscricoesAbertas` (boolean), `rodadaAtual`, `estadoPareamento` (JSON), `criadoEm`, `atualizadoEm`.
  - **`qtdeRodadas`:** no suíço é o número de rodadas. Em pontos corridos é o número de turnos, 1 ou 2.
  - **`estadoPareamento`:** guarda o `getValues()` da biblioteca. Só serve para recarregar o motor. As tabelas abaixo são a fonte de verdade da exibição.
- **`TorneioJogador`:** `torneioId`, `jogadorId` (único por torneio), `ratingInscricao` (`rating ?? 0` no momento da inscrição), `ativo` (padrão true), `pontos`, `ordem`, `inscritoEm`.
- **`Rodada`:** `id`, `torneioId`, `numero`, `dataInicio`.
- **`Partida`:**
  - **Campos:** `id`, `rodadaId`, `brancasId`, `negrasId` (nulo quando é bye), `resultado` (`1-0` | `0-1` | `1/2-1/2` | `bye` | nulo), `wo` (boolean), `idPartidaMotor`.
  - `brancasId` e `negrasId` apontam para `TorneioJogador`.
- **Cascata:** excluir um torneio apaga as inscrições, as rodadas e as partidas dele. Não é possível excluir um jogador que já tenha inscrições.

### Regras do torneio (`lib/torneio`)

- **Criação:** só admin. Status `CRIADO`.
- **Suíço:**
  - `createTournament(nome, { stageOne: { format: 'swiss', rounds: qtdeRodadas }, sorting: 'descending', seating: true, scoring: { win: 1, draw: 0.5, loss: 0, bye: 1, tiebreaks: ['median buchholz', 'solkoff', 'sonneborn berger'] } })`.
  - Ou seja: Buchholz mediano, depois Buchholz e depois Sonneborn-Berger.
- **Pontos corridos:**
  - `round-robin` para 1 turno e `double-round-robin` para 2.
  - `tiebreaks: ['sonneborn berger', 'versus']`, ou seja, Sonneborn-Berger e depois confronto direto.
- **Jogadores no motor:** cada um entra com `createPlayer(nome, torneioJogadorId)` e `value = ratingInscricao`. `seating: true` faz o jogador 1 do match ser as brancas.
- **Inscrições antes do início:**
  - o admin inclui um jogador existente ou cria um novo, sem conta, ali mesmo;
  - com `inscricoesAbertas`, o usuário logado e com perfil completo se inscreve e pode cancelar a própria inscrição;
  - o admin pode remover qualquer inscrito.
- **Edição depois do início:** só `nome`, `descricao` e `inscricoesAbertas`. O resto fica travado.
- **Iniciar** (admin, exige pelo menos 2 inscritos ativos):
  1. `startTournament()`.
  2. Persistir a rodada 1 com as partidas (o bye já vem com `resultado = 'bye'`).
  3. Gravar `estadoPareamento`.
  4. Mudar o status para `EM_ANDAMENTO` e fechar as inscrições.
- **Lançar resultado** (admin, só na rodada atual):
  - `1-0`, `0-1` e `½-½`, com a opção W.O. (vitória com `wo = true`), via `enterResult`;
  - corrigir um resultado já lançado: `clearResult` seguido de `enterResult`, permitido até a próxima rodada ser gerada;
  - depois de cada lançamento, atualiza `pontos` e `ordem` a partir de `getStandings()` e persiste o estado.
- **Gerar próxima rodada** (admin): só fica habilitado quando todas as partidas da rodada atual têm resultado. Chama `nextRound()` e persiste a rodada nova.
- **Finalizar:** na última rodada, com todos os resultados lançados, o botão vira "Finalizar torneio". Chama `endTournament()` e muda o status para `FINALIZADO`. O campeão é o 1º colocado de `getStandings()`.
- **Entrada atrasada:**
  - **só no suíço:** o admin inclui um jogador depois do início, via `createPlayer` mais `assignLoss` para cada rodada já iniciada (0 ponto por rodada perdida), e ele entra na próxima rodada gerada;
  - **em pontos corridos:** é bloqueada.
- **Retirada** (os dois formatos): `removePlayer`, e `TorneioJogador.ativo = false`.
  - No suíço, o jogador deixa de ser emparceirado.
  - Em pontos corridos, as partidas futuras dele viram bye.
  - Ele continua na classificação, marcado como "retirado".
  - **Retirada no meio de uma rodada** *(decisão minha)*: se a partida do retirado na rodada atual ainda não tem resultado, o adversário recebe automaticamente uma vitória por W.O.
  - **Retirada é definitiva** *(decisão minha)*: não há como reintegrar o jogador. Também fica bloqueado corrigir resultados de partidas que envolvam um jogador retirado depois da retirada, porque o `clearResult` da biblioteca o reativaria.
- **Exclusão** *(decisão minha)*: só é possível excluir torneios com status `CRIADO`. Torneios iniciados ou finalizados ficam como histórico.
- **Rating** *(decisão minha)*:
  - o usuário informa e edita o próprio rating no perfil;
  - o admin pode editar o rating do jogador e também o `ratingInscricao` de cada inscrito enquanto o torneio não começou, para corrigir um rating declarado errado antes do emparceiramento.
- **Atomicidade:** toda operação que mexe no motor roda numa transação Prisma. A transação carrega o estado (`loadTournament`), aplica a mudança, grava tabelas e estado e faz commit.

### Telas

**Públicas**
- **Início:** logo grande, torneios em andamento e próximos torneios.
- **Torneios:** lista com busca por nome e filtro para mostrar os finalizados.
- **Página do torneio:**
  - cabeçalho com tipo, ritmo, data, rodada X de Y e status;
  - abas: classificação (posição, nome, rating, pontos e desempates), rodadas (todas, com resultados) e jogadores inscritos;
  - quando o usuário está logado e as inscrições estão abertas, aparece o botão **Inscrever-se** ou **Cancelar inscrição**.
- **Entrar / Criar conta:** Google, ou e-mail e senha. No cadastro por e-mail os campos são nome, sexo, e-mail e senha, mais rating, nascimento e CPF opcionais.
- **Recuperar senha e redefinir senha.**

**Usuário logado**
- **Completar perfil**, quando faltar sexo.
- **Meu perfil:** editar os próprios dados e ver os próprios torneios.

**Admin** (menu "Admin" no cabeçalho)
- **Novo / editar torneio:** nome, descrição, tipo, rodadas ou turnos, ritmo, data de início e inscrições abertas.
- **Gerenciar torneio** (como o mockup `telas.html`):
  - abas Rodada atual, Classificação, Jogadores, Rodadas anteriores e Configurações;
  - na rodada atual, cada partida tem os botões 1-0, ½, 0-1 e W.O., mais o botão "Gerar rodada N" ou "Finalizar torneio";
  - inclusão e retirada de jogadores;
  - ações de iniciar e excluir.
- **Jogadores:** lista com busca, criação sem conta, edição de todos os campos (incluindo CPF, sexo e nascimento) e indicação de quem tem conta.
- **Usuários:** lista, dar ou tirar o papel de admin, disparar a redefinição de senha e **vincular uma conta a um jogador**.

### Privacidade e autorização

- **Páginas públicas e outros usuários:** veem só o **nome** e o **rating** do jogador.
- **O próprio usuário:** vê e edita os próprios dados.
- **O admin:** vê tudo.
- **Validação no servidor:** toda Server Action verifica sessão e papel no servidor. Esconder botões não conta como autorização.
- **Primeiro admin:** o script `npm run criar-admin -- --email <email>` promove um usuário existente, ou cria um com senha informada.

### Execução local

- `docker-compose.yml` sobe só o MySQL, com volume nomeado.
- `.env.example` lista `DATABASE_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` e `SMTP_*`.
- Rodar:
  1. `docker compose up -d`
  2. `npx prisma migrate dev`
  3. `npm run criar-admin`
  4. `npm run dev`
- **Google OAuth:** precisa de credenciais criadas pelo dono no Google Cloud. Sem elas, o botão do Google fica oculto e o resto funciona.
- **Atualizar o `CLAUDE.md`** do repositório para a nova stack.

### Critério de pronto

1. MySQL sobe em Docker e as migrações criam o schema. O admin é criado pelo script e faz login.
2. Um usuário cria conta por e-mail e senha, completa o perfil e se inscreve num torneio com inscrições abertas. Se `GOOGLE_*` estiver configurado, também pelo Google.
3. A recuperação de senha funciona, com o link no console quando não há SMTP.
4. O admin cria um torneio suíço de 6 rodadas, inclui jogadores sem conta e o inicia. Depois lança resultados, incluindo empate e W.O., corrige um resultado, gera as rodadas, inclui um jogador atrasado, retira outro e finaliza. A classificação final respeita os desempates.
5. O admin cria e inicia torneios de pontos corridos de 1 turno e de 2 turnos.
6. As páginas públicas não expõem CPF, sexo, nascimento nem e-mail.
7. Os testes Vitest das regras do torneio passam:
   - um suíço completo, com vitória, derrota, empate, bye, W.O., correção de resultado, entrada atrasada e retirada, conferindo a ordem final;
   - um round-robin;
   - um double-round-robin.
8. O teste Playwright do fluxo principal passa.
9. `npm run lint`, `npm run build` e `tsc` passam.
10. As telas seguem a direção A e funcionam numa largura de celular de 375px.

## Fica a critério de quem implementar

- Estrutura de pastas dentro de `app/` e `lib/`.
- Quais componentes do shadcn/ui usar e como compor as telas, desde que o visual siga a direção A.
- Fontes exatas, dentro de "títulos em serifa e textos em sans-serif".
- A ordem de trabalho e a divisão dos commits.
