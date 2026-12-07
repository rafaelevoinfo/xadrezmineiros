# Página inicial com tabuleiro 3D — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Trocar a página inicial por brasão + texto original + botões (Torneios e redes) + um tabuleiro 3D que refaz em loop a Partida da Ópera.

**Architecture:** A lógica da partida (lances, casas, linha do tempo) é TypeScript puro em `lib/xadrez3d/`, testada no Vitest. O 3D é um componente cliente com react-three-fiber, carregado por `next/dynamic` (`ssr: false`) só na página inicial; um invólucro decide entre canvas e imagem parada (reduzir movimento, sem WebGL, carregando, falha). O modelo "A Beautiful Game" vai comprimido para `public/modelos/`.

**Tech Stack:** Next.js 16 (App Router), React 19, Tailwind 4, `three`, `@react-three/fiber`, `@react-three/drei`, `@gltf-transform/cli` (só em desenvolvimento, via `npx`), Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-07-pagina-inicial-3d-design.md`

## Global Constraints

- Textos exatos: título **"Junte-se a nós e evolua!"**; descrição **"XadrezMineiros é um grupo de pessoas de Mineiros-GO apaixonadas pelo jogo de xadrez que se reuniram em prol da evolução mútua e disseminação do esporte."**
- Links: WhatsApp `https://wa.me/5564999117835?text=Olá, tenho interesse em saber mais sobre o grupo XadrezMineiros!` (texto codificado com `encodeURIComponent`); Facebook `https://www.facebook.com/XadrezMineiros-101407585326095`; Instagram `https://www.instagram.com/xadrezmineiros`.
- Crédito sob o tabuleiro: "Modelo 3D: A Beautiful Game — MaterialX Project / Ed Mackey, CC BY 4.0", com link para `https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/ABeautifulGame`.
- `public/modelos/xadrez.glb` ≤ 5 MB; o GLB original (43 MB) nunca entra no repositório.
- three.js só pode ser carregado na página inicial (`next/dynamic`, `ssr: false`).
- Lance ≈ 1,2 s; pausa no mate ≈ 4 s; depois recomeça da posição inicial.
- Alvos clicáveis ≥ 44×44 px; ícones de redes com `aria-label` e `target="_blank" rel="noopener noreferrer"`.
- Código e textos em português; `npm run lint`, `npm run typecheck`, `npm test` passam antes de cada commit. Commits na `master` só locais: **push só com OK do dono** (push na master publica em produção).

## Review Focus

1. Usuário com "reduzir movimento" → só a imagem parada, sem baixar three.js nem o modelo (teste e2e na Task 5).
2. Modelo não carrega (404/rede lenta) → a imagem parada continua, sem erro na tela (Task 3, `onError` → estado `falhou`; verificado manualmente com o arquivo renomeado).
3. Fim do loop → peças capturadas voltam e a posição inicial é restaurada exatamente (teste unitário `posicaoNoLance(0)` após ciclo, Task 1).
4. Celular 375 px → sem rolagem horizontal; tabuleiro quadrado e inteiro na tela (e2e Task 5).
5. Aba em segundo plano / tabuleiro fora da tela → animação parada (`frameloop="never"`), retomando do ponto certo pela linha do tempo baseada em tempo acumulado ativo (Task 3).

---

### Task 1: Lógica da partida (TypeScript puro)

**Files:**
- Create: `lib/xadrez3d/partida.ts`, `lib/xadrez3d/casas.ts`, `lib/xadrez3d/tempo.ts`
- Test: `tests/unit/xadrez3d.test.ts`

**Interfaces:**
- Produces:
  - `type Casa = \`${'a'|'b'|'c'|'d'|'e'|'f'|'g'|'h'}${1|2|3|4|5|6|7|8}\``
  - `type IdPeca = string` (ex.: `'King_W'`, `'Pawn_W1'`, `'Castle_B2'` — peões sem o `_Body`/`_Top`)
  - `type Movimento = { de: Casa; para: Casa }`; `type Lance = { movimentos: Movimento[]; captura?: Casa }` (o roque tem 2 movimentos; `captura` é a casa da peça capturada).
  - `LANCES: Lance[]` (33 meios-lances da Partida da Ópera, abaixo)
  - `POSICAO_INICIAL: Record<Casa, IdPeca>` — montada por `mapearCasas` em tempo de execução; no teste, usar a posição padrão.
  - `posicaoNoLance(inicial: Record<Casa, IdPeca>, n: number): Record<Casa, IdPeca>` — aplica os `n` primeiros meios-lances; lança `Error` se um movimento sai de casa vazia ou cai em casa da mesma cor sem ser captura.
  - `mapearCasas(pecas: { id: IdPeca; x: number; z: number }[]): Record<Casa, IdPeca>` — agrupa os x e z distintos (tolerância 1e-3) em 8 colunas e 8 fileiras; fileira 1 = z dos peões brancos −1 passo; coluna "e" = coluna do `King_W` (define o sentido a→h).
  - `estadoNoTempo(segundos: number): { lance: number; progresso: number; pausado: boolean }` com `DURACAO_LANCE = 1.2`, `PAUSA_MATE = 4`, `PAUSA_INICIO = 1`; ciclo = `PAUSA_INICIO + 33 * DURACAO_LANCE + PAUSA_MATE`; `segundos` acima do ciclo volta ao começo (módulo).

