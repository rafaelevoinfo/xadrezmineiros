# Página inicial com tabuleiro 3D — design

## Intenção

O dono achou a página inicial "simplória". Ela passa a ser uma vitrine do clube: o brasão, uma frase e um
tabuleiro 3D que joga sozinho uma partida famosa. Os torneios saem da página inicial (continuam em
`/torneios`, no menu).

## Objetivos

- Página inicial = brasão + título e descrição + botões (Torneios e redes sociais) + tabuleiro 3D animado. Nada de listas de torneios.
- Visual coerente com o tema "Clube clássico" (madeira, dourado, creme).
- Leve o suficiente para não travar celular nem pesar nas outras páginas.

**Fora do escopo:** ícones no resto do site (próximo assunto, separado); interação com o tabuleiro (clicar,
arrastar peças); outras partidas.

**Seria um fracasso se:** a página demorar a aparecer, travar o celular, ou a animação mostrar lances
errados.

## Abordagens consideradas

| | Abordagem | Por que não / por que sim |
|---|---|---|
| **A (escolhida)** | Modelo 3D real "A Beautiful Game" (Khronos, CC BY 4.0) com three.js, peças animadas refazendo uma partida | Único caminho de 3D de verdade, pronto e com licença livre; combina com o tema |
| B | Vídeo pronto (Mixkit) | Filmagem real, não 3D, e não mostra uma partida |
| C | Cena da comunidade Spline | Nenhuma cena de xadrez com licença clara |
| D | Tabuleiro 2,5D com GSAP e peças SVG | Mais leve, mas não é 3D (peças planas) |

## Decisões

- **Modelo:** `ABeautifulGame.glb` (32 peças como nós separados: `King_W`, `Knight_B1`, `Pawn_Body_W3` +
  `Pawn_Top_W3`…). Comprimido em tempo de desenvolvimento com `gltf-transform` (texturas WebP até 1024 px,
  geometria com meshopt) para **≤ 5 MB**, servido de `public/modelos/xadrez.glb`. O original de 43 MB
  não vai para o repositório.
- **Partida:** a "Partida da Ópera" (Morphy × Duque de Brunswick e Conde Isouard, Paris, 1858), domínio
  público, 17 lances, com roque grande e mate. Lances escritos à mão como casa de origem → destino
  (inclui o roque: rei e torre), sem biblioteca de xadrez.
- **Animação:** cada lance ~1,2 s (peça sobe, desliza, assenta); peça capturada afunda e some; pausa de
  ~4 s no mate e a partida recomeça. Câmera gira bem devagar em volta do tabuleiro.
- **Tecnologia:** `three` + `@react-three/fiber` + `@react-three/drei` (decisão minha: é o jeito padrão de
  usar three.js em React). O componente 3D é carregado só no cliente e só na página inicial
  (`next/dynamic` com `ssr: false`), para não pesar nas outras páginas.
- **Quando não animar:** com "reduzir movimento" no sistema, sem WebGL ou enquanto o modelo carrega,
  mostra uma **imagem parada** do tabuleiro (gerada do próprio modelo). A animação pausa quando sai da tela
  ou a aba fica em segundo plano.
- **Layout:** desktop: brasão + título + descrição + botões à esquerda, tabuleiro à direita. Celular:
  brasão menor + texto + botões em cima, tabuleiro embaixo.
- **Crédito obrigatório (CC BY 4.0):** linha discreta sob o tabuleiro: "Modelo 3D: A Beautiful Game —
  MaterialX Project / Ed Mackey, CC BY 4.0", com link.

## Para quem implementa decidir

Iluminação, ângulo e velocidade exatos da câmera; altura do "pulo" das peças.

## Texto (decidido pelo dono: o da versão original do site, commit 41c4861)

- Título: **"Junte-se a nós e evolua!"**
- Descrição: **"XadrezMineiros é um grupo de pessoas de Mineiros-GO apaixonadas pelo jogo de xadrez que
  se reuniram em prol da evolução mútua e disseminação do esporte."**

## Redes sociais e botão Torneios (pedido do dono: voltar, com ícones melhores)

Abaixo da descrição, como na versão original, mas redesenhados:

- **Botão principal "Ver torneios"** (ícone de troféu do lucide), dourado, leva a `/torneios`.
- **Três botões redondos** para as redes do grupo, com as marcas oficiais em SVG do **Simple Icons**
  (CC0, sem dependência: os traçados ficam num componente `components/redes-sociais.tsx`). Em repouso,
  ícone creme sobre círculo escuro (cor do cabeçalho); ao passar o mouse/focar, o círculo assume a cor da
  marca. Alvos de 44×44 px, `aria-label` ("XadrezMineiros no Instagram"…), abrem em nova aba
  (`rel="noopener noreferrer"`).
- Links (os mesmos da versão original):
  - WhatsApp: `https://wa.me/5564999117835?text=Olá, tenho interesse em saber mais sobre o grupo XadrezMineiros!`
  - Facebook: `https://www.facebook.com/XadrezMineiros-101407585326095`
  - Instagram: `https://www.instagram.com/xadrezmineiros`
- Os mesmos ícones das redes também no rodapé (menores), para aparecerem em todas as páginas.

Isso substitui a decisão anterior de "sem botões".

## Testes

- Unitário: a lista de lances, aplicada a partir da posição inicial, só move peças que existem, nunca
  ocupa casa própria, e termina na posição do mate conhecida.
- Manual/navegador: animação roda no desktop; com "reduzir movimento" aparece a imagem parada; as outras
  páginas não carregam o three.js; a página inicial não tem rolagem horizontal no celular.
