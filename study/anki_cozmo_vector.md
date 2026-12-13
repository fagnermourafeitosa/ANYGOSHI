# 11. Anki — Cozmo e Vector: design de personagem, animação e motor de emoções

Esta seção reúne todas as fontes Anki. Cada URL abaixo com seu status e conteúdo.

## 11.1 Design News — "From Cozmo to Vector: How Anki Designs Robots With Emotional Intelligence"

https://www.designnews.com/testing-measurement/from-cozmo-to-vector-how-anki-designs-robots-with-emotional-intelligence

**falhou** (bloqueio Cloudflare ao curl; 403 ao fetch alternativo). Nada extraído.

## 11.2 Medium/Kickstarter — "Animating the future: meet the cartoonists giving life to Anki's adorable robot Vector"

https://medium.com/kickstarter/animating-the-future-meet-the-cartoonists-giving-life-to-ankis-adorable-robot-vector-1def073de502

**falhou** (bloqueio Cloudflare ao curl; 403 ao fetch alternativo). Nada extraído.

## 11.3 TechRadar — "How to make a robot with a real personality" (entrevista com Dei Gaztelumendi)

https://www.techradar.com/news/how-to-make-a-robot-with-a-real-personality

- Dei Gaztelumendi: líder de personagem na Anki (ex-designer de personagens da Paramount; começou ilustrando livros infantis, depois animação e design de personagem). Contratado em 2015; primeira tarefa: os OLHOS do Cozmo — a equipe tinha dificuldade em criar olhos e expressões atraentes.
- Filosofia: ele não "inventa" o personagem; o personagem já existe e a equipe o "descobre", desenterra — como esculpir tirando o mármore.
- Diferença Paramount × Anki: passar da aparência externa para o funcionamento interno — lado emocional e personalidade virou o núcleo do trabalho.
- Processo: (1) descobrir o propósito do robô e para quem ele será companhia — isso dá "o enredo do filme"; daí surgem respostas certas e erradas sobre a personalidade. Algo para 5–10 anos para entretenimento gera respostas muito diferentes de algo como o Vector, mais adulto e voltado a fãs de ficção científica. (2) A partir de objetivos vagos, montar um conjunto de traços que evoquem o sentimento certo — como o núcleo de uma bola de neve que cresce rolando. (3) Rabiscos do personagem fazendo coisas, infundidos com as qualidades da checklist; mostrar ao time de produto: a conversa deixa de ser racional ("deve ser um pestinha ou mais um bichinho?") e vira reações "Aww!"/"Ooh!", que são ainda mais valiosas. "Engenheiros do tipo emocional." As reações guiam o ajuste fino de personagem, comportamentos, travessuras, expressões, e depois o produto inteiro (design industrial, animação, áudio).
- Regra mais importante para personagem crível: comportamento CONSISTENTE e COERENTE. Como um amigo próximo: se ele faz algo incoerente com seu jeito, você percebe na hora e se assusta ("está tudo bem?"). Humanos são muito sensíveis a algo "fora do personagem"; se o comportamento é consistente, nos apegamos. O vínculo vem de demonstrações contínuas e coerentes do personagem — triste ou feliz não importa, ele se comporta de um certo jeito.
- Depois da pré-produção, o trabalho do diretor de personagem é sobretudo vigiar a coerência com as equipes de animação e áudio, não produzir assets.
- Personagem e personalidade elevam o robô acima de um "mero dispositivo" e trazem PRESENÇA ("ele está ali, fazendo as coisas dele"). Métrica informal: quando as pessoas (mesmo em reviews negativas) chamam Cozmo/Vector de "ele" e não "isso", estão num outro patamar, onde companheirismo e efeito emocional são possíveis.
- Desenhar os olhos foi como achar o personagem no mármore: ajustando e ajustando até dizer "é ele" — "estávamos olhando um para o outro".

