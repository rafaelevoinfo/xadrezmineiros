# Fase 1: Reescrita do XadrezMineiros em Next.js. Plano de implementação

> **Para agentes:** SUB-SKILL OBRIGATÓRIA. Use superpowers:subagent-driven-development (recomendado) ou superpowers:executing-plans para executar este plano tarefa por tarefa. Os passos usam checkbox (`- [ ]`) para acompanhamento.

**Objetivo:** substituir o front Angular/Ionic e a API Express/Firebase por um único app Next.js full-stack. O app gerencia torneios de xadrez: suíço e pontos corridos, resultados lançados pelo admin, jogadores com ou sem conta, login com Google e com e-mail e senha, e o layout "Clube clássico".

**Arquitetura:** Next.js 16 (App Router). Server Components fazem a leitura e Server Actions fazem a escrita. Toda regra de negócio fica em `lib/` com funções puras ou de serviço, testadas com Vitest. As páginas e actions só validam a entrada, checam a autorização e chamam os serviços. O motor de emparceiramento (`tournament-organizer` 4.1.1) é encapsulado numa única classe (`MotorTorneio`), e o estado dele é persistido como JSON no torneio.

**Stack:**
- Next 16
- React 19
- TypeScript
- Tailwind 4
- shadcn/ui
- Prisma 7 com `@prisma/adapter-mariadb`
- MySQL 8.4 (Docker)
- Better Auth
- zod
- Nodemailer
- `tournament-organizer` 4.1.1
- Vitest
- Playwright

**Spec:** `docs/superpowers/specs/2026-12-06-fase1-refatoracao-design.md`. Leia junto com este plano. Nele estão as regras completas e o "porquê" de cada decisão.

## Restrições globais

- **Node 24.23.0** (nvm-windows). O shell do Git Bash pode não achar o `node` depois do `nvm use`. Nesse caso, use `export PATH="/c/nvm4w/nodejs:$PATH"`.
- **Versões fixadas:**
  - Next 16.x
  - Prisma **7.x estável**. Nunca a 8 RC: use `prisma@7` e `@prisma/client@7`.
  - Tailwind 4
  - MySQL **8.4**
  - `tournament-organizer` **4.1.1** do npm. Nunca o fork.
- **Sem Lichess:** nenhuma integração, nenhum agendador, nenhum processamento automático.
- **Convenções de nomes:**
  - `camelCase` para variáveis e funções.
  - `PascalCase` para componentes e tipos.
  - Nomes de domínio em português.
  - Sem prefixos `ip`/`va`.
- **Formatação:** ESLint e Prettier com a configuração padrão do Next.
- **Idioma da interface:** português do Brasil.
- **Datas:** exibidas no fuso `America/Sao_Paulo`.
- **Privacidade:** CPF, sexo, data de nascimento e e-mail de jogadores **nunca** saem em páginas públicas nem para outros usuários. O público vê só **nome** e **rating**.
- **Autorização:** toda Server Action checa sessão e papel no servidor. Esconder botão não é autorização.
- **Desempates:**
  - suíço: `['median buchholz', 'solkoff', 'sonneborn berger']`;
  - pontos corridos: `['sonneborn berger', 'versus']`.
- **Pontuação:** `{ win: 1, draw: 0.5, loss: 0, bye: 1 }`. `sorting: 'descending'` e `seating: true` (o jogador 1 joga de brancas).
- **Cores** (`globals.css`, direção A):
  - fundo `#f6f0e4`;
  - superfície `#fffaf0`;
  - borda `#e0d3bb`;
  - texto `#2a2118`;
  - texto secundário `#7a6650`;
  - cabeçalho `#1d1812`;
  - destaque `#a9711a`;
  - sucesso `#2f8a3c`;
  - amarelo `#e8b923`.
- **Tipografia:** títulos em serifa (Libre Baskerville ou Lora) e corpo em Inter, ambos via `next/font`.
- **Logo:** recorte `(318,505)–(1302,1108)` de `src/assets/logo_linhas.png`, salvo em `public/logo.png`.
- **Commits:** terminam com `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. O trabalho é feito na branch `feat/reescrita-nextjs`, que já existe.

## Foco de revisão

Situações que a spec implica, mas que nenhum fluxo feliz exercita:

1. **Clique duplo em "Gerar rodada"** (ou duas abas abertas). O esperado é que só uma rodada seja criada. Teste na Tarefa 5: `gerarProximaRodada` chamado duas vezes com a mesma `rodadaEsperada`.
2. **Suíço com jogadores de menos para o número de rodadas**, ou retiradas que deixam a próxima rodada sem emparceiramento possível. O esperado:
   - o início é recusado com uma mensagem clara quando `qtdeRodadas > ativos − 1`;
   - quando o motor não consegue emparceirar, o erro vira `ErroDominio('SEM_EMPARCEIRAMENTO')` e o admin pode finalizar.

   Testes nas Tarefas 3 e 5.
3. **Admin tirando o papel do último admin.** O esperado é a operação ser recusada. Teste na Tarefa 7.
4. **Data de início digitada às 20:00 em São Paulo.** O esperado é exibir 20:00, e não 23:00 nem o dia seguinte. Teste na Tarefa 2 (`formatarDataHora` e `lerDataHoraLocal`).
5. **Busca "joao" encontrando o torneio ou o jogador "João"**, sem distinção de acento e caixa. O esperado é encontrar. Teste na Tarefa 8, com o collation `utf8mb4_0900_ai_ci`.

---

## Estrutura de arquivos

```
app/
  layout.tsx                      fontes, cabeçalho, rodapé
  globals.css                     tokens da direção A (Tailwind 4 @theme)
  page.tsx                        início
  torneios/page.tsx               lista pública
  torneios/[id]/page.tsx          página pública do torneio (abas)
  torneios/[id]/inscricao.tsx     botão inscrever/cancelar (client)
  entrar/page.tsx  criar-conta/page.tsx  recuperar-senha/page.tsx  redefinir-senha/page.tsx
  apos-login/page.tsx             decide entre completar perfil e voltar
  perfil/page.tsx  perfil/completar/page.tsx
  admin/layout.tsx                exige admin
  admin/torneios/novo/page.tsx  admin/torneios/[id]/page.tsx (gerenciar)  admin/torneios/[id]/editar/page.tsx
  admin/jogadores/page.tsx  admin/usuarios/page.tsx
  api/auth/[...all]/route.ts
  actions/                        server actions finas: torneio.ts, inscricao.ts, conta.ts, admin.ts
components/
  ui/                             shadcn
  cabecalho.tsx  logo.tsx  tabela-classificacao.tsx  lista-partidas.tsx  ...
lib/
  db.ts                           PrismaClient singleton
  erros.ts                        ErroDominio, ResultadoAcao
  datas.ts                        fuso America/Sao_Paulo
  cpf.ts
  email.ts
  auth.ts  auth-client.ts  sessao.ts  vinculo.ts
  torneio/motor.ts  torneio/servico.ts  torneio/consultas.ts  torneio/tipos.ts
  jogadores.ts  usuarios.ts
