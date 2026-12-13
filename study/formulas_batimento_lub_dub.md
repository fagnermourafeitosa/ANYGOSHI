# B9. Fórmulas de batimento (lub-dub) encontradas

(Nenhuma das fontes indicadas trazia fórmula de batimento; busquei e baixei estas.)

## B9a. Expressão "Heartbeat Pulse Animation" (After Effects) — Plainly

https://www.plainlyvideos.com/after-effects-expressions-library/heartbeat-pulse

Simula sístole/diástole com dois pulsos senoidais com decaimento exponencial, o segundo atrasado e mais fraco ("lub-dub"):
```js
bpm = 72; intensity = 15;          // % de escala
period = 60 / bpm; t = time % period;
decay = 20;  gap = 0.35;           // s entre lub e dub
pulse1 = max(0, sin(t*20) * exp(-decay*t));
t2 = t - gap;
pulse2 = t2 > 0 ? max(0, sin(t2*20) * exp(-decay*t2)) : 0;
total = pulse1 + 0.8 * pulse2;
scale = base + total * intensity;
```
Observações: sin(20t) tem meio-período ≈ 0,157 s; com decay 20 o pico de cada pulso ocorre perto de t ≈ 0,05 s; o resto do período (~0,83 s a 72 bpm) é repouso. Em GLSL: `t = mod(uTime, 60.0/bpm)`.

## B9b. Função HLSL "heartbeat" (gist de stash)

https://gist.github.com/stash/644f86019666aa689f70436198e73683

Aproxima um batimento por `y = h · sin(x)^(2p+1) · sin(x + d)`, com `x = t·f·π`:
- f = frequência (Hz se t em segundos); p = fator de potência (inclinação da subida principal); d = deslocamento de fase que ajusta alturas de pico e vale (gera o "contra-pulso" assimétrico); h = altura.
- Exemplo no Graphtoy do autor: `pow(sin(2π x), 31) * sin(2π x + 1.4) * 4` (f=2, p=15, d=1,4, h=4 para caber em [−1,1]).
- Truque de implementação: `pow` com base negativa é indefinido em HLSL/GLSL; fazer `a = pow(s*s, p) * s` para obter a potência ímpar com o sinal original.
```glsl
float heartbeat(float t, float f, float p, float d, float h){
  float x = t * f * 3.14159265;
  float s1 = sin(x), s2 = sin(x + d);
  float a = pow(s1*s1, p) * s1;
  return h * a * s2;
}
```

## B9c. Godot Shaders — "Pulsing Screen Scale Shader (Heartbeat & Sine Modes)"

https://godotshaders.com/shader/pulsing-screen-scale-shader-heartbeat-sine-modes/

falhou — HTTP 454 no download. (Pelo resumo do buscador: modo "Double Pulse" construído sobre `fract(t)`, primeiro bump cedo no ciclo, segundo menor logo depois, depois repouso, com rampas por `smoothstep` — não verificado no código.)

## B9d. Ondas de choque/anel (do ParticleImage, B1)
O anel `smoothstep(p−w, p, r) − smoothstep(p, p+w, r)` com `pos *= 1 + amp*t` é uma terceira forma de "pulso": em vez de escalar o objeto todo, uma onda percorre a imagem do centro para fora. Combinável: disparar `uPulseProgress` 0→1,25 a cada "lub" e outra onda mais fraca no "dub".