Lances (de → para), na ordem:
```
e2e4 e7e5 | g1f3 d7d6 | d2d4 c8g4 | d4e5x e5 g4f3x f3 | d1f3x f3 d6e5x e5 | f1c4 g8f6 | f3b3 d8e7 |
b1c3 c7c6 | c1g5 b7b5 | c3b5x b5 c6b5x b5 | c4b5x b5 b8d7 | O-O-O: e1c1 + a1d1  a8d8 |
d1d7x d7 d8d7x d7 | h1d1 e7e6 | b5d7x d7 f6d7x d7 | b3b8 d7b8x b8 | d1d8 (mate)
```

- [ ] **Step 1: Escrever os testes**

```ts
// tests/unit/xadrez3d.test.ts
it('a partida tem 33 meios-lances e termina no mate de Morphy', () => {
  const final = posicaoNoLance(posicaoPadrao(), 33);
  expect(Object.keys(final).length).toBe(20);
  expect(final).toMatchObject({ c1: 'King_W', d8: 'Castle_W2', g5: 'Bishop_W1', e8: 'King_B', e6: 'Queen_B', b8: 'Knight_B2', f8: 'Bishop_B2', h8: 'Castle_B2', e5: expect.stringMatching(/^Pawn_B/) });
});
it('roque grande move rei e torre', () => {
  const p = posicaoNoLance(posicaoPadrao(), 23);
  expect(p.c1).toBe('King_W'); expect(p.d1).toBe('Castle_W1'); expect(p.e1).toBeUndefined();
});
it('lance inválido lança erro', () => {
  expect(() => posicaoNoLance({ e2: 'Pawn_W5' } as never, 2)).toThrow();
});
it('mapearCasas reconhece o sentido do tabuleiro pelo rei branco', () => { /* gera 32 peças com x = coluna*0.06, z = fileira*0.06 e também espelhado (x negativo); espera e1 = King_W nos dois */ });
it('estadoNoTempo: pausa inicial, lance 1 a meio, mate, e recomeço', () => {
  expect(estadoNoTempo(0.5)).toMatchObject({ lance: 0, pausado: true });
  expect(estadoNoTempo(1 + 0.6)).toMatchObject({ lance: 0, progresso: 0.5, pausado: false });
  expect(estadoNoTempo(1 + 33 * 1.2 + 1)).toMatchObject({ lance: 33, pausado: true });
  expect(estadoNoTempo(1 + 33 * 1.2 + 4 + 0.5)).toMatchObject({ lance: 0, pausado: true });
});
```
`posicaoPadrao()` é um helper do teste com os IDs do modelo: brancas `Castle_W1` a1, `Knight_W1` b1, `Bishop_W1` c1, `Queen_W` d1, `King_W` e1, `Bishop_W2` f1, `Knight_W2` g1, `Castle_W2` h1, `Pawn_W1..8` a2..h2; pretas iguais com `_B` nas fileiras 8 e 7. (Na posição final, `d8` é `Castle_W2` (h1 → d1 → d8; a `Castle_W1` do roque foi capturada em d7), `b8` é o `Knight_B2` (g8 → f6 → d7 → b8) e o `Bishop_W1` de c1 está em g5.)

- [ ] **Step 2:** `npm test -- xadrez3d` → falha (módulos não existem).
- [ ] **Step 3:** Implementar os três arquivos com as assinaturas acima.
- [ ] **Step 4:** `npm test` → tudo passa.
- [ ] **Step 5:** Commit `feat: lógica da Partida da Ópera para o tabuleiro 3D`.

### Task 2: Modelo 3D comprimido

**Files:**
- Create: `public/modelos/xadrez.glb`, `public/modelos/CREDITOS.md`