prisma/schema.prisma  prisma.config.ts
scripts/criar-admin.ts
tests/unit/**  tests/int/**  tests/e2e/**
docker-compose.yml  docker/init.sql  .env.example
```

---

### Tarefa 1: Trocar o Angular pelo esqueleto Next.js

**Arquivos:**
- Remover: `src/`, `e2e/`, `www/` e `angular.json`, além de `ionic.config.json`, `capacitor.config.json`, `karma.conf.js`, `tslint.json`, `tsconfig*.json`, `.browserslistrc`, `firebase.json`, `.firebaserc`, `.firebase/`, `package.json` e `package-lock.json`.
- Antes de remover: recortar o logo e salvar em `public/logo.png`.
- Criar: o esqueleto do `create-next-app`, mais `vitest.config.ts`, `.prettierrc`, `public/logo.png`, `app/icon.png` e `tests/unit/sanidade.test.ts`.
- Modificar: `.gitignore`. Mantém as entradas do Next e adiciona `.superpowers/`, `.env*` (exceto `.env.example`) e `/generated`.

**Interfaces:**
- Produz:
  - `npm run dev | build | start | lint | test` (Vitest, projeto `unit`) e `npm run test:int` (Vitest, projeto `int`);
  - alias `@/*` apontando para a raiz;
  - `npm run typecheck` (`tsc --noEmit`).

- [ ] **Passo 1:** recortar o logo com PIL, `Image.open('src/assets/logo_linhas.png').crop((318,505,1302,1108)).save('public/logo.png')`. Gerar também `app/icon.png` em 64×64, a partir do escudo, recortando a região central do logo. Conferir as duas imagens com `Read`.
- [ ] **Passo 2:** gerar o app numa pasta temporária com `npx create-next-app@16 xm-tmp --ts --tailwind --eslint --app --no-src-dir --import-alias "@/*" --use-npm` e mover o conteúdo para a raiz do repositório. Depois remover os arquivos Angular listados acima. `README.md`, `CLAUDE.md`, `refatorar.md`, `docs/` e `.git` ficam.
- [ ] **Passo 3:** instalar `vitest`, `@vitest/coverage-v8`, `prettier` e `eslint-config-prettier`. Configurar `vitest.config.ts` com dois projetos:
  - `unit`: `tests/unit/**/*.test.ts`, em paralelo;
  - `int`: `tests/int/**/*.test.ts`, com `fileParallelism: false` e `setupFiles: ['tests/int/setup.ts']`. O setup é criado na Tarefa 2.
- [ ] **Passo 4:** escrever `tests/unit/sanidade.test.ts` com `expect(1 + 1).toBe(2)`. Rodar `npm test`, que deve passar.
- [ ] **Passo 5:** definir `output: 'standalone'` no `next.config.ts`, o que prepara a fase 3. Rodar `npm run build` e `npm run lint`, que devem passar.
- [ ] **Passo 6:** commit `chore: substitui Angular/Ionic pelo esqueleto Next.js 16`.

---

### Tarefa 2: Banco (Docker, Prisma 7, schema) e utilitários base

**Arquivos:**
- Criar:
  - infraestrutura: `docker-compose.yml`, `docker/init.sql`, `.env.example`, `prisma.config.ts` e `prisma/schema.prisma`;
  - bibliotecas: `lib/db.ts`, `lib/erros.ts`, `lib/datas.ts` e `lib/cpf.ts`;
  - testes: `tests/int/setup.ts`, `tests/int/global-setup.ts`, `tests/int/db.test.ts`, `tests/unit/datas.test.ts` e `tests/unit/cpf.test.ts`.

**Interfaces:**
- Produz:
  - `prisma` (PrismaClient singleton, `lib/db.ts`) e o tipo `Tx` (cliente de transação).
  - `class ErroDominio extends Error { constructor(codigo: string, mensagem: string) }`.
  - `type ResultadoAcao<T = void> = { ok: true; dados: T } | { ok: false; erro: string; codigo?: string }`.
  - `executarAcao<T>(fn: () => Promise<T>): Promise<ResultadoAcao<T>>`. Converte `ErroDominio` em `{ ok:false }` e relança os outros erros.
  - `formatarData(d: Date): string`, no formato `"06/12/2026"`.
  - `formatarDataHora(d: Date): string`, no formato `"06/12/2026 20:00"`.
  - `lerDataHoraLocal(valor: string /* "2026-12-06T20:00" */): Date`, que interpreta o valor no fuso `America/Sao_Paulo`.
  - `normalizarCpf(s: string): string` (só dígitos) e `cpfValido(s: string): boolean`.
  - `limparBanco(): Promise<void>` (em `tests/int/setup.ts`).
  - Os modelos Prisma abaixo.

- [ ] **Passo 1:** escrever `docker-compose.yml`:
  - serviço `mysql`, imagem `mysql:8.4`, `MYSQL_ROOT_PASSWORD=xadrez` e `MYSQL_DATABASE=xadrez`;
  - porta `3306:3306`, volume nomeado `mysql-dados`;
  - `command: --character-set-server=utf8mb4 --collation-server=utf8mb4_0900_ai_ci`;
  - `./docker/init.sql` montado em `/docker-entrypoint-initdb.d/`, criando `xadrez_test`.

  Escrever `.env.example`:
  ```
  DATABASE_URL="mysql://root:xadrez@localhost:3306/xadrez"
  DATABASE_URL_TEST="mysql://root:xadrez@localhost:3306/xadrez_test"
  BETTER_AUTH_SECRET=""
  BETTER_AUTH_URL="http://localhost:3000"
  GOOGLE_CLIENT_ID=""
  GOOGLE_CLIENT_SECRET=""
  SMTP_HOST=""
  SMTP_PORT="587"
  SMTP_USER=""
  SMTP_PASS=""
  SMTP_FROM="XadrezMineiros <nao-responda@xadrez.proximoturno.com.br>"
  ```
  Copiar para `.env` e gerar o `BETTER_AUTH_SECRET` com `openssl rand -base64 32`. Subir o banco com `docker compose up -d`.

- [ ] **Passo 2:** instalar `prisma@7`, `@prisma/client@7`, `@prisma/adapter-mariadb` e `zod`. Configurar:
  - `prisma.config.ts` lendo `DATABASE_URL`;
  - generator `prisma-client` com saída em `generated/prisma`;
  - `"postinstall": "prisma generate"` no `package.json`.

  Siga o guia do Prisma 7 para Next.js. O `lib/db.ts` cria `new PrismaClient({ adapter: new PrismaMariaDb(<config de DATABASE_URL>) })` e guarda a instância em `globalThis` quando não está em produção.

- [ ] **Passo 3:** escrever `prisma/schema.prisma`.

  **Modelos de autenticação** (`User`, `Session`, `Account` e `Verification`): gerar com `npx @better-auth/cli generate`, depois de criar um `lib/auth.ts` mínimo com `prismaAdapter(prisma, { provider: 'mysql' })`. Ou copiar da documentação do Better Auth. Acrescentar a `User`:
  - `role Papel @default(USUARIO)`;
  - a relação `jogador Jogador?`.

  **Modelos do domínio:**
  ```prisma
  enum Papel { ADMIN USUARIO }
  enum Sexo { M F }
  enum TipoTorneio { SUICO PONTOS_CORRIDOS }
  enum StatusTorneio { CRIADO EM_ANDAMENTO FINALIZADO }

  model Jogador {
    id             String   @id @default(cuid())
    nome           String
    sexo           Sexo?    // nulo só para conta Google recém-criada → "completar perfil"
    email          String?  @unique
    rating         Int?
    dataNascimento DateTime? @db.Date
    cpf            String?  @unique @db.VarChar(11)
    usuarioId      String?  @unique
    usuario        User?    @relation(fields: [usuarioId], references: [id], onDelete: SetNull)
    inscricoes     TorneioJogador[]
    criadoEm       DateTime @default(now())
    atualizadoEm   DateTime @updatedAt
  }

  model Torneio {
    id                String        @id @default(cuid())
    nome              String
    descricao         String?       @db.Text
    tipo              TipoTorneio
    qtdeRodadas       Int           // SUICO: rodadas; PONTOS_CORRIDOS: turnos (1|2)
    ritmo             String        // ex. "10+0"
    dataInicio        DateTime
    status            StatusTorneio @default(CRIADO)
    inscricoesAbertas Boolean       @default(false)
    rodadaAtual       Int           @default(0)
    estadoPareamento  Json?
    inscritos         TorneioJogador[]
    rodadas           Rodada[]
    criadoEm          DateTime      @default(now())
    atualizadoEm      DateTime      @updatedAt
  }

  model TorneioJogador {
    id              String   @id @default(cuid())
    torneioId       String
    torneio         Torneio  @relation(fields: [torneioId], references: [id], onDelete: Cascade)
    jogadorId       String
    jogador         Jogador  @relation(fields: [jogadorId], references: [id], onDelete: Restrict)
    ratingInscricao Int      @default(0)
    ativo           Boolean  @default(true)
    pontos          Float    @default(0)
    ordem           Int      @default(0)
    desempates      Json?    // { medianBuchholz, buchholz, sonnebornBerger }
    inscritoEm      DateTime @default(now())
    partidasBrancas Partida[] @relation("brancas")
    partidasNegras  Partida[] @relation("negras")
    @@unique([torneioId, jogadorId])
  }

  model Rodada {
    id         String    @id @default(cuid())
    torneioId  String
    torneio    Torneio   @relation(fields: [torneioId], references: [id], onDelete: Cascade)
    numero     Int
    dataInicio DateTime  @default(now())
    partidas   Partida[]
    @@unique([torneioId, numero])
  }

  model Partida {
    id             String          @id @default(cuid())
    rodadaId       String
    rodada         Rodada          @relation(fields: [rodadaId], references: [id], onDelete: Cascade)
    brancasId      String
    brancas        TorneioJogador  @relation("brancas", fields: [brancasId], references: [id], onDelete: Cascade)
    negrasId       String?
    negras         TorneioJogador? @relation("negras", fields: [negrasId], references: [id], onDelete: Cascade)
    resultado      String?         // '1-0' | '0-1' | '1/2-1/2' | 'bye'
    wo             Boolean         @default(false)
    idPartidaMotor String
  }
  ```

  **Sobre `sexo` ser anulável:** o desvio é deliberado em relação ao "obrigatório" da spec. O login pelo Google não informa sexo, então a exigência é feita na validação. O admin precisa informá-lo ao criar um jogador, o cadastro por e-mail exige o campo, e a inscrição é bloqueada enquanto ele estiver vazio.

  Se o MySQL recusar as ações de cascata cruzadas em `Partida`, troque para `NoAction`. A cascata de `Torneio` → `Rodada` → `Partida` já cobre a exclusão.

- [ ] **Passo 4:** rodar `npx prisma migrate dev --name inicial`. A migração deve ser criada e aplicada sem erro.

- [ ] **Passo 5:** escrever os testes.

  **`tests/int/global-setup.ts`** roda `prisma migrate reset --force` com `DATABASE_URL=DATABASE_URL_TEST`.

  **`tests/int/setup.ts`:**
  - define `process.env.DATABASE_URL = process.env.DATABASE_URL_TEST` antes de qualquer import de `lib/db`;
  - exporta `limparBanco()`, que apaga, nesta ordem: `Partida`, `Rodada`, `TorneioJogador`, `Torneio`, `Jogador`, `Session`, `Account`, `Verification` e `User`;
  - chama `limparBanco()` em `beforeEach`.

  Registrar o `global-setup` no projeto `int`.

  **`tests/int/db.test.ts`:**
  ```ts
  it('cria e lê um jogador', async () => {
    const j = await prisma.jogador.create({ data: { nome: 'Ana', sexo: 'F' } });
    expect((await prisma.jogador.findUnique({ where: { id: j.id } }))?.nome).toBe('Ana');
  });
  ```

  **`tests/unit/datas.test.ts`:**
  ```ts
  it('lerDataHoraLocal interpreta no fuso de São Paulo', () => {
    expect(lerDataHoraLocal('2026-12-06T20:00').toISOString()).toBe('2026-12-06T23:00:00.000Z');
  });
  it('formatarDataHora exibe no fuso de São Paulo', () => {
    expect(formatarDataHora(new Date('2026-12-06T23:00:00Z'))).toBe('06/12/2026 20:00');
  });
  ```

  **`tests/unit/cpf.test.ts`:**
  ```ts
  expect(cpfValido('529.982.247-25')).toBe(true);
  expect(cpfValido('111.111.111-11')).toBe(false);
  expect(cpfValido('529.982.247-24')).toBe(false);
  expect(normalizarCpf('529.982.247-25')).toBe('52998224725');
  ```

- [ ] **Passo 6:** rodar os testes antes de implementar. `npm test` falha porque os módulos ainda não existem.

- [ ] **Passo 7:** implementar `lib/erros.ts`, `lib/datas.ts` e `lib/cpf.ts`:
  - datas: usar `Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo' })` para formatar. Para ler, usar `date-fns-tz` (`fromZonedTime`).
  - CPF: validação pelos dígitos verificadores, rejeitando sequências repetidas.

