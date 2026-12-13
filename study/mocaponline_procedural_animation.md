# 6. MoCap Online — "Procedural Animation Generation: Creating Motion" (guia)

https://mocaponline.com/blogs/mocap-news/procedural-animation-generation-guide

(Blog de uma loja de animações de mocap; tem viés comercial pró-híbrido mocap+procedural.)

## 6.1 Definição e espectro
- Animação procedural = movimento calculado em tempo de execução por regras, simulação física ou funções matemáticas, em vez de reproduzir dados gravados. Responde ao ambiente e ao estado do jogo, coisa que clipes pré-autorados nunca fazem totalmente.
- Espectro: de oscilações senoidais simples (cauda de peixe) a sistemas físicos complexos (equilíbrio, desvio, reação a forças). Na prática, a maioria mistura procedural com pré-autorado/mocap.
- Resumo do guia: melhor para movimento secundário, multidões e personagens reativos ao ambiente; IK, física e funções de ruído são as ferramentas centrais; IK é barato, física completa é cara.

## 6.2 Técnicas
- IK (espinha dorsal da locomoção procedural): parte do alvo ("ponha o pé aqui") e calcula a cadeia de juntas. Usos: aranhas/multípodes (cada perna mira um ponto de contato no chão e dá passos procedurais para manter equilíbrio, adaptando-se a qualquer terreno sem ciclos pré-animados); pés adaptados a rampas/escadas (evita pés flutuando); alcançar maçanetas, pegar objetos, apoiar-se em paredes.
- Ragdoll: física substitui a animação cinemática. Active Ragdoll: física + juntas motorizadas que tentam manter pose ou seguir alvos de animação — parece um ser consciente afetado por forças, não um boneco sem vida. Euphoria (NaturalMotion), padrão-ouro comercial (GTA, Red Dead Redemption): personagens se preparam para impactos, tentam se segurar ao cair, nenhuma reação idêntica.
- Movimento secundário por molas: juntas-mola simuladas presas a ossos (cabelo, roupa, equipamento); parâmetros rigidez (stiffness), amortecimento (damping) e gravidade; uma cadeia de molas num rabo de cavalo ou capa dá secundário convincente quase de graça, quando simulação de tecido completa é cara demais.
- Look-at / olhar procedural: gira olhos (e opcionalmente cabeça e tronco) para alvos de interesse (outros personagens, o jogador, pontos do ambiente). Bom olhar faz NPCs parecerem presentes; olhar ruim (encarar vazio, rastrear através de paredes) quebra a imersão na hora. Implementações avançadas acrescentam sacadas procedurais, timing de piscadas e dilatação de pupila sem animação manual.
- Respiração procedural: um personagem perfeitamente parado parece morto. Sistemas aplicam expansão sutil do peito, movimento de ombros e transferência de peso, normalmente com SENOIDES com leve ALEATORIZAÇÃO para evitar repetição mecânica; parâmetros variam com o estado — respiração rápida após esforço, respirações profundas na calma, respiração PRESA em momentos de tensão.
- Funções matemáticas para orgânicos: peixes — senoide ao longo da cadeia da coluna, variando amplitude e frequência ao longo da cadeia para cada espécie; tentáculos e caudas — senoides em cascata com DEFASAGEM (phase offset); vegetação — balanço guiado por ruído Perlin (resposta ao vento); multidões — variação por ruído aplicada a clipes compartilhados para que clones não se movam em uníssono.
- Escalada procedural: IK põe mãos e pés em pontos de pega detectados na geometria real.