- [ ] **Step 1:** Baixar o original para fora do repositório (scratchpad): `https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Assets/main/Models/ABeautifulGame/glTF-Binary/ABeautifulGame.glb`.
- [ ] **Step 2:** `npx @gltf-transform/cli optimize <original> public/modelos/xadrez.glb --compress meshopt --texture-compress webp --texture-size 1024`.
- [ ] **Step 3:** Conferir: tamanho ≤ 5 MB (se passar, repetir com `--texture-size 512`); `npx @gltf-transform/cli inspect public/modelos/xadrez.glb` lista os 49 nós com os nomes originais (`King_W`, `Pawn_Body_W1`…).
- [ ] **Step 4:** `CREDITOS.md` com o crédito exato da Global Constraints e o link da licença CC BY 4.0.
- [ ] **Step 5:** Commit `feat: modelo 3D do tabuleiro comprimido (A Beautiful Game, CC BY 4.0)`.

### Task 3: Componente do tabuleiro 3D

**Files:**
- Modify: `package.json` (deps `three`, `@react-three/fiber`, `@react-three/drei`; devDep `@types/three`)
- Create: `components/inicio/cena-tabuleiro.tsx` (cliente, só o Canvas), `components/inicio/tabuleiro-animado.tsx` (cliente, invólucro)

**Interfaces:**
- Consumes: Task 1 (`LANCES`, `mapearCasas`, `posicaoNoLance`, `estadoNoTempo`), Task 2 (`/modelos/xadrez.glb`).
- Produces: `<TabuleiroAnimado />` (sem props) — a página só usa este.

- [ ] **Step 1:** Instalar as dependências (`npm install three @react-three/fiber @react-three/drei` e `npm install -D @types/three`).
- [ ] **Step 2: `CenaTabuleiro({ ativo, aoCarregar, aoFalhar })`** — `useGLTF('/modelos/xadrez.glb')` (meshopt ligado por padrão no drei). Ao carregar: agrupar `Pawn_Body_X`+`Pawn_Top_X` sob o ID `Pawn_X`; calcular `mapearCasas` com as posições iniciais; guardar a posição 3D de cada casa. A cada quadro, com o tempo **acumulado só enquanto `ativo`**, usar `estadoNoTempo` para posicionar: peças já movidas na casa final; a peça do lance atual interpolada (sobe em arco até ~0,5 casa de altura, `easeInOutCubic`); a capturada afunda (y desce) e some (`visible = false`) na segunda metade do lance; no recomeço tudo volta à posição inicial. Câmera em órbita lenta (~1 volta a cada 90 s) a ~35° de elevação, mirando o centro. Luz: `Environment preset="apartment"` + uma luz direcional quente. `frameloop={ativo ? 'always' : 'never'}`. Chamar `aoCarregar` após o primeiro quadro; erro do carregamento → `aoFalhar` (ErrorBoundary em volta do `Suspense`).
- [ ] **Step 3: `TabuleiroAnimado`** — estados `'parado' | 'carregando' | 'pronto' | 'falhou'`. No cliente: se `matchMedia('(prefers-reduced-motion: reduce)')` ou sem WebGL (`canvas.getContext('webgl2')` nulo) → fica `parado` e **não importa** a cena. Senão importa `CenaTabuleiro` com `next/dynamic({ ssr: false })`. A imagem parada `/modelos/xadrez-poster.webp` (Task 4) fica por baixo até `pronto` (fade de 300 ms). `ativo` = visível na tela (`IntersectionObserver`) **e** `document.visibilityState === 'visible'`. Contêiner `aspect-square w-full max-w-[560px]`, `data-estado={estado}`, e o crédito (Global Constraints) em `text-xs text-secundario` logo abaixo. Canvas com `aria-hidden` e um texto `sr-only`: "Animação: a Partida da Ópera, Morphy, Paris, 1858."
- [ ] **Step 4:** Verificar em `npm run dev`, numa página de teste temporária ou já na inicial: as peças fazem os 33 lances certos (conferir o roque e o mate), a partida recomeça limpa, e ao trocar de aba e voltar a animação continua do ponto onde parou. Com `public/modelos/xadrez.glb` renomeado: a imagem parada fica e não aparece erro.
- [ ] **Step 5:** `npm run lint && npm run typecheck && npm test`; commit `feat: tabuleiro 3D animado com a Partida da Ópera`.

### Task 4: Imagem parada (poster)

**Files:**
- Create: `scripts/gerar-poster.mjs`, `public/modelos/xadrez-poster.webp`