- [ ] **Passo 8:** rodar `npm test` e `npm run test:int`, que devem passar.

- [ ] **Passo 9:** commit `feat: banco MySQL com Prisma 7 e utilitários base`.

---

### Tarefa 3: Motor de emparceiramento (`MotorTorneio`)

Esta tarefa é pura, sem banco: só encapsula a `tournament-organizer` 4.1.1.

**Arquivos:**
- Criar: `lib/torneio/tipos.ts`, `lib/torneio/motor.ts` e `tests/unit/motor.test.ts`.

**Interfaces:**
- Produz, em `lib/torneio/tipos.ts`:
  ```ts
  export type TipoTorneio = 'SUICO' | 'PONTOS_CORRIDOS';
  export type ResultadoPartida = '1-0' | '0-1' | '1/2-1/2';
  export interface ConfigMotor { nome: string; tipo: TipoTorneio; qtdeRodadas: number }
  export interface JogadorMotor { id: string; nome: string; rating: number } // id = TorneioJogador.id
  export interface PartidaMotor {
    idPartidaMotor: string; rodada: number;
    brancasId: string; negrasId: string | null;
    resultado: ResultadoPartida | 'bye' | null;
  }
  export interface LinhaClassificacao {
    jogadorId: string; posicao: number; pontos: number; ativo: boolean;
    desempates: { medianBuchholz: number; buchholz: number; sonnebornBerger: number };
  }
  export type EstadoMotor = Record<string, unknown>; // LoadableTournamentValues serializado
  ```
- Produz, em `lib/torneio/motor.ts`, a classe `MotorTorneio`:
  - `static criar(config: ConfigMotor, jogadores: JogadorMotor[]): MotorTorneio`
  - `static carregar(estado: EstadoMotor): MotorTorneio`
  - `iniciar(): PartidaMotor[]`. Devolve as partidas da rodada 1.
  - `rodadaAtual(): number`
  - `totalRodadas(): number`
  - `partidasDaRodada(n: number): PartidaMotor[]`
  - `lancarResultado(idPartidaMotor: string, r: ResultadoPartida): void`
  - `limparResultado(idPartidaMotor: string): void`
  - `rodadaCompleta(): boolean`
  - `ehUltimaRodada(): boolean`
  - `proximaRodada(): PartidaMotor[]`. Lança `ErroDominio('SEM_EMPARCEIRAMENTO', …)` se a biblioteca falhar.
  - `finalizar(): void`
  - `incluirAtrasado(j: JogadorMotor): void`. Só no suíço; caso contrário, lança `ErroDominio('ATRASADO_SO_SUICO')`.
  - `retirar(jogadorId: string): void`
  - `classificacao(): LinhaClassificacao[]`
  - `exportar(): EstadoMotor`

