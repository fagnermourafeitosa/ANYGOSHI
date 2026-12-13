# 13. Tabela consolidada de números (para implementação no Anygoshi)

| Parâmetro | Valor | Fonte |
|---|---|---|
| Intervalo entre piscadas (idle) | 3–10 s uniforme; teto 30 s | Vector (§11.8.6) |
| Taxa de piscar humana | ~17/min médio; ~26/min conversando; ~4,5/min lendo | Make (§10) |
| Duração da piscada | ~330 ms (fechar ~100 ms, fechado ~33 ms, abrir ~166 ms+) | Vector (§11.8.6) |
| Quando piscar | antes/entre mudanças de olhar; no início/fim de expressões dramáticas, não durante; durante giros de cabeça | Nutty (§1.4), Make (§10) |
| Dardos/sacadas de idle | a cada 1–2,25 s; amplitude ≤15 px (1 px focado) | Vector (§11.8.6) |
| Sacadas no olhar mútuo | aleatórias entre olhos e nariz (triângulo), a cada 0,1–0,5 s | Disney (§5.5) |
| Largura de banda por parte | pálpebras ~10 Hz; cabeça/pescoço ≤5 Hz; olhos lideram a cabeça | Disney (§5.5) |
| Período refratário de foco de atenção | 1 s; troca de comportamento 0,2–0,75 s | Twig (§9.6) |
| Timeout antes do idle reassumir | 0,5 s após o fim de uma animação | Vector (§11.8.6) |
| Tick de animação | 33 ms (30 Hz), áudio como relógio | Vector (§11.8.5) |
| Taxa do filtro de movimento | 30–100 Hz; ≥30 Hz para evitar tremor | Nutty (§1.7) |
| Física/Verlet | passo fixo 60 Hz | Twig (§9.7) |
| Crossfade de retorno | 10–15 quadros | MoCap Online (§6.3) |
| Squint | Y 0,35, X 1,05, pálpebra −10°, 250 ms | Vector (§11.8.6) |
| Antecipação típica | ~10° para trás antes de 90° (≈11% em sentido oposto) | Nutty (§1.4) |
| Decaimento de humor | default: 100% até 10 s, 90% em 30 s, 60% em 75 s, 0 em 150 s; Social zera em 100 s; Confident cai de 100% (30 s) a 0 (70 s) | Vector mood_config (§11.8.3) |
| Penalidade de repetição | 0 efeito se repetido de imediato → efeito pleno após 30 s; ex. 0,1+0,05+0,025+0,01+0 | Vector/Cozmo (§11.8.2–3) |
| Aleatoriedade na escolha de comportamento | +~10% (kRandomFactor 0,1) × fator de recência | Cozmo (§11.8.2) |
| Credibilidade × tempo | olhar convincente de perto por 1–2 min exige mais camadas para interações longas | Disney (§5.5) |