## 6.3 Híbridos mocap + procedural
- Base mocap (peso, timing, personalidade) + procedural para adaptação: caminhada mocap + IK de pés; combate mocap + reações ragdoll; idle mocap + respiração e look-at procedurais; base mocap + variação por ruído para que repetições não pareçam robóticas.
- IK como pós-processo sobre mocap: pés presos ao terreno, mãos em maçanetas, empunhaduras, degraus de escada — preserva a qualidade capturada e adapta a contextos que o ator nunca encontrou.
- Look-at sobre animação capturada: o corpo toca idle/caminhada; um sistema de cabeça+olhos gira para pontos de interesse (jogador, perigos, NPCs, alvos roteirizados), INTERPOLA suavemente entre alvos com LIMITES DE VELOCIDADE ANGULAR (evitar giros bruscos antinaturais) e volta ao "olhar para frente" quando não há alvo dentro do CONE DE PERCEPÇÃO.
- Camadas aditivas para variação: um único ciclo de caminhada vira dezenas de variações com offsets aditivos — leve manqueira, balanço de braço assimétrico, inclinação para frente sugerindo cansaço, balanço lateral sugerindo embriaguez; os modificadores são curvas de offset empilháveis. Exemplo: 50 NPCs com movimentos aparentemente únicos a partir de 5 clipes base.
- Ragdoll → animação: amostrar as transformações atuais dos ossos, escolher a animação de levantar mais próxima pela orientação do corpo e fazer crossfade da pose do ragdoll para a pose inicial em 10 a 15 quadros.
- Motion matching: em vez de máquina de estados com transições manuais, busca num banco grande e não estruturado de mocap os quadros que melhor batem com o contexto (velocidade, orientação, trajetória futura desejada), selecionando e mesclando continuamente; transições naturais emergem dos dados; custo computacional maior, menos trabalho de setup. Exige curadoria: marcar quadros como movimento válido, transição ou descarte (pausas entre takes, ajustes do ator, movimentos incompletos), e tags de tipo (locomoção/combate), intensidade e direção.
- Pés por raycast + IK de dois ossos: raio de cada osso de pé até o terreno dá o alvo; IK ajusta quadril/perna mantendo o joelho natural; o quadril desce/sobe pela média dos offsets dos dois pés. Elimina o artefato mais visível em terceira pessoa a custo mínimo.

## 6.4 FAQ do guia
- Nem procedural nem mocap é universalmente melhor: procedural ganha em adaptação ambiental, criaturas não-humanas e variação infinita; mocap em movimento humano autêntico, performance emocional e qualidade cinematográfica.
- Unreal (Control Rig) e Unity (Animation Rigging) têm IK e ferramentas procedurais prontas.
- Custo: procedural exige investimento de engenharia inicial, mas custo marginal por clipe quase zero.
- Limitações: procedural tem dificuldade com expressão emocional, sequências coreografadas complexas e o peso/timing sutil do movimento humano; pode parecer mecânico sem base mocap; exige expertise técnica para ajustar.
- Recomendação: começar com IK de pés e camadas procedurais simples e escalar.

## Relevância para o Anygoshi
- Respiração: senoide com leve aleatorização de período e amplitude; estados — rápida após "esforço" (resposta longa, muita fala), profunda e lenta na calma, PRESA (amplitude → 0 por 1–2 s) em tensão/suspense (ex.: logo antes de revelar uma resposta ou quando o usuário faz pergunta difícil).
- Senoides em cascata com defasagem são perfeitas para as ~170 partículas: fase proporcional à posição na esfera (latitude ou distância ao "topo") gera ondas que percorrem o corpo (respiração que "sobe", ondulação de felicidade); ruído Perlin por partícula evita uníssono mecânico (equivalente da variação de multidão).
- Molas por partícula (stiffness/damping) dão secundário gratuito: quando o corpo se move/escala, as partículas seguem com atraso e overshoot — overlapping action barata. Pode ser a forma de o Claude escrever só a "pose-alvo" e deixar as molas cuidarem do follow-through.
- Look-at com limite de velocidade angular, interpolação suave entre alvos, cone de percepção e retorno ao "frente" na ausência de alvo — receita direta para o olhar que segue cursor/janelas.
- Camadas aditivas empilháveis (cansaço = inclinar/encolher; alegria = saltitar) sobre uma base: o Claude pode emitir offsets aditivos em vez de animação absoluta, mantendo os reflexos ativos.
- Crossfade de 10–15 quadros (~170–250 ms a 60 fps) é uma boa duração padrão para devolver o corpo do estado de uma animação do Claude ao idle.

---