- [ ] **Passo 1:** instalar `tournament-organizer@4.1.1`. Escrever `tests/unit/motor.test.ts`, com um helper `jogadores(n)` que gera `{ id: 'j1'..'jn', nome, rating: 2000 - i*50 }`.

  **Teste `suíço completo de 6 rodadas, 7 jogadores, com vitória, derrota, empate e bye`:**
  - o número ímpar de jogadores garante um bye por rodada;
  - `iniciar()` devolve 4 partidas, e exatamente uma tem `negrasId === null` e `resultado === 'bye'`;
  - a cada rodada, lança `1-0`, `0-1` e `1/2-1/2` alternados, chama `proximaRodada()` e confere que ninguém repete adversário;
  - na 6ª rodada, `ehUltimaRodada() === true`;
  - depois de `finalizar()`, `classificacao()` tem 7 linhas com `posicao` de 1 a 7, e os pontos somados dão `6 * 3 + 6 * 1`: 3 partidas jogadas por rodada valem 1 ponto cada, mais 1 ponto do bye;
  - a ordem respeita `pontos` decrescente e, em caso de empate, `medianBuchholz`, depois `buchholz` e depois `sonnebornBerger`.

  **Teste `rodada 1 do suíço emparelha a metade de cima contra a de baixo pelo rating`:** com 8 jogadores, `j1` (maior rating) enfrenta `j5`.

  **Teste `round-robin: 4 jogadores → 3 rodadas, todos se enfrentam uma vez`:**
  - `totalRodadas() === 3`;
  - depois das 3 rodadas, cada par aparece exatamente uma vez.

  **Teste `double-round-robin: 4 jogadores → 6 rodadas, cores invertidas no 2º turno`:**
  - `totalRodadas() === 6`;
  - cada par aparece duas vezes, e as brancas da 1ª vez são as negras da 2ª.

  **Teste `round-robin com 5 jogadores tem um bye por rodada`.**

  **Teste `limparResultado permite corrigir`:**
  - lança `1-0`, limpa e lança `0-1`;
  - a classificação reflete o `0-1`.

  **Teste `rodadaCompleta`:** é `false` enquanto falta resultado e `true` depois.

  **Teste `incluirAtrasado no suíço`:**
  - inclui depois da rodada 2;
  - o jogador tem 0 ponto e aparece em uma partida da rodada 3.

  **Teste `incluirAtrasado em pontos corridos lança ATRASADO_SO_SUICO`.**

  **Teste `retirar no suíço`:**
  - o retirado não aparece na rodada seguinte;
  - `classificacao()` o mantém com `ativo === false`.

  **Teste `retirar em pontos corridos`:** as partidas futuras dele viram bye para os adversários.

  **Teste `exportar/carregar preserva o estado`:**
  - depois da rodada 2, `MotorTorneio.carregar(JSON.parse(JSON.stringify(m.exportar())))`;
  - `classificacao()` fica igual e `proximaRodada()` funciona.

  **Teste `suíço sem emparceiramento possível lança SEM_EMPARCEIRAMENTO`:** 3 jogadores e 6 rodadas, avançando até a biblioteca falhar.

- [ ] **Passo 2:** rodar `npx vitest run tests/unit/motor.test.ts`. Deve falhar, porque `motor.ts` ainda não existe.

- [ ] **Passo 3:** implementar `MotorTorneio`, usando `new Manager()` e a configuração das Restrições globais.

  **Formatos:**
  - suíço: `stageOne: { format: 'swiss', rounds: qtdeRodadas }`;
  - pontos corridos: `format: qtdeRodadas === 2 ? 'double-round-robin' : 'round-robin'`.

  **Jogadores:** `createPlayer(nome, id)`, seguido de `player.set({ value: rating })`.

  **Resultados para `enterResult`:**
  - `1-0` vira `(id, 1, 0, 0)`;
  - `0-1` vira `(id, 0, 1, 0)`;
  - `½-½` vira `(id, 0, 0, 1)`.

  **Entrada atrasada:** `createPlayer`, mais `assignLoss(id, r)` para cada rodada `r` de 1 a `rodadaAtual()`.

  **Classificação:** mapear `getStandings()`:
  - `matchPoints` vira `pontos`;
  - `tiebreaks.medianBuchholz`, `tiebreaks.solkoff` e `tiebreaks.sonnebornBerger` viram os desempates;
  - `posicao` é o índice + 1.

  **Persistência:** `exportar()` usa `getValues()`, e `carregar()` usa `new Manager().loadTournament(...)`.

  **Bye:** é a partida cujo `player2.id` é `null`, ou que tem `bye: true`.

- [ ] **Passo 4:** rodar `npx vitest run tests/unit/motor.test.ts`, que deve passar. Se o comportamento real da biblioteca divergir de algum teste (por exemplo, a ordem dos turnos no double-round-robin), confira o código em `node_modules/tournament-organizer/dist`. Ajuste o teste só se a biblioteca estiver correta segundo as regras de xadrez, e registre a divergência no commit.

- [ ] **Passo 5:** commit `feat: motor de emparceiramento sobre tournament-organizer 4.1.1`.

---

### Tarefa 4: Serviço de torneio, parte 1 (cadastro, inscrições e início)

**Arquivos:**
- Criar: `lib/torneio/servico.ts` e `tests/int/torneio-inicio.test.ts`.

**Interfaces:**
- Consome: `prisma`, `ErroDominio`, `MotorTorneio` e os tipos da Tarefa 3.
- Produz, em `lib/torneio/servico.ts`:
  ```ts
  export interface DadosTorneio {
    nome: string; descricao?: string | null; tipo: 'SUICO' | 'PONTOS_CORRIDOS';
    qtdeRodadas: number; ritmo: string; dataInicio: Date; inscricoesAbertas: boolean;
  }
  export const esquemaTorneio: z.ZodType<DadosTorneio>
  // PONTOS_CORRIDOS exige qtdeRodadas ∈ {1,2}; SUICO exige 1..15
  ```
  - `criarTorneio(d: DadosTorneio): Promise<{ id: string }>`
  - `atualizarTorneio(id: string, d: Partial<DadosTorneio>): Promise<void>`. Com status diferente de `CRIADO`, só aceita `nome`, `descricao` e `inscricoesAbertas`. Qualquer outro campo diferente do atual lança `ErroDominio('TORNEIO_INICIADO')`.
  - `excluirTorneio(id: string): Promise<void>`. Só com status `CRIADO`; senão lança `ErroDominio('TORNEIO_INICIADO')`.
  - `inscreverJogador(torneioId: string, jogadorId: string, opcoes: { porAdmin: boolean }): Promise<void>`
  - `cancelarInscricao(torneioId: string, jogadorId: string): Promise<void>`. Só com status `CRIADO`.
  - `ajustarRatingInscricao(torneioJogadorId: string, rating: number): Promise<void>`. Só com status `CRIADO`.
  - `iniciarTorneio(id: string): Promise<void>`

- [ ] **Passo 1:** escrever `tests/int/torneio-inicio.test.ts`, com helpers `novoJogador(nome, extra?)` e `novoTorneio(extra?)`.

  **Teste `criarTorneio rejeita pontos corridos com 3 turnos`:** espera falha de validação zod.

  **Teste `inscrição própria exige inscricoesAbertas`:**
  - com `porAdmin: false` e as inscrições fechadas, lança `INSCRICOES_FECHADAS`;
  - com `porAdmin: true`, passa.

  **Teste `inscrição própria exige perfil completo`:** jogador com `sexo: null` e `porAdmin: false` lança `PERFIL_INCOMPLETO`.

  **Teste `inscrição duplicada lança JA_INSCRITO`.**

  **Teste `ratingInscricao copia rating ou 0`:**
  - jogador com `rating: 1800` fica com 1800;
  - jogador com `rating: null` fica com 0.

  **Teste `iniciarTorneio`:**
  - suíço de 2 rodadas com 4 inscritos;
  - status vira `EM_ANDAMENTO`, `rodadaAtual === 1` e `inscricoesAbertas === false`;
  - existe 1 `Rodada` com 2 `Partida`, e `estadoPareamento` não é nulo.

  **Teste `iniciarTorneio exige 2 inscritos ativos`:** lança `POUCOS_JOGADORES`.

  **Teste `iniciarTorneio recusa suíço com rodadas ≥ jogadores`:** 4 inscritos e 4 rodadas lança `RODADAS_DEMAIS`.

  **Teste `com 5 inscritos a rodada 1 tem partida bye com negrasId null e resultado 'bye'`.**

  **Teste `edição após início`:**
  - mudar `nome` funciona;
  - mudar `qtdeRodadas` lança `TORNEIO_INICIADO`.

  **Teste `excluir torneio iniciado lança TORNEIO_INICIADO; excluir CRIADO apaga inscrições`.**

- [ ] **Passo 2:** rodar `npm run test:int -- torneio-inicio`. Deve falhar.