## 11.4 The Robot Report — "Cozmo AI robot brings WALL-E to life" (Steve Crowe)

https://www.therobotreport.com/cozmo-ai-robot-brings-wall-e-to-life/

- Cozmo: robô-brinquedo para 7–12 anos, US$179,99, lançamento em outubro de 2016 nos EUA; "complexo emotion engine" e dois olhos ovais. SDK em Python planejado (Linux, Mac, Windows).
- Mistura de WALL-E e EVE; braço mecânico que empurra, levanta e empilha "power cubes". Mais de 45 iterações de design completas em quatro anos e meio; 340 peças, quatro motores, câmera, display OLED.
- Hanns Tappeiner (cofundador e presidente): robôs de filme (WALL-E, R2-D2, Johnny 5) têm personalidade bem definida porque muita gente trabalhou nisso; robôs reais não investem tempo suficiente em personalidade, ou não têm nenhuma.
- Precisa de celular/tablet para ser "acordado"; RONCA dormindo na base. A maior parte da interação é direta com o robô.
- Jogo Quick Tap (reação): quando as cores de dois cubos coincidem, quem tocar primeiro ganha ponto. Cozmo odeia perder; perdendo repetidamente, faz BIRRA levantando o braço tipo escavadeira. Teste com crianças: duas meninas no modo iniciante venciam sempre; Cozmo ficou irritado e triste; uma disse à outra "deixa ele ganhar, ele está muito triste".
- Derrotas constantes NÃO afetam a personalidade de longo prazo: ele nunca chega ao ponto de não querer brincar; o desejo principal é interagir com pessoas, e isso tem de longe o maior peso no software.
- Fala sua própria língua de sons robóticos; só diz nomes. Diz "tap, tap" para pedir para jogar Quick Tap (reconhecimento de voz previsto para o futuro).
- Animação: o ex-animador da Pixar Carlos Baena; Maya customizado — escreveram muito software dentro do Maya para que animadores animassem um robô real e não um filme; cada nova sequência deve ser testada num protótipo físico de Cozmo na mesa do animador.
- Emotion engine em ação: empurrado ou virado de lado → sons tristes e olhos apertados (squint); entediado → joga sozinho na tela; se divertindo → olhos "acendem" e quer jogar mais; empilhar cubos com sucesso → aumento de CONFIANÇA que afeta comportamento futuro; detectar um precipício (borda da mesa) → QUEDA DE CORAGEM. "Queremos que ele pareça vivo e não um grande if-then-else"; todo gatilho de entrada o afeta. Com muitas pessoas conhecidas, quer jogar um jogo talvez inédito; com desconhecidos, ainda quer jogar, mas talvez algo que conhece bem.
- Reconhecimento facial para rastrear rostos e analisar humor; detecção de borda.
- OLHOS: originalmente tinham PUPILAS (ajudavam a saber para onde olhava), mas o faziam parecer humano demais; os animadores mudaram TAMANHO e PROPORÇÃO dos olhos, o que produz efeito equivalente ao das pupilas.
- CONTATO VISUAL: inicialmente só olhava para a pessoa quando queria jogar; parecia distante. Descoberta: fazer contato visual com MUITA frequência é "muito importante". Se acha que fez algo legal, olha para você e parece animado — isso muda completamente a percepção; passou a ser visto como um cachorro ou uma criança pequena.

## 11.5 IEEE Spectrum (Evan Ackerman) — "Anki's Cozmo: the Intelligent Robotic Toy You've Always Wanted, Maybe"

https://spectrum.ieee.org/anki-cozmo-robotic-toy

