# Relevância para o Anygoshi (Parte B)

- Pipeline equivalente ao do Anygoshi já existe pronto no ParticleImage: imagem (foto da Wikipedia recortada por U²-Net, com alfa) → amostragem no worker → atribuição de partícula ao pixel-alvo mais próximo → textura de alvos e cores → morph por `uProgress` com GSAP `power3.inOut`. Pontos úteis a copiar: Poisson disk nas posições-base (fundo uniforme), `ImageData` transferido ao worker, cache LRU por URL com `preload()` em ociosidade (pré-carregar a foto assim que o Claude anunciar o assunto, antes de terminar a fala), e não ampliar imagens pequenas.
- Atenção: o peso do ParticleImage favorece pixels **escuros** (`(1−lum)·alpha`). Para recortes U²-Net coloridos sobre fundo transparente, o peso certo é principalmente o **alpha** (ou `alpha × algo`), senão rostos claros ficam esburacados. O fallback de emoji renderizado em canvas funciona igual (alpha).
- O pulso que o usuário quer: três receitas prontas.
  1. Escala global com curva lub-dub (B9a): `s = 1 + A·(p1 + 0.8·p2)`, com A pequeno (0,03–0,06 para não "pular" demais), bpm calmo (~60–72), aplicado como `pos.xy *= s` no vertex shader ou no `mesh.scale`.
  2. Onda radial (B9d): usar o `uPulseProgress` que o ParticleImage deixou pronto e nunca animou; disparar no lub e no dub.
  3. Brilho/bloom ou halo que acompanha o pulso (B3, B6, B8 `glow`/`halo`/`aberration`): modular intensidade do bloom ou tamanho de ponto por `heartbeat(t)` em vez de só escala — mais orgânico e barato.
  Bom combinar: escala pequena + aumento de tamanho/brilho das partículas no pico.
- Assentamento com mola (Motion, B7) dá vida ao fim do morph; a técnica de "foto nítida por cima nos últimos 3,5%" (`1 − smoothstep(0.005, 0.035, g)`) resolve a nitidez da foto da Wikipedia sem precisar de dezenas de milhares de partículas — mas pulsar a foto sobreposta exigiria escalar também o overlay.
- Transições mais vistosas: explosão no meio (B2), curl noise e bloom com pico no meio (B3), `dispersion`/`chaos` (B8). Para um ser que "vira" objetos, o pico de bloom no meio do morph comunica "materialização".
- Desempenho no Electron: nada de luz por partícula (B6); um único `THREE.Points` com GPGPU 256×256 (≈65k slots) roda bem; atribuição força-bruta O(N·M) no worker pode ficar lenta com muitos alvos — reduzir com passo de amostragem 2 px como no ParticleImage, ou grade espacial.
- Pulso guiado por áudio (B6, webaudio_visualizer): alternativa ao lub-dub sintético é usar o envelope da voz TTS (AnalyserNode) quando o ser fala, e o lub-dub quando está em silêncio — ver Parte C.

---
