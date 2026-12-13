# B6. "Create pulse animation and beating heart" — Insane e outros

https://discourse.threejs.org/t/create-pulse-animation-and-beating-heart/11857

15 posts. Pedido: coração de partículas cujo pulso depende de áudio gerado, com linhas de som atrás e pontos brilhantes.
- prisoner849 — três formas de obter um coração de partículas: (1) modelar no Blender, exportar e usar os vértices em `THREE.Points`; (2) esfera com vértices levemente deslocados na superfície e depois deformada para coração; (3) deformar esfera em coração e usar `MeshSurfaceSampler` para distribuir partículas aleatoriamente na superfície. Para conectar partículas com linhas, exemplo oficial de linhas entre pontos.
- Para linhas reagindo ao som: exemplo oficial `webaudio_visualizer` (AudioAnalyser/FFT).
- hofk: teste antigo de gravação de áudio com microfone (Web Audio API, MDN) na sua coleção de exemplos.
- looeee: **não** criar uma PointLight por ponto brilhante — poucos lights no total, senão o desempenho despenca (o navegador do autor travou várias vezes).
- prisoner849: usar **bloom ou bloom seletivo** (`webgl_postprocessing_unreal_bloom_selective`) para pontos que brilham.
- looeee: com pós-processamento (ao menos WebGL1) o AA embutido é desligado; usar FXAA/SMAA, que nem sempre ficam bons em linhas finas. prisoner849 não usa AA nas cenas de bloom; truque: pôr elementos problemáticos ao fundo e escurecê-los.
- Nenhuma fórmula de batimento no tópico; o pulso viria do áudio.
