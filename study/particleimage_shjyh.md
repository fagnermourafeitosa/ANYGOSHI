# B1. ParticleImage (shjyh) — README + código-fonte

https://github.com/shjyh/ParticleImage

Lidos: README.md, src/ParticleImage.js, src/ParticleImage.d.ts, src/worker.js, src/shaders/sim.frag.glsl, render.vert.glsl, render.frag.glsl (noise.glsl é o simplex noise 3D padrão, prefixado nos shaders de render). Repositório também tem demo_image/ (beethoven, bolt, cube, dw, heart, leaf, sphere .png), index.html, vite.config.js.

## API pública
- `npm install particle-image`; `new ParticleImage(canvas, options)`; `await effect.render(src)` (morph para imagem; aceita URL, Base64 ou string SVG crua começando com `<svg`); `effect.scatter()` (volta ao estado "vagando" de fundo); `effect.preload(srcOuArray)` (pré-processa e põe no cache durante ociosidade); `effect.destroy()` (para o loop e libera GPU/memória); propriedade `progress` 0..1.
- Opções e padrões: `theme` 'dark'|'light' ('dark'; fundo 0x121212 ou branco); `color` (padrão #aecbfa no escuro, #121212 no claro — cor das partículas no estado espalhado); `density` 150 (mais partículas e imagem mais nítida); `particlesScale` 0.5 (exemplo usa 0.6); `cameraZoom` 3.5 (menor = mais distorção grande-angular); `duration` 0.6 s (exemplo 0.8).

## Arquitetura
- Three.js + GSAP + `poisson-disk-sampling`; worker inline (Vite `?worker&inline`) para o trabalho pesado de CPU.
- Cache LRU de 10 entradas (Map com reinserção para marcar uso; ao estourar, descarta a mais antiga e chama `dispose()` nas texturas). A chave é a própria string da imagem → `render()` repetido é instantâneo.
- Pontos-base: amostragem de disco de Poisson em toda a área do canvas; `minDistance = map(density, 0..300 → 10..2)`, `maxDistance = map(density, 0..300 → 11..3)`, `tries: 15`. Isso dá distribuição uniforme sem aglomerados no estado espalhado. Coordenadas centradas (subtrai meia largura/altura).
- GPGPU por FBO: textura de simulação 256×256 (65.536 slots; `size = 256`), formato RGBA, posições em Float, render targets em HalfFloat com NearestFilter; ping-pong entre `rt1` e `rt2` a cada frame. Canal da textura de posição: xy = posição normalizada (−1..1), z = escala, w = "velocidade" (na verdade proximidade do alvo).
- Três texturas de dados: `uPosRefs` (posições-base de Poisson), `uPosNearest` (alvo na imagem para cada partícula), `uColorTex` (cor do pixel-alvo).
- Câmera perspectiva FOV 40, z = cameraZoom; `mesh.scale` = metade da largura/altura visíveis no plano z=0 (calculado de FOV e distância), com Y invertido.
- `renderer` com `antialias: true, alpha: true, powerPreference: "high-performance"`, pixelRatio = devicePixelRatio.

## Processamento da imagem (getImageData + worker)
- Carrega a imagem (`crossOrigin = "anonymous"`; SVG vira Blob URL), desenha num canvas do tamanho do componente, centralizada, reduzida só se maior (escala = min(alvoW/w, alvoH/h), aplicada apenas se < 1 — não amplia imagens pequenas), lê `ImageData` e zera o canvas para liberar memória. O buffer é **transferido** (transferable) ao worker.
- No worker: varre a imagem com passo 2 px; para cada pixel calcula luminância `0.2126 r + 0.7152 g + 0.0722 b` e peso `(1 − luminância) × alpha` — **mais escuro = mais peso** (pensado para imagem escura sobre fundo claro/transparente). Se peso > 0,1, aceita o ponto com probabilidade `peso × 1.5`.
- Se nenhum ponto alvo foi achado, usa pontos aleatórios na área.
- Atribuição: para **cada ponto-base**, busca por força bruta o ponto-alvo mais próximo (O(N·M)); guarda posição do alvo e a cor RGBA do pixel do alvo. Vários pontos-base podem cair no mesmo alvo (não é atribuição um-para-um); como cada partícula mantém a vizinhança do seu ponto de origem, o movimento é curto e sem cruzamentos.

## Morph (JS)
- `render()`: troca `uPosNearest` e `uColorTex` e anima `progress` → 1 com `gsap.to(this, {progress:1, duration, ease:"power3.inOut"})`; `scatter()` anima para 0 com o mesmo easing.

## Shader de simulação (sim.frag)
- Hash por texel: `fract(sin(dot(p, vec2(2127.1,81.17)), dot(p, vec2(1269.5,283.37))) * 43758.5453)` → seed e seed2.
- Ciclo de vida: `time = uTime*0.5`; `lifeEnd = 3 + sin(seed2*100)`; `lifeTime = mod(seed*100 + time, lifeEnd)`. Quando `lifeTime < 0.01`, a partícula renasce na posição-base com escala 0 (cintilação contínua no fundo).
- Alvo: `targetPos = mix(refPos, nearestPos, uProgress)`; anda em direção ao alvo com `moveSpeed = mix(0.015, 0.03, uProgress)` multiplicado por `smoothstep(0, 0.2, dist)` (desacelera ao chegar); para se dist ≤ 0,002.
- Escala-alvo: `smoothstep(.01,.5,lifeTime) − smoothstep(.5,1,lifeTime/lifeEnd)` (nasce e some) + `smoothstep(0.1, 0, smoothstep(0.001, .1, dist)) * 1.5 * uProgress` (partículas que chegaram ao alvo ficam maiores e estáveis quando a imagem está formada). Escala segue o alvo com filtro exponencial (`scale += (alvo − scale)*0.1`).
- Posição final com suavização extra (`diff *= 0.2`); `velocity = smoothstep(0.15, 0.001, dist) * uProgress` (≈ 1 quando assentada).

## Shader de render (render.vert)
- Dois ruídos simplex 3D: fino (`pos.xy*10`, tempo `*0.2`, amplitude 0,005, só nas partículas assentadas e ponderado por `uProgress`) e largo (`pos.xy*0.5`, tempo `*0.15`, amplitude 0,02, sempre) — a imagem "respira" levemente.
- **Pulso radial embutido** (uniform `uPulseProgress`, declarado mas **nunca animado no JS publicado** — fica em 0):
  ```glsl
  float cDist = length(pos.xy);
  float t = smoothstep(p - .25, p, cDist) - smoothstep(p, p + .25, cDist); // anel em torno do raio p
  t *= smoothstep(1., .0, cDist);                                          // some nas bordas
  pos.xy *= 1. + (t * .02);                                                // empurra 2% para fora
  ```
  Animando `uPulseProgress` de 0 a ~1,25 obtém-se uma onda de choque que viaja do centro para a borda, dilatando a imagem onde o anel passa.
- `gl_PointSize = vScale*7 * (pixelRatio*0.5) * particleScale + minScale*pixelRatio`, com `minScale = 0.25` (escuro) ou 1,0 (claro); `particleScale = larguraCanvas/pixelRatio/2000 * particlesScale`.

## render.frag
- Disco suave: `smoothstep(.5, .45, length(gl_PointCoord − .5))`; alfa × `smoothstep(0.1, 0.2, vScale)`; `discard` se alfa < 0,01.
- Cor: `gradiente = mix(uColor, uColor*0.8, vVelocity)`; `color = mix(gradiente, corDaImagem, uProgress)`; no tema claro, volta para `uColor` quando espalhado (`mix(color, uColor, colorScheme*(1−progress))`) para visibilidade.
- Material: transparent, sem depthTest/depthWrite; aplica `sRGBTransferOETF` se definido.
