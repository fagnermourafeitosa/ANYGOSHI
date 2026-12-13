# 3. Ribeiro & Paiva — "Avant-Satie! Using ERIK to encode task-relevant expressivity into the animation of autonomous social robots" (2022)

https://arxiv.org/pdf/2203.01176

## 3.1 Contexto
- ERIK = técnica de cinemática inversa expressiva (Expressive Inverse Kinematics), já avaliada algoritmicamente e num cenário limitado (Ahoy!, com participantes parados e controle parcial Wizard-of-Oz). Permite que robôs autônomos transmitam informação expressiva por POSTURA enquanto rastreiam o olhar do usuário.
- Reafirma: animação de personagens é soprar a ilusão de vida em desenhos ou renderizações; em robôs autônomos é mais difícil porque a linha do tempo é dirigida pela interação usuário–IA e a dimensão espacial depende do movimento do usuário.
- Face-tracking simples: num pescoço de 2 DoFs, extrair ângulo vertical e horizontal da percepção (câmera, Kinect) e comandar os motores diretamente. Olhar "composto" (compound gazing): face-tracking + pistas dêiticas para objetos + expressão estática ou dinâmica (postura de engajamento, aceno de concordância). Com um robô tipo manipulador cujo efetuador é a cabeça (Adelino), o olhar composto pode expressar identidade, emoção e intenção.

## 3.2 Trabalhos relacionados citados (com detalhes úteis)
- AUR (Hoffman): luminária robótica de bancada com 5 DoFs e LED RGB; controle híbrido para teatro (marionete ao vivo + autonomia). Movimento em CAMADAS: camada de baixo = animação pré-desenhada para a cena; quando deve fazer contato visual, alguns DoFs são sobrescritos por uma solução de IK (CCD); camada final de "animacy" adiciona ruído senoidal suavizado, parecido com respiração, a TODOS os DoFs, para parecer mais vivo.
- Shimon (Weinberg & Hoffman): robô de improvisação em marimba; mistura função de músico (tocar afinado e no ritmo) com ser parte da banda (olhar para os colegas durante a performance).
- AIDA (MIT Media Lab): assistente de direção com rosto expressivo sobre um "pescoço" articulado no painel do carro.
- Takayama, Dooley & Ju: expressar intenção gera senso de pensamento (PR-2, com um animador profissional). Pensamento e Intenção são centrais na ilusão de vida.
- Dragan et al.: movimento legível e previsível em robôs colaborativos via planejamento.
- IK: FK calcula a posição do efetuador a partir dos ângulos; IK calcula os ângulos para levar o efetuador a um alvo. Métodos por inversão do Jacobiano (transposta, DLS, SDLS) vs geométricos (CCD, FABRIK). FABRIK é flexível, barato e dá resultados naturais rapidamente.
- Pipeline ERIK: postura-alvo e orientação-alvo são primeiro deformadas com BWCD (variação de CCD) para a postura apontar para a orientação-alvo, sem impor limites de junta; depois uma parte iterativa baseada em FABRIK aproxima a configuração dos parâmetros-alvo e devolve a solução final com limites impostos; um Joint Model guarda o esqueleto; a solução final passa por um filtro de movimento para garantir saída suave e contínua. Um ÚNICO input de postura pode ser expresso em qualquer direção sem perder sua intenção expressiva; tempo real; sem planejamento nem treinamento; autoria mínima.

## 3.3 Cenário AvantSatie
- Pergunta: o ERIK permite ao Adelino comunicar pistas não-verbais sobre a próxima ação do usuário numa tarefa, mantendo a ilusão de vida?
- Requisitos: robô 100% autônomo (avaliar tempo de resposta real); usuários forçados a se mover (testar o olhar expressivo em várias direções); tarefa objetiva de resolução de problemas, resolvível por tentativa e erro, mas com bem menos erros usando as pistas.
- Adelino: robô artesanal, low-fidelity, visual "organo-tech", efetuador como rosto; tem tremedeira involuntária, que os autores defendem poder virar parte do personagem e até contribuir para a vivacidade, desde que o sistema de animação controle bem a intenção comunicativa.
- Jogo: piano de chão; o jogador descobre a partitura pisando nas teclas; dois níveis (duas peças), cada nível dividido em "Parts" (o nível 1 tem 4), cada Part com 1 a 6 notas a descobrir em ordem. Fluxo: fase desafiadora (Guessing) seguida de fase recompensadora (Replay); no fim de cada nível, Full Replay maior, revelando nome da peça e compositor. Nível 1 mais curto e fácil (sem teclas pretas), funciona como tutorial.
- Comportamento do robô totalmente não-verbal; uma tela projetada atrás dá instruções e progresso.
- Técnicas de direção de atenção usadas:
  - Na tela inicial, o jogador toca uma nota (um Ré indicado por ícone) e o robô faz animação afirmativa (aceno de "sim!") — estabelece o padrão "tela instrui, piano causa reação no robô".
  - Sempre que há tela de instrução, o robô vira para a tela, dirigindo a atenção do jogador para ela; isso também dá presença (o robô percebe o jogador e o entorno — ponto de atenção compartilhada). Ao terminar, volta-se para o usuário e repete a animação afirmativa (reforçando-a como feedback positivo, pois será usada no jogo todo).
  - Durante a busca, só face-tracking. Ao acertar, o robô dá o feedback ANTES de a tela atualizar — mantém a atenção visual do jogador no robô em vez de procurar informação na tela (instinto observado nos pilotos).
  - No Replay, o robô toca as notas apontando para cada tecla; a tela ilustra o piano com a nota destacada.
