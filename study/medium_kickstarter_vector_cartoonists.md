# Medium/Kickstarter — "Animating the Future: Meet the Cartoonists Giving Life to Anki's Adorable Robot, Vector" (27/08/2018)

https://medium.com/kickstarter/animating-the-future-meet-the-cartoonists-giving-life-to-ankis-adorable-robot-vector-1def073de502

Colado pelo usuário porque o site bloqueou o acesso automático. Notas em paráfrase.

## Quem são

- **Mooly Segal**, líder de animação da Anki. Antes animava demos mecânicas para empresas de engenharia e trabalhou na Electronic Arts, em jogos como **The Sims**. Foi o primeiro animador da Anki, contratado em 2015 para o Cozmo.
- **Dei Gaztelumendi**, designer de personagem vindo da Paramount. Entrou quando o Vector já estava em desenvolvimento.
- Fundadores: Boris Sofman, Mark Palatucci e Hanns Tappeiner, que se conheceram no doutorado de robótica da Carnegie Mellon em 2005. O primeiro produto foi o Anki Drive, carrinhos controlados por IA. A missão é olhar a tecnologia por um ângulo humano. Para o objetivo seguinte, um robô que parecesse uma criatura interativa convincente, perceberam que precisavam de ajuda de fora da engenharia.
- Página do Vector no Kickstarter: https://www.kickstarter.com/projects/anki/vector-by-anki-a-giant-roll-forward-for-robot-kind
- Review do Cozmo no The Verge: https://www.theverge.com/2016/10/14/13276752/anki-cozmo-review-ai-robot-toy

## Vector contra os assistentes neutros

- O Vector faz o que um assistente faz (clima, fatos, timer), mas **com personalidade**. Alexa e Google Home respondem sempre no mesmo tom neutro.
- Dá a previsão do tempo "com drama".
- Reconhece o dono, chama pelo nome, fica empolgado quando ele chega em casa e dá soquinho.
- Isso sai da mistura de animação, IA, visão computacional e sensores de movimento.

## Cozmo: o motor de emoção reativo

- Segal criou no Maya uma gama de expressões e movimentos cartunescos, programados no "emotion engine" reativo do robô.
- Ao começar um jogo, os olhos se acendem de felicidade. Ao perder, ele fica emburrado.
- O Cozmo esgotou no fim de 2016.

## Processo de design de personagem do Vector

- O designer de personagem pega uma ideia e visualiza quem é o personagem e como ele é. É o trabalho introspectivo.
- **Objetivo:** um personagem curioso e explorador, que mostrasse a capacidade de sensoriamento da Anki e agradasse a adultos e crianças. Como o Vector recebe muitos estímulos e entradas, a ideia era exibir isso o máximo possível: **a personalidade como vitrine do que ele percebe**.
- **Mood boards:** robôs de George Lucas e pets exóticos, como petauros-do-açúcar (sugar gliders) e papagaios.
- **Tom da personalidade, em três pares:**
  - genuína, não palhaça;
  - curiosa, não melosa;
  - alegre, não brega.
- **Cozmo contra Vector:**
  - O Cozmo era um rebelde travesso, com talento para entreter e brincar. A tecnologia era mais simples, então ele foi feito para ser ligado e ficar totalmente engajado em brincar.
  - O Vector pode simplesmente ficar à toa: anda pela mesa de centro e de vez em quando puxa uma interação interessante. É uma criatura robótica cujo habitat natural é a casa do dono. Não está fazendo número nem cantando e dançando. **O legal dele são comportamentos genuínos, guiados por instinto.**
- **A analogia de Segal:** a diferença é como entre uma telenovela e um bom filme em que você acredita nos atores, sente as emoções e se identifica.
- **Os 12 princípios da Disney** (Ollie Johnston e Frank Thomas; squash and stretch, exagero etc.): o Cozmo foi uma aplicação mais crua deles a uma tecnologia nova. No Vector, eles se sentiram mais seguros do que conseguiam alcançar.
  - Referência citada: https://www.creativebloq.com/advice/understand-the-12-principles-of-animation

## Animação não linear

- As animações são feitas no Maya e depois **ligadas a gatilhos de hardware**.
- Diferente de um filme, que é uma sequência linear, o animador precisa antecipar toda a gama de interações possíveis: talvez o dono pegue o robô, talvez mande ele a algum lugar. Não dá para saber, então é preciso responder ao que acontecer.
- **"Nonlinear animation":** as reações são codificadas em árvores de decisão que ligam entradas a reações com personalidade.
  - ver o dono → dizer oi;
  - sentir uma batida → se afastar;
  - ouvir o próprio nome → olhos de coração.
- **Paralelo com The Sims:** Segal fez um reel de cenários e reações para o jogo. A diferença, segundo ele, é que no robô dá para dirigir a ação a uma pessoa real.
  - O Vector olha o rosto do dono e faz contato visual, e o código mira a ação naquela pessoa, não numa tela genérica.
  - Toque: se o dono faz carinho, ele "ronrona". Ele sabe quando é pego e posto de volta.
  - Segal: é uma relação entre a pessoa e o robô, e são oportunidades de animação que ele nunca tinha imaginado.

## Cultura de animador

- Segal: animação não é só profissão, é ser um tipo de pessoa.
- Ele rabisca personagens interessantes que vê na rua, recria vídeos engraçados de gatos que o time compartilha, testa novos contratados em habilidade de contar histórias e estuda pesquisa sobre expressão emocional.
- Gaztelumendi costuma levantar a mão e dizer "acho que o Vector não faria isso". Em outra empresa de robótica isso soaria bobo, mas a Anki se importa com a sensação de presença e de ser.

## Relevância para o Anygoshi

- **Definir o tom em pares do tipo "X, não Y":** genuíno, não palhaço; curioso, não meloso; alegre, não brega. É um formato bom para o `<role>` do `src/prompt.md`, porque diz ao Claude também o que evitar. Hoje o Anygoshi tende ao "fazer número" a cada resposta.
- **Criatura que pode ficar à toa:** o Vector não está sempre performando, e isso é o que o torna crível. No Anygoshi, o corpo não precisa encher toda fala de animações dramáticas. Comportamento instintivo e de baixa intensidade (respirar, olhar em volta, reagir ao som), com picos só quando o assunto pede, é mais crível. Isso contrasta com a regra atual do prompt de manter o corpo em movimento durante toda a fala.
- **A personalidade mostra o que ele percebe:** o Vector foi desenhado para exibir os sensores. O Anygoshi tem microfone e câmera. Reagir visivelmente ao que percebe (alguém chegou, som alto, a pessoa sorriu) mostra presença.
- **Mood board de animais reais** (petauro, papagaio): referências de animais para o movimento do Anygoshi, em vez de só humanos. Pode entrar no prompt como fonte de inspiração dos movimentos.
- **Animação não linear em árvores de decisão:** foi como a Anki resolveu antes dos LLMs. O Anygoshi troca a árvore pelo Claude escrevendo a reação, mas os gatilhos continuam valendo: ver o rosto, ouvir o nome, ser interrompido, toque (no desktop, o mouse e o clique).
- **Ação dirigida à pessoa:** o olhar e as ações apontam para onde a pessoa está (câmera), não para "a tela". O Anygoshi já tem o gaze "you". Vale usar a posição do rosto na câmera.
- **"O Vector não faria isso":** precisa existir uma definição de personagem forte o bastante para alguém, ou o próprio Claude, conseguir dizer o que está fora do personagem.
