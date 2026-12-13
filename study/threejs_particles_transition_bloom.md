# B3. "Particles Transition Bloom" — Tibi

https://discourse.threejs.org/t/particles-transition-bloom/89382

Um post (demo fwdapps.net/l/particles-transition-2/). Experimento WebGL/Three.js em tempo real que transforma imagem em campo de partículas e volta, por simulação GPGPU:
- Movimento por **curl noise** (fluxo tipo fluido, sem divergência).
- Pós-processamento **bloom que atinge o pico no meio da transição**, via remapeamento de progresso (ex.: intensidade = f(progress) em forma de sino, máxima em 0,5).
- "Snaps" nítidos nos extremos (imagem perfeitamente formada em 0 e 1).
- Feito com Vite + GLSL moderno.