- [ ] **Passo 3:** implementar as funções. `iniciarTorneio` faz tudo numa `prisma.$transaction`:
  1. Carrega os inscritos ativos ordenados por `ratingInscricao` em ordem decrescente.
  2. Valida as regras acima.
  3. `MotorTorneio.criar(...)` com `JogadorMotor.id = TorneioJogador.id`, seguido de `iniciar()`.
  4. Cria a `Rodada` 1 e as `Partida`s.
  5. Grava `estadoPareamento = motor.exportar()`, o status, `rodadaAtual` e `inscricoesAbertas=false`.
  6. Chama `atualizarClassificacao(tx, torneioId, motor)`.

  `atualizarClassificacao` é um helper interno exportado para a Tarefa 5. Ele grava `pontos`, `ordem`, `desempates` e `ativo` em cada `TorneioJogador`.

- [ ] **Passo 4:** rodar `npm run test:int -- torneio-inicio`, que deve passar.

- [ ] **Passo 5:** commit `feat: serviço de torneio — cadastro, inscrições e início`.

---

### Tarefa 5: Serviço de torneio, parte 2 (resultados, rodadas, atrasados e retirada)

**Arquivos:**
- Modificar: `lib/torneio/servico.ts`.
- Criar: `tests/int/torneio-andamento.test.ts`.

**Interfaces:**
- Consome: `atualizarClassificacao(tx, torneioId, motor)` e `MotorTorneio`.
- Produz:
  - `lancarResultado(partidaId: string, resultado: ResultadoPartida, opcoes?: { wo?: boolean }): Promise<void>`. O W.O. exige `resultado` igual a `1-0` ou `0-1`.
  - `gerarProximaRodada(torneioId: string, rodadaEsperada: number): Promise<void>`
  - `finalizarTorneio(torneioId: string): Promise<void>`
  - `incluirJogadorAtrasado(torneioId: string, jogadorId: string): Promise<void>`
  - `retirarJogador(torneioId: string, torneioJogadorId: string): Promise<void>`
- Padrão interno: `comMotor(torneioId, fn: (tx, motor, torneio) => Promise<T>)`. Abre a transação, faz `SELECT … FOR UPDATE` no torneio (via `tx.$queryRaw`), carrega o motor, executa `fn`, grava `estadoPareamento` e atualiza a classificação.

- [ ] **Passo 1:** escrever `tests/int/torneio-andamento.test.ts`, com o helper `torneioIniciado(tipo, nJogadores, qtdeRodadas)`.

  **Teste `lancarResultado grava resultado e atualiza pontos`:** depois de `1-0`, as brancas têm `pontos === 1`.

  **Teste `lancarResultado com wo grava wo=true`.**

  **Teste `W.O. com empate é recusado`:** lança `WO_INVALIDO`.

  **Teste `corrigir resultado`:** lança `1-0`, depois `0-1`, e os pontos refletem o `0-1`. Na implementação, a correção usa `limparResultado` antes do novo lançamento.

  **Teste `lancarResultado em rodada anterior é recusado`:** lança `RODADA_ENCERRADA`.

  **Teste `lancarResultado em partida bye é recusado`:** lança `PARTIDA_BYE`.

  **Teste `gerarProximaRodada exige rodada completa`:** lança `RODADA_INCOMPLETA`.

  **Teste `gerarProximaRodada cria rodada 2`:** `rodadaAtual === 2`.

  **Teste `clique duplo`:**
  - duas chamadas `gerarProximaRodada(id, 1)` em `Promise.allSettled`;
  - exatamente uma é resolvida e a outra lança `RODADA_JA_GERADA`;
  - existem só 2 rodadas.

  **Teste `finalizarTorneio`:**
  - exige rodada completa;
  - muda o status para `FINALIZADO`;
  - `ordem === 1` é o campeão.

  **Teste `SEM_EMPARCEIRAMENTO propaga e permite finalizar`:** suíço de 3 jogadores e 2 rodadas, com uma retirada que impede emparceirar. `gerarProximaRodada` lança `SEM_EMPARCEIRAMENTO`, e `finalizarTorneio` funciona.

  **Teste `incluirJogadorAtrasado no suíço`:**
  - cria a inscrição com `ativo=true` e 0 ponto;
  - a rodada seguinte o inclui.

  **Teste `incluirJogadorAtrasado em pontos corridos lança ATRASADO_SO_SUICO`.**

  **Teste `retirarJogador com partida pendente dá W.O. ao adversário`:** a partida fica com `wo=true` e a vitória do adversário.

  **Teste `retirarJogador é definitivo`:**
  - `ativo=false`;
  - corrigir um resultado de partida dele lança `JOGADOR_RETIRADO`.

- [ ] **Passo 2:** rodar `npm run test:int -- torneio-andamento`. Deve falhar.

- [ ] **Passo 3:** implementar as funções com `comMotor`.

  **Guarda contra clique duplo:** `gerarProximaRodada` compara `torneio.rodadaAtual` com `rodadaEsperada` depois do `FOR UPDATE`. Se forem diferentes, lança `RODADA_JA_GERADA`.

  **Retirada com partida pendente:** se o retirado tem partida sem resultado na rodada atual, `retirarJogador` faz primeiro o `lancarResultado` dessa partida, com a vitória do adversário e `wo=true`, e só depois chama `motor.retirar`.

- [ ] **Passo 4:** rodar `npm run test:int`. Todos os testes de integração devem passar.

- [ ] **Passo 5:** commit `feat: serviço de torneio — resultados, rodadas, atrasados e retirada`.

---

### Tarefa 6: Autenticação (Better Auth), vínculo conta↔jogador e e-mail

**Arquivos:**
- Criar:
  - autenticação: `lib/auth.ts`, `lib/auth-client.ts`, `lib/sessao.ts`, `lib/vinculo.ts` e `app/api/auth/[...all]/route.ts`;
  - e-mail e script: `lib/email.ts` e `scripts/criar-admin.ts`;
  - testes: `tests/int/vinculo.test.ts` e `tests/int/sessao.test.ts`.

**Interfaces:**
- Produz:
  - `auth`, configurado com:
    - `prismaAdapter(prisma, { provider: 'mysql' })`;
    - `emailAndPassword: { enabled: true, minPasswordLength: 8, sendResetPassword }`;
    - `socialProviders.google` **só** se `GOOGLE_CLIENT_ID` estiver definido;
    - `user.additionalFields.role`, com `input: false` e padrão `'USUARIO'`;
    - `databaseHooks.user.create.after` chamando `aoCriarUsuario(user)`;
    - o plugin `nextCookies()`.
  - `authClient`, com `signIn`, `signUp`, `signOut`, `requestPasswordReset` e `resetPassword`.
  - `googleHabilitado: boolean`, exportado para a UI.
  - Em `lib/vinculo.ts`: `aoCriarUsuario(user: { id: string; name: string; email: string; emailVerified: boolean }): Promise<void>`.
  - Em `lib/sessao.ts`:
    - `obterSessao(): Promise<{ usuario: { id, nome, email, papel }, jogador: Jogador | null } | null>`;
    - `exigirSessao()`, que redireciona para `/entrar`;
    - `exigirAdmin()`, que lança `ErroDominio('NAO_AUTORIZADO')` em actions. Nos layouts, redirecionar.
  - Em `lib/email.ts`: `enviarEmail(m: { para: string; assunto: string; html: string }): Promise<void>`. Sem `SMTP_HOST`, faz `console.info` com o conteúdo.
  - Script: `npm run criar-admin -- --email x [--senha y --nome z]`, executado via `tsx`.

- [ ] **Passo 1:** escrever `tests/int/vinculo.test.ts`.

  **Teste `Google (emailVerified=true) com e-mail de jogador sem conta → liga ao existente`:** não cria jogador novo, e `usuarioId` é preenchido.

  **Teste `e-mail/senha (emailVerified=false) com e-mail já usado → cria jogador novo sem e-mail`:** o jogador antigo continua sem `usuarioId`.

  **Teste `e-mail novo → cria jogador com nome e email, sexo null`.**

  **Teste `Google com e-mail de jogador que já tem conta → cria jogador novo sem e-mail`.**

  Escrever também `tests/int/sessao.test.ts`. Com a sessão mockada (`vi.mock('next/headers')` e `auth.api.getSession`):
  - `exigirAdmin` lança `NAO_AUTORIZADO` para o papel `USUARIO`;
  - `exigirAdmin` passa para `ADMIN`.

