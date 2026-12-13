# B5. "Morph Image Particle | Creating a Particle-Based Face Transition Effect" — Parisa_Shahbazi

https://discourse.threejs.org/t/morph-image-particle-creating-a-particle-based-face-transition-effect/78794

3 posts, todos da autora, sem solução publicada.
- Objetivo: partículas formam o rosto de frente, se dispersam, e se reagrupam no rosto de perfil; partículas esféricas com brilho neon.
- Imagens-fonte 128×128 (uma partícula por pixel; partícula some se pixel escuro).
- Vertex shader: posição inicial num disco (`randomRadius = sqrt(aIntensity) * 5`, ângulo `aAngle` — o `sqrt` dá distribuição uniforme na área do disco); alvo = grade `(aUv − 0.5) * 10`; `mix(inicial, alvo, uProgress)`; segundo morph só quando `uProgress ≥ 0.99`. Deslocamento por textura de displacement (interação de cursor): `smoothstep(0.1, 0.3, d)` empurrando ao longo do ângulo × `aIntensity × 3`. `gl_PointSize = 0.15 * intensidadeDoPixel * resolução.y / −viewZ` (atenuação por distância). `vColor = intensidade²`.
- Fragment: círculo `smoothstep(0.5, 0.49, distCentro)`, textura de glow, `discard` se vermelho da 1ª imagem < 0,1, mistura com 2ª imagem por `uSecondProgress`; `AdditiveBlending`.
- JS: incrementa progress 0,005 por frame após 2 s; espera 3 s; anima o segundo.
- Problema da autora (diagnóstico meu a partir do código): `targetPosition2` é idêntico a `targetPosition` e o `discard` usa só a primeira imagem — por isso o segundo rosto não aparece; para morph imagem→imagem é preciso alvo distinto por partícula (ex.: posição amostrada da 2ª imagem) e máscara/tamanho interpolados entre as duas.
