# B2. "Particles Transition" — Tibi (fóruns three.js)

https://discourse.threejs.org/t/particles-transition/89134

Tópico de um post só (demo em fwdapps.net/l/particles-transition/). Técnicas descritas pelo autor:
- Transição imagem→partículas via simulação GPGPU (FBO).
- Um único `uProgress` controla o morph suave **com explosão no ponto médio** (partículas se afastam no meio da transição e reconvergem).
- Máscara radial nos point sprites (partícula redonda recortada no fragment shader).
- Ordenação por profundidade na GPU opcional (bitonic sort) para transparência limpa ao girar a câmera.
- Mote: lembrar que imagens são feitas de pixels.