- [ ] **Passo 2:** rodar `npm run test:int -- vinculo sessao`. Deve falhar.

- [ ] **Passo 3:** instalar `better-auth`, `nodemailer`, `@types/nodemailer` e `tsx`. Implementar seguindo a documentação de Next.js e Prisma do Better Auth.

  **Recuperação de senha:** `sendResetPassword` chama `enviarEmail` com o link `url`, em português.

  **Script `criar-admin`:**
  - se o usuário existe, atualiza o `role` para `ADMIN`;
  - senão, exige `--senha`, cria com `auth.api.signUpEmail` (o hook cria o jogador) e promove a admin.

  **Divergência de nomes:** se o Better Auth gerar nomes de modelo diferentes de `User`, `Session`, `Account` e `Verification`, ajuste o `limparBanco` da Tarefa 2.

- [ ] **Passo 4:** rodar `npm run test:int`, que deve passar. Rodar `npm run criar-admin -- --email admin@teste.local --senha 'Senha123!' --nome Admin` contra o banco de desenvolvimento. Deve imprimir "admin criado".

- [ ] **Passo 5:** commit `feat: autenticação com Better Auth e vínculo de conta a jogador`.

---

### Tarefa 7: Serviços de jogadores, conta e usuários

**Arquivos:**
- Criar: `lib/jogadores.ts`, `lib/usuarios.ts`, `tests/int/jogadores.test.ts` e `tests/int/usuarios.test.ts`.

**Interfaces:**
- Produz, em `lib/jogadores.ts`:
  ```ts
  export interface DadosJogador { nome: string; sexo: 'M'|'F'; email?: string|null; rating?: number|null;
    dataNascimento?: Date|null; cpf?: string|null }
  export const esquemaJogador: z.ZodType<DadosJogador> // cpf validado com cpfValido e normalizado
  ```
  - `criarJogador(d: DadosJogador): Promise<{ id: string }>`. E-mail ou CPF duplicado lança `EMAIL_EM_USO` ou `CPF_EM_USO`.
  - `atualizarJogador(id: string, d: Partial<DadosJogador>): Promise<void>`
  - `excluirJogador(id: string): Promise<void>`. Com inscrições, lança `JOGADOR_COM_INSCRICOES`.
  - `buscarJogadores(termo: string): Promise<Jogador[]>`. Busca por nome ou e-mail, sem distinção de acento e caixa, com até 50 resultados.
  - `completarCadastroConta(usuarioId: string, d: DadosJogador): Promise<{ aviso?: string }>`. Grava no jogador da conta os dados do formulário de cadastro ou de completar perfil. Quando o CPF ou o e-mail já pertence a outro jogador, **omite** esse campo e devolve o aviso `'Encontramos um cadastro com seus dados. Procure o organizador para vincular seu histórico.'`.
- Produz, em `lib/usuarios.ts`:
  - `listarUsuarios(): Promise<…>`
  - `definirPapel(usuarioId: string, papel: 'ADMIN'|'USUARIO'): Promise<void>`. Remover o último admin lança `ULTIMO_ADMIN`.
  - `vincularContaAJogador(usuarioId: string, jogadorDestinoId: string): Promise<void>`

- [ ] **Passo 1:** escrever os testes.

  **Testes de `tests/int/jogadores.test.ts`:**
  - `CPF inválido é recusado`;
  - `CPF duplicado lança CPF_EM_USO`;
  - `excluir jogador com inscrição lança JOGADOR_COM_INSCRICOES`;
  - `completarCadastroConta com CPF de outro jogador grava o resto e devolve aviso`.

  **Testes de `tests/int/usuarios.test.ts`:**
  - `definirPapel recusa remover o último admin`;
  - `vincularContaAJogador`:
    - o jogador da conta, com 1 inscrição no torneio A, é fundido no destino, que tem inscrição no torneio B;
    - o destino fica com `usuarioId` e as duas inscrições;
    - o jogador de origem é apagado;
    - campos nulos no destino são preenchidos com os da origem.
  - `vincular com inscrição dos dois no mesmo torneio lança INSCRICAO_CONFLITANTE`;
  - `vincular a destino que já tem conta lança JOGADOR_JA_VINCULADO`.

- [ ] **Passo 2:** rodar `npm run test:int -- jogadores usuarios`. Deve falhar.

- [ ] **Passo 3:** implementar. `vincularContaAJogador` roda numa transação. Ela move `TorneioJogador.jogadorId` da origem para o destino, apaga a origem e só então grava `usuarioId` no destino, por causa da restrição unique.

- [ ] **Passo 4:** rodar `npm run test:int`, que deve passar.

- [ ] **Passo 5:** commit `feat: serviços de jogadores e usuários`.

---

### Tarefa 8: Consultas públicas e de admin (DTOs sem dados privados)

**Arquivos:**
- Criar: `lib/torneio/consultas.ts` e `tests/int/consultas.test.ts`.

**Interfaces:**
- Produz:
  ```ts
  export interface TorneioResumo { id; nome; tipo; ritmo; dataInicio: Date; status; rodadaAtual; totalRodadas: number | null; qtdeInscritos: number }
  export interface JogadorPublico { torneioJogadorId: string; nome: string; rating: number; pontos: number; posicao: number; ativo: boolean;
    desempates: { medianBuchholz: number; buchholz: number; sonnebornBerger: number } | null }
  export interface PartidaPublica { id: string; brancas: { nome: string }; negras: { nome: string } | null; resultado: string | null; wo: boolean }
  export interface TorneioPublico extends TorneioResumo { descricao: string | null; inscricoesAbertas: boolean;
    classificacao: JogadorPublico[]; rodadas: { numero: number; dataInicio: Date; partidas: PartidaPublica[] }[] }
  ```
  - `listarTorneios(f: { busca?: string; incluirFinalizados?: boolean }): Promise<TorneioResumo[]>`. A ordem é: em andamento, depois criados por `dataInicio` crescente, depois finalizados por data decrescente.
  - `obterTorneioPublico(id: string): Promise<TorneioPublico | null>`
  - `obterTorneioAdmin(id: string)`. Devolve o mesmo, mais os ids de partidas e de `TorneioJogador`, o `ratingInscricao` e o `jogadorId`.
  - `minhaInscricao(torneioId: string, jogadorId: string): Promise<boolean>`
  - `meusTorneios(jogadorId: string): Promise<TorneioResumo[]>`

  `totalRodadas` vem do motor quando o torneio já começou. Antes do início, é `qtdeRodadas` no suíço e `null` nos pontos corridos.

- [ ] **Passo 1:** escrever os testes.

  **Teste `obterTorneioPublico não expõe dados privados`:**
  - jogador com `cpf: '52998224725'`, `email: 'ana@x.com'`, `sexo: 'F'` e `dataNascimento`;
  - `JSON.stringify(resultado)` não contém `'52998224725'`, `'ana@x.com'`, `'"sexo"'`, `'dataNascimento'` nem `'"email"'`.

  **Teste `classificação ordenada por ordem`.**

  **Teste `busca sem acento encontra 'Torneio do João'` com o termo `joao`.**

  **Teste `listarTorneios sem incluirFinalizados omite FINALIZADO`.**

- [ ] **Passo 2:** rodar `npm run test:int -- consultas`. Deve falhar.

- [ ] **Passo 3:** implementar com `select` explícito do Prisma. Nunca usar `include` do jogador inteiro.

- [ ] **Passo 4:** rodar `npm run test:int`, que deve passar.

- [ ] **Passo 5:** commit `feat: consultas de torneio com DTOs públicos`.

---

### Tarefa 9: Identidade visual, layout base e página inicial

**Arquivos:**
- Criar e modificar: `app/layout.tsx`, `app/globals.css`, `app/page.tsx`, `components/logo.tsx`, `components/cabecalho.tsx`, `components/rodape.tsx`, `components/cartao-torneio.tsx` e `components/ui/*` (shadcn).