- [ ] **Step 1:** `scripts/gerar-poster.mjs` (Playwright, já no projeto): abre `http://localhost:3000/`, espera `[data-estado="pronto"]`, captura o elemento do canvas no instante 0 da partida (posição inicial; usar a query `?poster=1`, que `TabuleiroAnimado` repassa à cena para congelar o tempo em 0 e a câmera no ângulo inicial), salva PNG temporário e converte para WebP 1120×1120 com qualidade ~80 (a `sharp` já vem com o Next).
- [ ] **Step 2:** Rodar com o servidor de dev no ar: `node scripts/gerar-poster.mjs`; conferir o arquivo (≤ 150 KB) e abri-lo.
- [ ] **Step 3:** Commit `feat: imagem parada do tabuleiro para reduzir movimento e carregamento`.

### Task 5: Página inicial, redes sociais e rodapé

**Files:**
- Create: `components/redes-sociais.tsx`
- Modify: `app/page.tsx` (reescrita), `components/rodape.tsx`
- Test: `tests/e2e/inicio.spec.ts`

**Interfaces:**
- Consumes: `<TabuleiroAnimado />` (Task 3), `<Logo tamanho="lg" />` (existente).
- Produces: `<RedesSociais tamanho="md" | "sm" />`.

- [ ] **Step 1: Teste e2e (falha primeiro)**

```ts
test('página inicial mostra o texto do clube, redes e o tabuleiro', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1, name: 'Junte-se a nós e evolua!' })).toBeVisible();
  await expect(page.getByText('apaixonadas pelo jogo de xadrez')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Ver torneios' })).toHaveAttribute('href', '/torneios');
  for (const rede of ['WhatsApp', 'Facebook', 'Instagram'])
    await expect(page.getByRole('main').getByRole('link', { name: new RegExp(rede) })).toHaveAttribute('target', '_blank');
  await expect(page.getByText('Em andamento')).toHaveCount(0);
});
test('com reduzir movimento, só a imagem parada', async ({ browser }) => {
  const ctx = await browser.newContext({ reducedMotion: 'reduce', viewport: { width: 375, height: 812 } });
  const page = await ctx.newPage();
  await page.goto('/');
  await expect(page.locator('[data-estado="parado"]')).toBeVisible();
  await expect(page.locator('canvas')).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
```

- [ ] **Step 2:** `npm run test:e2e -- inicio` → falha.
- [ ] **Step 3: `RedesSociais`** — três `<a>` circulares (44×44 em `md`, 36×36 com área clicável de 44 em `sm`), traçados SVG do Simple Icons (CC0: `whatsapp`, `facebook`, `instagram`, copiados de `https://cdn.jsdelivr.net/npm/simple-icons/icons/<nome>.svg`). Repouso: ícone `text-fundo` sobre `bg-cabecalho`. Hover/foco: fundo da marca (`#25D366`, `#0866FF`, `#FF0069`) com ícone branco, exceto WhatsApp com ícone `text-cabecalho` (contraste ≥ 3:1); transição 200 ms. `aria-label`: "XadrezMineiros no WhatsApp", "… no Facebook", "… no Instagram".
- [ ] **Step 4: `app/page.tsx`** — sem consulta ao banco (remover `connection()` e `listarTorneios`). Grade `lg:grid-cols-2 items-center`: coluna 1 com `<Logo tamanho="lg">` (menor no celular: `max-w-[260px]`), `h1` com o título (font-titulo, 3xl/4xl), a descrição, e uma linha com o botão "Ver torneios" (ícone `TrophyIcon`, `bg-destaque text-white`, altura ≥ 44) seguido de `<RedesSociais tamanho="md" />`. Coluna 2: `<TabuleiroAnimado />`. O brasão passa a ser imagem (não mais o `h1`).
- [ ] **Step 5: Rodapé** — acrescentar `<RedesSociais tamanho="sm" />` ao lado dos links.
- [ ] **Step 6:** `npm run test:e2e -- inicio` → passa; `npm run lint && npm run typecheck && npm test` → passam.
- [ ] **Step 7:** Commit `feat: página inicial com tabuleiro 3D, texto original e redes sociais`.

### Task 6: Verificação final

- [ ] **Step 1:** `npm run build` passa; no relatório de rotas, `/torneios` e as demais não incluem o chunk do three.js (só `/`).
- [ ] **Step 2:** No navegador (desktop 1280 e celular 375): animação roda, roque e mate certos, crédito visível, sem rolagem horizontal; com reduzir movimento, imagem parada.
- [ ] **Step 3:** Mostrar ao dono localmente. Push na `master` (que publica em produção) só depois do OK dele.