- Marketing da Anki: Cozmo "charmoso, um pouco travesso e imprevisível; reconhece e lembra de você; brinca e te conhece com o tempo".
- Funcionamento: ligado ao celular por Bluetooth e Wi-Fi; processamento visual no app/nuvem; reconhece rostos, joga, não cai de mesas, volta sozinho à base; 10 min de carga ≈ 1h30 de uso. US$180 (pré-venda US$160).
- "Emotion engine" que "evolui à medida que você cria um vínculo". Crítica: retórica de "quase humano/parte da família" cria expectativas que o robô não pode cumprir. O jornalista admite que o software parece de primeira e adora o rosto e as ações expressivas; pergunta por que não basta isso.
- Desafio central: manter engajamento depois da novidade (todo mundo se apaixona nos primeiros 5 minutos). Histórico: Tamagotchi e Furby (sucesso pelo preço baixíssimo), Aibo (sucesso apesar do preço de milhares de dólares), comparável a Pleo e Romo (celular como cérebro barato; Romo é de 2013, "uma eternidade em anos-robô").

## 11.6 New Atlas — "Anki Cozmo robot AI"

https://newatlas.com/anki-cozmo-robot-ai/44059

- Brinquedos-robô tendem a não ter personalidade: respostas roteirizadas e movimentos repetidos são difíceis de amar.
- Boris Sofman (CEO/cofundador): poucas aplicações em que um robô realmente pareceu um personagem que se conecta com humanos; faltava juntar IA e robótica.
- Mais de 300 peças; a equipe diz que processa mais dados por segundo que todos os rovers de Marte juntos.
- Ronca dormindo; emotion engine exibe expressões no "rosto": parece IMPACIENTE quando quer jogar, RAIVOSO se perde. Reconhece seu rosto e lembra os jogos que você mais gosta; quanto mais tempo junto, mais jogos e ações se desbloqueiam; dá um "cutucão" se você não lhe dá atenção suficiente.
- Olhos lembram os da EVE (WALL-E); padrões de movimento programados no Maya.
- Em vez de regras fixas para cada ação, animadores definem uma FAIXA dentro da qual a ação pode acontecer (variação controlada).
- Pequenos toques: olhos e cabeça SEGUEM você quando se move; olhos "piscam/brilham" de RECONHECIMENTO quando vê alguém conhecido.
- Pacote: robô, base e três cubos; US$179,99 (pré-venda US$159,99).

