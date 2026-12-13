# B8. React Bits Pro — Particle Morph

https://pro.reactbits.dev/docs/components/particle-morph

Componente React (pago; só a página de documentação/props é pública). Descrição: matriz de pontos estilo meio-tom que se transforma de uma imagem na próxima. 32 props:
- Conteúdo: `images: string[]` (obrigatório, ordem do morph), `activeIndex` (controlado), `defaultIndex` 0, `autoplay` true, `interval` 3000 ms (tempo que cada imagem fica), `transitionDuration` 1800 ms, `loop` true, `onIndexChange(i)`.
- Layout: `layout: "matrix" | "scatter"` (matrix = grade hexagonal limpa; scatter = pontos aleatórios preenchendo a forma); `particleDensity` 3 (matrix) / 80 (scatter); `particleSize` 6 px; `sizeByLuminance` 0,75 (tamanho de cada ponto pelo brilho do pixel, como impressão meio-tom); `luminanceThreshold` 0 (pixels mais escuros que isso ficam vazios).
- Cor: `colors: [a, b]` (gradiente sobre a forma, sobrepõe cores da imagem), `color` (cor única, sobrepõe tudo), `particleOpacity` 0,9, `halo` 0,4 (brilho suave por ponto), `glow` 0,35 (bloom na forma), `aberration` 0 (franja cromática que **pulsa durante as transições**), `backgroundColor` "#0a0a0a".
- Movimento: `dispersion` 1 (quanto as partículas se afastam durante o morph), `chaos` 0 (turbulência no caminho entre formas), `idleDrift` 1 (deriva suave com a forma parada), `idleSpeed` 1, `tilt` 1 (inclinação em profundidade na direção do ponteiro), `pointerStrength` 1, `pointerRadius` 120 px.
- Outros: `width`/`height` "100%", `className`, `children` (conteúdo por cima), `dpr` 2 (DPR máximo).
- Preset da demo: Dot Matrix, imagem Cube, cores #5227FF → #FF9FFC, fundo #ffffff, densidade 3, tamanho 6 px, transição 1800 ms, intervalo 2600 ms.