- Condições (entre sujeitos): C-ERIK e C-EBPS — a cada palpite errado a postura muda para Warm (quente, perto) ou Cold (frio, longe), mantendo o rastreamento do jogador; C-Control — rastreia com ERIK mas mantém postura Neutral o tempo todo. Ninguém foi avisado da heurística quente/frio; esperava-se que os jogadores a descobrissem no tutorial.
  - Posturas mostradas olhando para frente, ~25° acima do horizonte.
  - EBPS (síntese de postura por exemplos, sem IK): posturas autorais para cada par (expressão, direção), interpolando as duas mais próximas da direção-alvo. Horizontal de −70° a 70° a cada 10° = 15 posturas por expressão, para cada direção vertical; testaram 3–4 verticais e bastaram 2 (0°, horizonte, e 80°, para cima). Dá resultado suave, mas exige muito trabalho e, para mudar uma expressão, recriar todas as posturas. ERIK exige UMA postura por expressão.
- Hipóteses H1–H6 (Control erra mais; ERIK = EBPS; ilusão de vida em todas; mais nas expressivas; intenção/motivação de ajudar percebida nas expressivas; jogo compreensível em todas).
- Procedimento: o robô já estava ativo e começava a rastrear assim que a pessoa entrava no campo do Kinect (percebido imediatamente como entidade autônoma). Brinde: ingresso de cinema.
- Questionários: Networked Minds (Perceived Message Understanding, Co-Presence), IOS (proximidade), RoSAS (Competence, Warmth, Discomfort; Likert 9 pontos), Perceived Adaptability (Almere), RPU (Task Performance, Task Usability), RIM (Robot's Intention, Robot's Motivation), AIL (Animation Illusion of Life). Likert de 6 pontos, IOS pictórico de 7. Itens do AIL: movimento suave e natural; parecia vivo; lembrava personagens de filmes; o movimento seguia meu ritmo.
- Medidas objetivas (só nas fases Guessing): WrongHot, WrongCold, WrongTotal e tempo.
- Amostra: 59 universitários (30 mulheres, 29 homens, 18–35 anos, média 22,78), 2 excluídos → 57, 19 por condição.

## 3.4 Resultados
- AIL, RIM, NM e PA significativamente menores no Control (diferença forte atribuída ao comportamento expressivo, independente da técnica). RPU menor no Control (diferença "soft").
- AIL e RIM positivos nos grupos expressivos e NEUTROS no Control. A dimensão "intenção do robô" foi NEGATIVA no Control (a única negativa de todo o estudo).
- WrongHot e WrongTotal muito maiores no Control; WrongCold sem diferença.
- Os grupos expressivos levaram MAIS tempo: ao entender que o robô dava dicas, os jogadores tocavam notas mais devagar para observar a resposta; no Control, depois de um tempo tocavam notas aleatórias rápido, com muito mais erros.
- ERIK teve maior "Competência" percebida que o Control; hipótese: ERIK gera movimento mais dinâmico/responsivo, atribuído a mais reconhecimento do outro e capacidade de atenção.
- Conclusões: participantes perceberam e entenderam intuitivamente a postura sem explicação prévia; ERIK equivale à técnica manual laboriosa; a tremedeira do robô não impediu transmitir expressividade nem ilusão de vida; a "ilusão de PENSAMENTO" é central para a ilusão de vida (Takayama), e pode ser expressa por posturas interativas calculadas em tempo real.

## Relevância para o Anygoshi
- Separar "olhar" de "postura": os olhos podem continuar seguindo o cursor/usuário enquanto o CORPO (forma da esfera) carrega o estado emocional (quente/frio, aberto/fechado). Uma postura autoral única pode ser aplicada em qualquer direção do olhar — o equivalente no Anygoshi é parametrizar a deformação da esfera relativa à direção do olhar, em vez de animar cada caso.
- Camada de "animacy" do AUR (ruído senoidal suavizado em todos os DoFs) é exatamente a respiração/ruído do Anygoshi; vale aplicá-la por cima de tudo, inclusive das animações do Claude.
- Atenção compartilhada: quando o Anygoshi mostra uma imagem/emoji ou quando há algo relevante na tela (resposta textual), os olhos devem se voltar para lá e depois retornar ao usuário — isso dá presença e direciona a atenção.
- Feedback do personagem ANTES da UI: reagir com o corpo um instante antes de o texto/estado aparecer mantém a atenção no personagem.
- Estabelecer e reforçar cedo um gesto afirmativo canônico ("sim") e reutilizá-lo sempre (vocabulário consistente que o usuário aprende).
- Tremedeira/imperfeição pode ser charme, desde que a intenção seja clara.

---
