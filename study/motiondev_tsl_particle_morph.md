# B7. Motion.dev — "Three.js: TSL particle morph" (Matt Perry, 05/09/2026)

https://motion.dev/examples/js-three-tsl

Exemplo completo (código-fonte lido inteiro): partículas coloridas pela foto que se transformam entre uma fotografia e um globo, usando um nó `uniform()` do TSL controlado por Motion.
- Stack: `three/webgpu` (WebGPURenderer, `await renderer.init()`), `three/tsl` (attribute, cos, mix, positionLocal, sin, time, uniform, vec3), `motion` (animate, frame, motionValue, press, transformValue) e `motion/three` (`threeEffect`).
- Ideia central: **um** `motionValue` dirige **um** uniform TSL (`globe`) que controla o morph de todas as partículas no grafo de vértice; o mesmo valor faz o fade da fotografia real por cima quando as partículas assentam.
- Cross-fade para a foto em alta resolução: `highResolutionMix(g) = 1 − smoothstep(0.005, 0.035, g)` (smoothstep cúbico `t*t*(3−2t)`); ou seja, a foto nítida só aparece quando o morph está a menos de 3,5% do fim, escondendo o serrilhado das partículas. Overlay: `PlaneGeometry` com `MeshBasicMaterial` transparente, `depthTest/depthWrite` false, `renderOrder = 1`, opacidade via `threeEffect(material, {opacity: transformValue(...)})`.
- Molas (Motion): entrada automática `animate(globeValue, 0, {type:"spring", stiffness:55, damping:16, mass:1, delay:0.8})` (globo → foto); `press(canvas)` → `stiffness 120, damping 18, mass 0.9` para virar globo; ao soltar → `stiffness 70, damping 16, mass 1` para voltar à foto. Molas dão overshoot natural (efeito de "assentar").
- Partículas: grade `COLUMNS = 200`, `rows = round(200 / aspecto)`; uma instância de `PlaneGeometry(1,1)` por partícula (`InstancedBufferGeometry`, `instanceCount`); atributos por instância: `imagePosition`, `globePosition`, `colour` (cor do pixel amostrado no centro da célula, em sRGB), `phase` (0..2π aleatório), `speed` (0,7–1,05).
- Turbulência só no estado globo: `vec3(sin(time*(speed+0.6)+phase)*0.045, cos(time*(speed+0.37)+phase*1.71)*0.035, sin(time*(speed+0.22)+phase*2.13)*0.045)`.
- `positionNode = mix(imagePosition, globePosition + turbulence, globe) + vec3(positionLocal.xy * particleSize, 0)`; `MeshBasicNodeMaterial({toneMapped:false})`, `colorNode = colour`.
- Tamanho da célula = largura/colunas × 1,01 (1% de sobreposição para não haver frestas quando a imagem está formada → as partículas viram mosaico contínuo).
- Globo: esfera de Fibonacci — `y = 1 − i/(n−1)*2`, `r = sqrt(1−y²)`, `ângulo = i * 2.39996323` (ângulo áureo), depois rotação yaw aleatória e inclinação −0,28 rad; raio `min(0.58, aspecto*0.82)`. Imagem com meia-altura `min(0.72, 0.86*aspecto/aspectoImagem)`.
- Câmera ortográfica (−aspecto..aspecto, −1..1), fundo #080b08, pixelRatio limitado a 2, `ResizeObserver` relayout, loop via `frame.render(..., true)` do Motion. Escolhe retrato diferente do anterior com `sessionStorage`.
- Acessibilidade: canvas com `role="button"`, `tabindex="0"`, `aria-label`.