**Interfaces:**
- Consome: `obterSessao()` e `listarTorneios()`.
- Produz:
  - `<Logo tamanho="sm" | "lg" />`;
  - `<Cabecalho />`, um Server Component que mostra:
    - para todos: links Torneios e Entrar;
    - para usuários logados: Meu perfil e Sair;
    - para admins, também o menu Admin, com Novo torneio, Jogadores e Usuários;
  - `<CartaoTorneio torneio={TorneioResumo} />`;
  - as classes do tema (`bg-fundo`, `bg-superficie`, `border-borda`, `text-texto`, `text-secundario`, `bg-cabecalho`, `text-destaque`, `bg-destaque`, `font-titulo` e `font-corpo`) definidas em `@theme` no `globals.css`.

- [ ] **Passo 1:** iniciar o shadcn com `npx shadcn@latest init` e adicionar `button`, `input`, `label`, `select`, `tabs`, `table`, `dialog`, `dropdown-menu`, `sonner`, `badge`, `card`, `checkbox` e `textarea`.

  Mapear as variáveis do shadcn para as cores da direção A:
  - `--primary` = destaque;
  - `--background` = fundo;
  - `--card` = superfície;
  - `--border` = borda.

  Fontes via `next/font/google`: Libre Baskerville (títulos) e Inter (corpo).

- [ ] **Passo 2:** implementar o cabeçalho conforme o mockup `.superpowers/brainstorm/*/content/direcao-visual.html`, opção A:
  - fundo `#1d1812`, logo a 40px de altura, "XadrezMineiros" em serifa;
  - borda inferior de 4px em `#a9711a`;
  - no celular, a navegação vira um menu suspenso.

  A página inicial tem:
  - logo grande centralizado sobre o fundo creme;
  - abaixo, as seções "Em andamento" e "Próximos torneios" com cartões, e o link "Ver todos".

  O `<Toaster />` do sonner fica no layout.

- [ ] **Passo 3:** verificar com `npm run build` e `npm run dev`. Abrir `http://localhost:3000` em 1280px e em 375px e conferir no navegador (claude-in-chrome ou chrome-devtools) que o logo aparece, que nada transborda em 375px e que as cores batem com a direção A. Tirar um screenshot de cada largura.

- [ ] **Passo 4:** commit `feat: identidade visual Clube clássico, cabeçalho e página inicial`.

---

### Tarefa 10: Páginas públicas e de conta

**Arquivos:**
- Criar:
  - torneios: `app/torneios/page.tsx`, `app/torneios/[id]/page.tsx` e `app/torneios/[id]/inscricao.tsx`;
  - entrada e senha: `app/entrar/page.tsx`, `app/criar-conta/page.tsx`, `app/recuperar-senha/page.tsx` e `app/redefinir-senha/page.tsx`;
  - pós-login e perfil: `app/apos-login/page.tsx`, `app/perfil/page.tsx` e `app/perfil/completar/page.tsx`;
  - componentes e actions: `components/tabela-classificacao.tsx`, `components/lista-rodadas.tsx`, `app/actions/conta.ts` e `app/actions/inscricao.ts`.

**Interfaces:**
- Consome: `obterTorneioPublico`, `listarTorneios`, `minhaInscricao`, `meusTorneios`, `inscreverJogador`, `cancelarInscricao`, `completarCadastroConta`, `authClient`, `googleHabilitado`, `obterSessao` e `executarAcao`.
- Produz:
  - em `app/actions/conta.ts`:
    - `criarConta(form: FormData): Promise<ResultadoAcao<{ aviso?: string }>>`. Chama `auth.api.signUpEmail` e depois `completarCadastroConta`.
    - `salvarPerfil(form: FormData): Promise<ResultadoAcao<{ aviso?: string }>>`
  - em `app/actions/inscricao.ts`:
    - `inscrever(torneioId: string): Promise<ResultadoAcao>`, que retorna o código `PERFIL_INCOMPLETO` quando falta o sexo;
    - `cancelar(torneioId: string): Promise<ResultadoAcao>`.
  - `<TabelaClassificacao linhas={JogadorPublico[]} mostrarDesempates />`
  - `<ListaRodadas rodadas={…} />`

  As duas actions de inscrição usam o jogador da sessão e `porAdmin: false`.

- [ ] **Passo 1:** implementar a lista `/torneios`:
  - busca com debounce, atualizando `?busca=` na URL;
  - checkbox "Mostrar finalizados".

  Implementar a página `/torneios/[id]`:
  - cabeçalho com nome, badge "Rodada X de Y", status, tipo, ritmo, data (`formatarDataHora`) e quantidade de inscritos;
  - abas Classificação, Rodadas e Inscritos;
  - classificação com posição, nome, rating, pontos e desempates. Retirados aparecem esmaecidos com o rótulo "retirado", e o campeão de torneio finalizado é destacado;
  - rodadas da mais recente para a mais antiga, mostrando "½–½", "1–0 (W.O.)" e "folga" para bye;
  - no celular, as colunas viram pilha.

  O botão de inscrição aparece só para usuário logado, com status `CRIADO` e `inscricoesAbertas`:
  - se a action devolver `PERFIL_INCOMPLETO`, redireciona para `/perfil/completar?voltar=/torneios/[id]`;
  - sucesso e erro aparecem em toast.

- [ ] **Passo 2:** implementar as páginas de conta.

  **`/entrar`:**
  - e-mail e senha;
  - o botão "Entrar com Google" aparece só com `googleHabilitado`, com `callbackURL: '/apos-login'`;
  - links para criar conta e recuperar senha.

  **`/criar-conta`:**
  - campos nome, sexo (select M/F), e-mail, senha (mínimo 8), rating, data de nascimento e CPF (os três últimos opcionais);
  - em caso de aviso, mostra um toast persistente e redireciona para `/`.

  **Recuperação de senha:**
  - `/recuperar-senha` usa `authClient.requestPasswordReset({ email, redirectTo: '/redefinir-senha' })`;
  - `/redefinir-senha` lê o `?token=` e usa `authClient.resetPassword`.

  **`/apos-login`:** se `jogador.sexo` for nulo, redireciona para `/perfil/completar`; senão, para `/`.

  **`/perfil`:**
  - edita os próprios dados (o e-mail de login não muda aqui);
  - mostra a lista "Meus torneios".

- [ ] **Passo 3:** verificar com `npm run build` e `npm run dev`, percorrendo no navegador:
  1. criar conta;
  2. sair;
  3. entrar;
  4. pedir a recuperação de senha e conferir o link impresso no console do `npm run dev`;
  5. redefinir a senha;
  6. entrar com a senha nova.

  Conferir também a página de torneio em 375px. A inscrição só pode ser verificada depois da Tarefa 11, que permite criar torneios.

- [ ] **Passo 4:** commit `feat: páginas públicas de torneio e fluxo de conta`.

---

### Tarefa 11: Área do admin, torneios

**Arquivos:**
- Criar:
  - layout e páginas: `app/admin/layout.tsx`, `app/admin/torneios/novo/page.tsx`, `app/admin/torneios/[id]/page.tsx` e `app/admin/torneios/[id]/editar/page.tsx`;
  - componentes: `components/admin/form-torneio.tsx`, `components/admin/partida-resultado.tsx`, `components/admin/inscritos-admin.tsx` e `components/admin/seletor-jogador.tsx`;
  - actions: `app/actions/torneio.ts`.

**Interfaces:**
- Consome: todos os serviços das Tarefas 4, 5 e 7, além de `obterTorneioAdmin` e `exigirAdmin`.
- Produz, em `app/actions/torneio.ts`, as actions a seguir. Todas chamam `exigirAdmin()`, rodam dentro de `executarAcao` e chamam `revalidatePath` para `/torneios/[id]` e `/admin/torneios/[id]`.
  - `salvarTorneio(id: string | null, form: FormData)`
  - `excluirTorneioAcao(id)`
  - `iniciarTorneioAcao(id)`
  - `lancarResultadoAcao(partidaId, resultado, wo)`
  - `gerarProximaRodadaAcao(torneioId, rodadaEsperada)`
  - `finalizarTorneioAcao(id)`
  - `inscreverAdminAcao(torneioId, jogadorId)`
  - `criarEInscreverAcao(torneioId, form)`. Cria o jogador sem conta e o inscreve. Depois do início, usa `incluirJogadorAtrasado`.
  - `removerInscritoAcao(torneioId, jogadorId)`
  - `retirarJogadorAcao(torneioId, torneioJogadorId)`
  - `ajustarRatingAcao(torneioJogadorId, rating)`