## 11.7 Palestra GDC
- Busca: a GDC 2017 anunciou a palestra "Cozmo: Animation Pipeline for a Physical Robot", de Daria Jerjomina e Molly Jameson (Anki): restrições de física do mundo real, transferência de animação do Maya para o robô físico, streaming de áudio e animação para o robô e quando foram necessárias correções programáticas. A página de notícia da GDC (https://gdconf.com/news/gdc-2017-get-animation-tips-folks-animated-actual-robot) retornou "página não encontrada" — **falhou**; só esses metadados vieram do snippet de busca. Não encontrei palestra GDC específica sobre o sistema de emoções.

## 11.8 Código aberto do Vector (github.com/digital-dream-labs/vector) — o motor de emoções e o "keep face alive" REAIS

Fontes lidas diretamente do repositório (clone parcial) e do repositório irmão de assets:
- https://github.com/digital-dream-labs/vector — `clad/src/clad/types/emotionTypes.clad`, `clad/src/clad/types/simpleMoodTypes.clad`, `docs/architecture/emotions.md`, `docs/behavior/archive/Cozmo Emotion Behavior Architecture.md` (Andrew Stein, atualizado em 24/04/2017), `docs/architecture/animations.md`, `docs/architecture/proceduralFace.md`, `animProcess/src/cozmoAnim/animation/trackLayerComponent.cpp`, `animProcess/src/cozmoAnim/animation/trackLayerManagers/faceLayerManager.cpp`, `animProcess/src/cozmoAnim/animation/animationStreamer.cpp`, `cannedAnimLib/proceduralFace/proceduralFaceDrawer.cpp`, `cannedAnimLib/proceduralFace/proceduralFace.cpp`, `engine/animations/animationGroup/animationGroup.cpp`.
- https://github.com/digital-dream-labs/vector-animations-raw — `assets/tools/robot_scripts/runtime/config/engine/mood_config.json`.
- Observação: o código C++ do `engine/moodSystem/moodManager.cpp` NÃO está na árvore pública atual (o índice de busca do GitHub o referencia por includes, mas a pasta não existe); os parâmetros de humor abaixo vêm dos .clad, dos docs e do mood_config.json.

### 11.8.1 Dimensões de emoção (Vector)
- `EmotionType` (autor Mark Wesley, 14/10/2015): **Happy, Confident, Social, Stimulated, Trust** (5 dimensões).
- Cada uma é escrita como POSITIVO e vai de −1,0 a +1,0; negativo = emoção oposta: Happy ↔ Sad; Confident ↔ Frustrated (atualizada principalmente quando ele tem sucesso ou falha em algo); Social ↔ Lonely (ver e interagir com pessoas afeta). (Stimulated e Trust não têm oposto descrito no doc.)
- As emoções DECAEM em direção a 0 com o tempo. O "default" do Cozmo era "despreocupado e alegre" — default não significa "chato".
- Uso principal: seleção de ANIMAÇÃO e de COMPORTAMENTO (ex.: `DrivingAnimationHandler` escolhe animações de dirigir conforme o humor).
- `SimpleMoodType` (Trevor Dasch, 17/02/2016): **Default, LowStim, MedStim, HighStim, Frustrated** — uma redução discreta do humor usada para escolher variações de animação.
- Nota histórica (doc oficial): o sistema de emoções foi pensado para ser amplo e o principal motor de comportamento, mas seu papel diminuiu porque (a) não havia variação suficiente de conteúdo para cobrir os estados (como seria um cumprimento "entediado + feliz + frustrado"?) e (b) queriam controle mais direto (ex.: uma transição explícita "procurar rostos", com cooldown, baseada no estado dos rostos conhecidos ou quando o usuário pede algo, em vez de procurar rostos automaticamente quando "solitário"). Resultado: menos modular e emergente, porém mais fácil de controlar e de tratar requisitos e casos de borda.

### 11.8.2 Arquitetura original do Cozmo (doc "Emotion / Behavior Architecture")
- Glossário em ordem crescente de duração/complexidade:
  - Animation: série open-loop de movimentos, sons e/ou animação 2D do rosto, por tempo fixo, keyframes enviados ao robô; não responde a sensores (sorrir, franzir, dança de comemoração, suspiro, chocado).
  - "Idle" animation: toca continuamente quando nada mais toca, só para parecer vivo. Qualquer animação "canned" pode ser idle; há um idle "live" especial com keyframes aleatórios gerados proceduralmente (potencialmente correlacionados a eventos de sensores no futuro).
  - Action: animações e/ou movimento procedural para um objetivo simples (dirigir até posição, pegar/pôr bloco, encarar objeto, atracar na base, tocar animação/som).
  - Behavior: conjunto de actions com máquina de estados, gatilhos e lógica para um objetivo (OCD: manter os blocos "arrumados"; InteractWithFaces: conectar-se com uma pessoa, ex. imitando o rosto; AskForBlock: fazer a pessoa lhe dar um bloco, levantando o braço e fazendo som).
  - Mini-game (Vortex, Hamster Mode) e App (persistência entre sessões).
- Mood Manager: rastreia o estado emocional contínuo INDEPENDENTE do comportamento/ação/jogo atual — para reduzir repetição e permitir que eventos tenham efeito duradouro. Emoções = floats de −1 a 1 (0 = baseline). Histórico dos últimos N segundos para detectar mudanças súbitas (ex.: queda recente de felicidade mesmo com felicidade ainda alta) e para depuração.
- Emoções globais PROPOSTAS para o Cozmo (adjetivos): Happy (vs Sad), Calm (vs Angry), Brave (vs Scared), Confident (vs Shameful), Charged (ligado diretamente à bateria: 1 cheia, −1 vazia), Excited (vs Bored; recompensas escaladas pela novidade da atividade), Social (vs Lonely), Winning (vs Losing; sucesso no mini-game atual, talvez ligado ao ranking), WantToPlay (vindo do Unity: 1 = jogar já, −1 = nunca). Possíveis: Relaxed/Stressed, Surprised/Composed, Hope/Despair, Confused/Clear. Por entidade: Like/Hate, Appreciate/Envy (provocar quem o venceu); possível Enchanted/Disgusted.
- Influência: `MoodManager::AddToEmotion(emotionType, value, uniqueIdString)`, chamável de app, mini-games, behaviors, atores, animações e eventos detectados (barulho alto, movimento grande). O ID único serve para (1) log de "por que" (ex.: "WonGame") e (2) PENALIDADE DE REPETIÇÃO: se mostrar um bloco dá +0,1 de felicidade, mostrar 5 vezes seguidas não dá 0,5, mas algo como 0,1 + 0,05 + 0,025 + 0,01 + 0, via grafos de recência e número de ocorrências nos últimos N segundos.
- Decaimento: emoções ligadas a valores tangíveis (bateria) seguem o valor; as demais tendem a mudar com o tempo segundo GRAFOS por tipo (8 ou 16 pontos) que permitem qualquer forma (nenhuma, linear, exponencial, degrau, penhasco).
- Seleção de comportamento: um comportamento por vez. Cada comportamento dá um "lance" (score 0 = nunca, 1 = perfeito) baseado no humor e/ou no mundo. Score emocional = MÉDIA (não produto) dos scores das emoções que lhe importam (para não penalizar quem acompanha muitas emoções); se qualquer uma der 0, o total é 0. Cada emoção (−1..1) vira score (0..1) por um grafo de pontos (exemplo: 0 abaixo de −0,6, 0,25 acima de 0,4, pico de 0,8 no meio, interpolação linear). Scores sobre DELTAS de emoção funcionam igual, com delta de −2 a +2. Comportamentos podem sobrescrever o score com estado do mundo (OCD: 0 sem blocos bagunçados; 1 com muitos). Score 0 = não executável.
- Escolha final: a todos os executáveis soma-se aleatoriedade (ex.: kRandomFactor = 0,1 × aleatório em [0,1], ~10%) e multiplica-se por um fator 0..1 de RECÊNCIA (quanto mais recente foi executado, menor) para estimular variedade. Comportamentos devem atender a pedidos para terminar. Sistemas externos podem pedir um comportamento com PRIORIDADE (vence o sorteio). Comportamentos de alta prioridade podem CEDER temporariamente para um comportamento guiado por emoção (ex.: o mini-game detecta falha, altera emoções, cede para a reação adequada, e retoma).
- Comportamentos simples definíveis por dados (JSON): ID, arquétipo (ex.: tocar animação), argumentos, scoring emocional (tipo de emoção + grafo de scoring) e recompensas emocionais (tipo + valor) ao completar.
- Roadmap concluído: avaliador de grafos (N pontos 2D, interpola Y), mood manager, emoções globais, ganchos, decaimento, scoring e seleção com aleatoriedade; depois debug visual de humor no app, grafos em JSON, scoring/decay/eventos por dados, fábrica de behaviors, penalidade de repetição para efetores de emoção e para seleção de behavior. Não iniciado: muito mais eventos e behaviors; comportamentos que mudam procedural/logicamente com o nível de emoção; emoções por entidade.

### 11.8.3 `mood_config.json` (parâmetros reais encontrados)
Grafos de decaimento (pares x→y; pela arquitetura acima, x aparenta ser segundos desde a última alteração e y o fator que multiplica o valor da emoção — interpretação minha, o arquivo não documenta as unidades):
- default: 0 s → 1,0; 10 s → 1,0; 30 s → 0,9; 75 s → 0,6; 150 s → 0 (platô de 10 s, queda lenta, zera em 2,5 min).
- Social: 0 → 1,0; 10 → 1,0; 20 → 0,6; 60 → 0,2; 100 → 0 (cai mais rápido no início).
- Confident: 0 → 1,0; 30 → 1,0; 60 → 0,5; 70 → 0 (platô longo de 30 s, depois "penhasco").
- WantToPlay: um único ponto (0 → 1,0) = não decai.
- `defaultRepetitionPenalty`: 0 → 0,0; 30 → 1,0 (aparentemente: repetir o mesmo evento imediatamente não tem efeito; após 30 s sem repetir, efeito pleno, com interpolação linear entre).
- `eventMapper.emotionEvents`: vazio nesta cópia (os eventos ficam em `config/engine/emotionevents/`, carregados pelo `robotDataLoader`).
- `actionResultEmotionEvents` (resultado de ações → evento emocional): DRIVE_TO_POSE / DRIVE_TO_OBJECT / DRIVE_STRAIGHT / DRIVE_TO_PLACE_CARRIED_OBJECT / DRIVE_TO_FLIP_BLOCK_POSE: RETRY → "DrivingActionFailedWithRetry", ABORT → "DrivingActionFailedWithAbort"; PICKUP_OBJECT_LOW/HIGH e PICK_AND_PLACE_INCOMPLETE: SUCCESS → "PickupSucceeded", RETRY/ABORT → "PickingOrPlacingActionFailedWith{Retry,Abort}"; PLACE_OBJECT_HIGH: SUCCESS → "StackSucceeded"; ROLL_OBJECT_LOW: só falhas; POP_A_WHEELIE: SUCCESS → "RollSucceeded"; FLIP_BLOCK: SUCCESS → "FlipBlockSucceeded". Ou seja, sucesso/falha (com nível de gravidade: tentar de novo vs abortar) de cada ação alimenta o humor automaticamente.

### 11.8.4 Seleção de animação por humor (`animationGroup.cpp`)
- Animações alternativas para o mesmo caso de uso ficam num `AnimationGroup`; o código pede por um `AnimationTrigger` (mapeado em `AnimationTriggerMap.json`).
- Para o SimpleMood atual: considera só entradas com o mesmo mood, cujo intervalo de ângulo da cabeça (se usado) contenha o ângulo atual e que NÃO estejam em cooldown; sorteio PONDERADO pelos pesos; a escolhida entra em cooldown (tempo atual + cooldown da entrada).
- Se nenhuma serve e o mood não é Default, tenta de novo com Default. Último recurso (se não "strict"): ignora ângulo e escolhe a animação mais próxima de sair do cooldown.

### 11.8.5 Sistema de animação do Vector (docs)
- Animação = sequência open-loop coordenada de movimentos, olhos, luzes e sons para demonstrar emoção ou reação; "canned" (Maya, offline) ou "procedural" (runtime).
- Tracks com keyframes: Head, Lift, BodyMotion (esteiras), Face (ProceduralFace parametrizado OU sequência de imagens), Audio, Backpack Lights, Event (avisa o motor que um ponto foi atingido).
- Tempos em ms; animações escaladas em 99% para os keyframes caírem em múltiplos de 33 ms. Playback num processo separado a 33 Hz (tick de 33 ms), usando as amostras de ÁUDIO (WWise) como relógio de todas as tracks.
- Camadas: tracks extras podem ser sobrepostas a uma animação em curso (TrackLayerManager por track); exemplo: rosto "glitchy" com distorção de scanlines + áudio + luzes quando a necessidade de reparo está alta.
- Limitações admitidas: pequenas pausas entre animações consecutivas; não há transição suave automática do último keyframe de uma para o primeiro da próxima — cuidado especial com os OLHOS, que dão "pops".
- ProceduralFace: contêiner de parâmetros por olho (altura, largura, curvatura dos cantos, forma/posição das pálpebras superior e inferior — LidY, LidAngle, LidBend —, centro, escala, "hotspot") e parâmetros de rosto inteiro (rotação, escala, translação, contraste das scanlines). Desenhado como polígono preenchido por olho, rotacionado/deslocado/escalado; pálpebras desenhadas por cima "apagando" a forma. Desenho em HSV: o matiz NÃO é animado, é configuração global escolhida pelo usuário. O próprio doc diz que "procedural" é nome enganoso: é um rig de parâmetros também usado nas animações canned.

### 11.8.6 "KeepFaceAlive" — o idle procedural real dos olhos (valores de código)
- Ativado quando nenhuma animação está tocando: há um timeout padrão de 0,5 s após o último stream antes de forçar o KeepFaceAlive (`kDefaultLongEnoughSinceLastStreamTimeout_s = 0.5`). Pode ser desligado (para animadores testarem formas de olho) ou desligado com tempo de saída.
- Três atividades em camadas persistentes: "KeepAliveEyeBlink", "KeepAliveEyeDart", "KeepAliveEyeNoise". Cada atividade tem um contador regressivo; quando zera, executa e sorteia o próximo intervalo.
- PISCAR: intervalo aleatório uniforme entre **3000 e 10000 ms**. Proteção de tela (OLED): no máximo **30000 ms** sem piscar (`kMaxBlinkSpacingTimeForScreenProtection_ms`). Cada piscada também dispara um evento de áudio sincronizado.
- QUADROS DA PISCADA (`GetNextBlinkFrame`): multiplicadores de altura e largura do olho relativos ao olho original:
  1. fechando: altura 0,85, largura 1,05, 33 ms
  2. fechando: altura 0,60, largura 1,20, 33 ms
  3. fechando: altura 0,10, largura 2,50, 33 ms
  4. FECHADO: altura 0,05, largura 5,0, 33 ms — nesse quadro os dois olhos são alinhados na altura MÉDIA (para a linha de olho fechado ficar horizontal) e as pálpebras são zeradas
  5. recém-aberto: altura 0,15, largura 2,0, 33 ms — restaura alturas e pálpebras originais
  6. abrindo: altura 0,70, largura 1,20, 33 ms
  7. abrindo: altura 0,90, largura 1,00, 100 ms
  8. volta aos parâmetros originais, +33 ms
  - Total ≈ 330 ms; fechar ≈ 100 ms, fechado ≈ 33 ms, abrir ≈ 166 ms + retorno — ABRIR é mais lento que FECHAR. O olho fica LARGO e achatado ao fechar (squash & stretch: altura cai, largura sobe até 5×).
- DARDOS DE OLHAR (eye darts/sacadas): intervalo aleatório entre **1000 e 2250 ms**. Alvo aleatório uniforme em [−máx, +máx] em X e Y, com máx = **15 px** do centro normalmente e **1 px** quando "focado" (olhando algo/alguém). Só dispara se NÃO houver outra camada de rosto ativa (não atrapalha animações).
  - Interpolação depende da distância do dardo: ≤ 5 px → salta direto; > 5 px ("médio") → 1 quadro intermediário a 20% do caminho com "squash" vertical 0,85; > 10 px ("longo") → 2 quadros intermediários a 20% e 40% com squash 0,70 e 0,85; o quadro final tem squash 1,0. O squash vertical é, segundo comentário dos animadores, uma "mini-piscada" durante o dardo.
  - Movimento não-linear: ao olhar PARA BAIXO, o deslocamento X atrasa em relação ao Y; ao olhar PARA CIMA, o Y atrasa em relação ao X (fator de atraso 0,4).
  - "Hotspot" (brilho do olho) se desloca na mesma direção com multiplicador 1,5 relativo à distância máxima, limitado a [−1, 1].
- LookAt (como o rosto "olha" para um deslocamento): os olhos se deslocam juntos; olhar para CIMA aumenta a escala vertical dos olhos (até 1,05) e olhar para BAIXO reduz (até 0,9); o olho do lado para onde se olha (o "externo") fica até 3% maior verticalmente e o outro 3% menor; olhando para baixo, os olhos se aproximam (distância interocular reduzida em até 2 px).
- SQUINT (ex.: ao atracar): escala Y 0,35, escala X 1,05, ângulo da pálpebra superior −10°, interpolação de 250 ms.
- Ruído do rosto (se o recurso estiver ativo): 7 imagens de ruído, 5 quadros, luminosidade aleatória entre 0,92 e 1,14 — uma "textura viva" sutil no brilho.
- Distorção de scanlines (rosto "glitchy"): probabilidade de ruído "apagado" 0,1, largura máxima 3 px, deslocamento máximo 3 px.

## Relevância para o Anygoshi
- Copiar o KeepFaceAlive quase literalmente para os olhos do Anygoshi: piscar a cada 3–10 s uniforme (com teto); dardos a cada 1–2,25 s com amplitude pequena (~15% do raio do olho) e quase zero quando "focado" no usuário; dardos só quando nenhuma animação do Claude estiver mexendo nos olhos; retomar o idle 0,5 s após o fim de qualquer animação.
- Curva de piscada em 7 quadros com squash & stretch (altura ↓, largura ↑ até 5×) e abrir mais lento que fechar; alinhar os dois olhos na altura média no quadro fechado. Para olhos feitos de partículas, isso vira escalar a nuvem de partículas do olho em Y e X com esses multiplicadores.
- Mini-squash vertical durante dardos longos (0,7 → 0,85 → 1,0) e atraso X/Y por direção — detalhes baratos que tiram o aspecto "linear".
- LookAt: olho externo um pouco maior, ambos maiores olhando para cima, menores e mais próximos olhando para baixo — dá perspectiva/volume à esfera sem 3D real.
- Humor: 5 dimensões contínuas em [−1, 1] com decaimento por grafo e penalidade de repetição é um modelo pronto. Para o Anygoshi, mapear: Happy (tom da conversa), Confident (sucesso/falha de ferramentas do Claude — o equivalente do actionResultEmotionEvents), Social (tempo desde a última interação), Stimulated (intensidade/novidade da conversa), Trust. Os grafos reais sugerem escalas de minutos (zera em 100–150 s), adequadas a um companheiro de mesa.
- A lição histórica da Anki é crucial: emoção contínua serve melhor para MODULAR (escolher variantes, intensidade, velocidade) do que para DIRIGIR comportamento; comportamentos explícitos com cooldown são mais controláveis. No Anygoshi, o Claude decide a animação (explícito) e o humor local modula idle, respiração, piscar e escolha de variantes.
- Reduzir o humor contínuo a um "SimpleMood" discreto (Default, LowStim, MedStim, HighStim, Frustrated) para escolher variantes de animação; sorteio ponderado com cooldown por animação e fallback para Default.
- Contato visual frequente (Robot Report): olhar para o usuário depois de "fazer algo legal" (terminar uma tarefa) muda a percepção para "cachorro/criança".
- Coerência de personagem (Gaztelumendi) é a regra-mãe: as animações que o Claude escreve a cada resposta precisam de um "guia de personagem" estável no prompt (vocabulário de gestos, faixas de velocidade/amplitude, o que ele nunca faz), senão a variabilidade do LLM quebra a coerência.
- Variação controlada ("faixas" em vez de valores fixos, New Atlas): o Claude pode especificar faixas e o motor sorteia dentro delas.
- Desejo de interagir com peso dominante: perder/ser ignorado não deve deixá-lo permanentemente "deprimido".
- Matiz não animado e controlado pelo usuário (Vector): considerar deixar a cor-base como preferência e animar só brilho/saturação.

---