- [ ] **Passo 1:** escrever `app/admin/layout.tsx`. Ele chama `obterSessao()` e redireciona quem não é admin para `/entrar`.

  O formulário de torneio tem:
  - nome, descrição, tipo e ritmo;
  - "Rodadas" (suíço) ou "Turnos (1 ou 2)" (pontos corridos), com o rótulo trocando conforme o tipo;
  - data e hora (`datetime-local`, lido com `lerDataHoraLocal`) e o switch "Inscrições abertas";
  - depois do início, os campos travados ficam desabilitados.

- [ ] **Passo 2:** implementar a tela de gerenciamento, conforme o mockup `.superpowers/brainstorm/*/content/telas.html`.

  **Abas:** Rodada atual, Classificação, Jogadores, Rodadas anteriores e Configurações.

  **Rodada atual:**
  - cada partida tem os botões `1-0`, `½`, `0-1` e `W.O.`. O W.O. abre uma escolha de quem venceu;
  - o resultado marcado fica destacado e um clique em outro botão corrige;
  - a contagem "N de M com resultado" aparece;
  - o botão "Gerar rodada N+1" fica desabilitado até a rodada estar completa e envia `rodadaEsperada`;
  - na última rodada, o botão vira "Finalizar torneio";
  - se `gerarProximaRodadaAcao` devolver `SEM_EMPARCEIRAMENTO`, aparece um aviso e o botão "Finalizar torneio".

  **Jogadores:**
  - antes do início: `seletor-jogador`, que busca jogadores existentes, mais "Criar jogador sem conta" (nome, sexo, rating, e-mail, nascimento e CPF);
  - o rating de inscrição de cada inscrito é editável, e há a opção de remover inscrito;
  - depois do início: "Incluir jogador atrasado" (só no suíço) e "Retirar", com um diálogo de confirmação explicando que é definitivo e que uma partida pendente vira W.O.

  **Configurações:**
  - editar o torneio;
  - o botão "Iniciar torneio", com diálogo de confirmação;
  - o botão "Excluir", visível só com status `CRIADO` e com confirmação.

  **Mensagens:** códigos de `ErroDominio` aparecem em toast, com mensagens em português definidas num mapa `mensagensErro` em `lib/erros.ts`.

- [ ] **Passo 3:** verificar com `npm run build` e `npm run dev`. Fluxo no navegador, logado como admin:
  1. criar um suíço de 3 rodadas;
  2. criar 5 jogadores sem conta e inscrevê-los;
  3. iniciar e conferir o bye;
  4. lançar resultados, incluindo ½ e um W.O.;
  5. corrigir um resultado;
  6. gerar a rodada 2;
  7. incluir um jogador atrasado;
  8. retirar um jogador com partida pendente e conferir o W.O. automático;
  9. finalizar;
  10. conferir a página pública.

  Repetir com pontos corridos de 2 turnos e 4 jogadores. Conferir também em 375px.

- [ ] **Passo 4:** commit `feat: área do admin para gerenciar torneios`.

---

### Tarefa 12: Área do admin, jogadores e usuários

**Arquivos:**
- Criar: `app/admin/jogadores/page.tsx`, `app/admin/usuarios/page.tsx`, `components/admin/form-jogador.tsx` e `app/actions/admin.ts`.

**Interfaces:**
- Consome: `buscarJogadores`, `criarJogador`, `atualizarJogador`, `excluirJogador`, `listarUsuarios`, `definirPapel`, `vincularContaAJogador`, `auth.api.requestPasswordReset` e `exigirAdmin`.
- Produz, em `app/actions/admin.ts`: `salvarJogadorAcao`, `excluirJogadorAcao`, `definirPapelAcao`, `vincularContaAcao` e `enviarRedefinicaoSenhaAcao(email)`.

- [ ] **Passo 1:** implementar a página **Jogadores**:
  - tabela com nome, sexo, rating, e-mail, nascimento, CPF formatado e o selo "tem conta";
  - busca;
  - diálogo para criar e editar;
  - botão de excluir, com o erro `JOGADOR_COM_INSCRICOES` aparecendo em toast.

  Implementar a página **Usuários**:
  - tabela com nome, e-mail, papel e jogador vinculado;
  - ações "Tornar admin" e "Remover admin";
  - "Enviar redefinição de senha";
  - "Vincular a jogador", que abre o `seletor-jogador` filtrado por jogadores sem conta.

- [ ] **Passo 2:** verificar no navegador:
  1. criar uma conta comum com um e-mail que já pertence a um jogador sem conta e ver o aviso;
  2. como admin, vincular essa conta ao jogador antigo e conferir que as inscrições foram fundidas;
  3. tentar remover o próprio papel sendo o único admin e conferir que é recusado.

- [ ] **Passo 3:** commit `feat: área do admin para jogadores e usuários`.

---

### Tarefa 13: Teste de ponta a ponta, documentação e verificação final

**Arquivos:**
- Criar: `playwright.config.ts`, `tests/e2e/global-setup.ts` e `tests/e2e/fluxo-principal.spec.ts`.
- Modificar: `README.md`, `CLAUDE.md` e `package.json` (o script `test:e2e`).

**Interfaces:**
- Consome: a aplicação inteira e `scripts/criar-admin.ts`.

- [ ] **Passo 1:** instalar `@playwright/test` e rodar `npx playwright install chromium`.

  **`playwright.config.ts`:**
  - o `webServer` roda `npm run build && npm start` com `DATABASE_URL=$DATABASE_URL_TEST` e `PORT=3100`;
  - `baseURL` é `http://localhost:3100`.

  **`global-setup`:**
  - roda `prisma migrate reset --force` no banco de teste;
  - roda `criar-admin` com `admin@e2e.local` e `Senha123!`.

- [ ] **Passo 2:** escrever `tests/e2e/fluxo-principal.spec.ts`.

  **Teste `admin conduz um suíço de 2 rodadas até o campeão`:**
  1. login como admin;
  2. criar o torneio "E2E Suíço", com 2 rodadas e inscrições abertas;
  3. criar 4 jogadores sem conta, A (2000), B (1900), C (1800) e D (1700), e inscrevê-los;
  4. iniciar;
  5. lançar `1-0` nas duas partidas e gerar a rodada 2;
  6. lançar `1-0` nas duas e finalizar;
  7. abrir `/torneios/[id]` sem login e esperar o 1º lugar com 2 pontos, destacado como campeão;
  8. esperar que a página não contenha "@" (nenhum e-mail exposto).

  **Teste `usuário cria conta e se inscreve`:**
  1. criar conta com sexo F;
  2. abrir um torneio com inscrições abertas;
  3. clicar em "Inscrever-se" e ver o próprio nome na aba Inscritos.

- [ ] **Passo 3:** rodar `npm run test:e2e`, que deve passar.

- [ ] **Passo 4:** reescrever o `CLAUDE.md` para a nova stack:
  - os comandos `dev`, `build`, `lint`, `typecheck`, `test`, `test:int`, `test:e2e`, `criar-admin` e o Docker;
  - a arquitetura `lib/` → `app/actions` → páginas;
  - `MotorTorneio` e o `estadoPareamento`;
  - as regras de privacidade e autorização.

  Atualizar o `README.md` com:
  - o passo a passo local da spec;
  - a criação das credenciais Google, mostrando a URL de callback `http://localhost:3000/api/auth/callback/google`.

- [ ] **Passo 5:** verificação final. Todos estes comandos devem passar sem erros: `npm run lint`, `npm run typecheck`, `npm test`, `npm run test:int`, `npm run build` e `npm run test:e2e`.

  Conferir no navegador, em 375px, as telas de início, página do torneio e gerenciar torneio.

- [ ] **Passo 6:** commit `test: fluxo principal ponta a ponta; docs da nova stack`.
