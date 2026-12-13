# 7. Ari Shapiro (USC ICT) — "Building a Character Animation System" (Motion in Games 2011) + SmartBody (AAMAS 2008)

https://ict.usc.edu/pubs/Building%20a%20Character%20Animation%20System.pdf

(Esta URL retornou 404 — falhou. O mesmo artigo foi baixado do site do autor: http://www.arishapiro.com/Building_Animation_Shapiro.pdf. Complementado com Thiebaux, Marshall, Marsella & Kallmann, "SmartBody: Behavior Realization for Embodied Conversational Agents", AAMAS 2008: https://aamas.csc.liv.ac.uk/Proceedings/aamas08/proceedings/pdf/paper/AAMAS08_0779.pdf)

## 7.1 Motivação (Shapiro)
- Personagem virtual precisa ser reconhecivelmente humano na expressão, não fotorrealista. Pessoas são muito boas em reconhecer movimento humano; o movimento deve ser natural E contextualmente adequado (reagir certo e no tempo certo aos estímulos).
- Integrar áreas é o problema: locomoção + lip sync combinam fácil (pouca relação), mas manipular com as mãos enquanto olha outro objeto pode fazer o olhar engajar partes do corpo que atrapalham a manipulação. Áreas distintas de pesquisa interagem de formas inesperadas.
- Game engines tocam e mesclam animações num esqueleto, mas o movimento humano intrincado fica a cargo do programador. Meta do sistema: comportamentos comuns — sintetizar e responder à fala, mover, tocar, agarrar, gesticular, olhar, RESPIRAR, expressar emoção e outros não-verbais.
- Escolha deliberada: não é um framework de "blocos plugáveis" com interface bem definida, porque o problema não é bem entendido; interfaces simples ou subespecificam (deixam trabalho demais) ou simplificam demais (restringem).

## 7.2 Pilha hierárquica de controladores (ordem de execução)
Cada controlador recebe o estado do anterior e pode sobrescrever, modificar ou ignorar; conhece o estado do passo anterior e o da avaliação corrente:
1. World offset — posição/orientação global.
2. Idle motion — pose ociosa subjacente.
3. Locomotion — sobrescreve o idle durante locomoção; ignorado em idle.
4. Animation — animações não-locomotoras (corpo inteiro, ou só tronco superior durante locomoção).
5. Reach — alcançar e apontar com os braços.
6. Grab — mão para tocar, agarrar, pegar.
7. Gaze — olhar com olhos, cabeça, ombros e cintura.
8. Breathing — peito e diafragma, quase independente do resto do esqueleto.
9. Constraint — restaura restrições violadas pelos anteriores (ex.: manter as mãos na mesa enquanto vira para olhar outro objeto).
10. Eye saccades — movimentos rápidos dos olhos, mesclados com o resultado do gaze.
11. Blink — piscar periódico.
12. Head — acenos, negações, inclinações, backchanneling.
13. Face — blendshapes ou ossos faciais (exceto olhos).
14. General parameters — dados não-esqueléticos para o renderizador (rubor, lágrimas, valores de shader).
15. Override — sobrescrever estado (ex.: controle via Kinect).
- Problema: a hierarquia sugere generalização→especialização (face 13 especializa o idle 2), mas na prática há sobreposição, extensão e substituição (locomoção 3 substitui inteiramente o idle; o gaze pode engajar a coluna inteira e estragar as mãos postas na mesa pela animação 4 → controlador de restrição 9). Precisa de muitas regras extras; blink e saccade funcionam independentemente da face, então a ordem estrita não é necessária. Modelos melhores de interação entre comportamentos são necessários.
- Plataforma: C++, Linux e OS X (portando para Android/iOS), licença LGPL, sourceforge "smartbody".

## 7.3 Locomoção e caminho
- Semi-procedural (baseado em Johansen): dois exemplos (andar para frente e strafe), IK para pés e ângulo em terreno irregular; parametrizado em 2 eixos; giro por alvos de passo. Defeitos: IK apaga as nuances de estilo das pernas (estilos diferentes ficam iguais da cintura para baixo) e os passos parecem "pisadas duras" (clomping).
- Exemplo-based: 19 animações (5 velocidades para frente, 5 giros à esquerda, 5 à direita em várias velocidades: girar no lugar, círculo fechado andando, correndo...), sem IK, quase só blending; parametrizado em velocidade frontal, ângulo de giro e velocidade lateral; espaço de parâmetros modelado com tetraedros; parâmetros extraídos automaticamente. Mais realista, mas sujeito a foot skating se os dados forem inconsistentes.
- Caminho: SteerSuite, separado da locomoção (também ligado a um motor simples que só desloca a posição global). Consequência: sem conhecer os limites da locomoção, o planejador exige movimentos rápidos demais ou feios (mudanças bruscas de direção). Poucos planejadores lidam com movimento intrincado em espaços pequenos/internos.

## 7.4 Alcançar e agarrar
- 32 movimentos de alcance em pé (16 por braço, quatro elevações: alto, médio-alto, médio-baixo, baixo); espelhamento entre mãos; interpolação para gerar pseudo-exemplos; achar exemplos mais próximos, interpolar e deformar no tempo, depois IK para precisão. Cada contexto (sentado, andando, correndo) precisa de outro conjunto; sobrepor no tronco perde dinâmica. Sem colisão; exemplos vão do início ao alvo e voltam; trocar de alvo sem voltar é feito por blend entre poses (aceitável, não ótimo).
- Agarrar: heurística orienta a mão ao redor do eixo mais fino do objeto (objeto longo → eixo longo paralelo à palma); perto do fim, blend para pose de agarrar ajustável ao tamanho; esferas de colisão nos dedos; cada dedo é cadeia IK que para de fechar ao tocar o objeto — a mão "envolve" o objeto.
- Lição de olhar: alcançar/agarrar convence muito mais com olhar bem cronometrado — olhar o objeto ANTES de começar a alcançar e manter o olhar durante a pegada.

## 7.5 Rosto e fala
- Para personagens autônomos com fala desconhecida de antemão, usar visemas acionados por TTS: o TTS gera fonemas + marcas de tempo; mapeiam-se para um conjunto menor de visemas. Inicialmente 1:1 com fade-in/fade-out sobrepostos; mas o resultado visual de muitos fonemas é dominado por outros (ex.: "r" com "o"), então muitos podem ser ignorados, e fonemas parecidos compartilham um visema. Também há unidades FACS para emoção e movimentos faciais não ligados à fala. Áudio pré-gravado também é suportado se pré-processado com visemas e tempos.

## 7.6 Olhos, pálpebras e sacadas
- Movimento ocular transmite emoção e intenção; humanos mudam o foco entre objetos com frequência e fazem sacadas para reduzir carga cognitiva; muitos sistemas ignoram isso e o personagem encara vazio por longos períodos — algo que não se vê em humanos saudáveis.
- Controlador de pálpebras: posiciona pálpebras superior e inferior em função do PITCH do globo ocular (olhar para baixo → pálpebra desce). Adiciona um pequeno ATRASO no acompanhamento da pálpebra, para separar visualmente as estruturas físicas do olho e da pálpebra. Baixar a pálpebra até o nível do olho é um efeito pequeno com impacto enorme: o personagem parece estar num estado emocional completamente diferente.
- Sacadas: modelo estatístico de Lee, Badler & Badler ("Eyes Alive", 2002), com modos de ouvir e falar. Eficaz por simular processos cognitivos, mas não considera o contexto do que é ouvido/dito (discrepância fala×olhos pode levar ao vale da estranheza) nem os objetos de interesse ou movimentos no campo visual que despertam atenção.
- Estudo em andamento com eye tracker: participantes ouvem um personagem digital e respondem a perguntas pessoais e tarefas mentais (contar de trás para frente); fixações analisadas separadamente para ouvir, falar e reagir; perguntas desenhadas para provocar tédio, surpresa, carga mental, recordação. Observação: o ouvinte fixa sobretudo a BOCA do personagem, com olhadas breves para a mão durante um gesto.

## 7.7 Cabeça, olhar, respiração
- Olhar por hierarquia de juntas: olhos, pescoço, ombros, cintura; parâmetros de velocidade, offset, timing. Na prática, usuários só mexem levemente no timing e quase não alteram o estilo (parâmetros complexos; movimento humano realista não se especifica bem assim) → intenção de migrar para abordagem por exemplos.
- Respiração: reprogramar o tempo (retime) e fazer loop de um ciclo de respiração animado em juntas que modelam peito e abdômen; modelos físicos existem (Zordan "Breathe easy"), mas cinemática basta porque o efeito costuma ficar sob roupa. O controlador de respiração pode ativar animações faciais: narinas dilatando e boca abrindo.

## 7.8 BML e comportamento não-verbal
- Interface: Behavior Markup Language (BML), estendida para locomoção e alcance.
- Separação de responsabilidades: decidir andar até um objeto = agente (IA); contornar obstáculos = motor de movimento. Gestos durante a fala e movimentos de cabeça que modelam percepção do ambiente ficam no meio: configuráveis pelo designer, mas inconscientes/repetitivos, perto do nível motor.
- Solução: componente separado de comportamento não-verbal (Non-Verbal Behavior Generator, baseado em Lee, Wang & Marsella sobre acenos de cabeça do falante) que enriquece/altera as instruções do agente antes do motor: extrai informação sintática e semântica da fala e acrescenta gestos, acenos, piscadas; também dispara idles, consultando um mapa de saliência (modelo de atenção) para comportamento natural em períodos de calmaria. Assim, acenar enquanto pisca, fala e expressa emoção fica escondido do designer do agente.
- Conclusão: técnicas por exemplos dão qualidade alta (locomoção, alcance) e serão estendidas a acenos, negações e olhar; o custo é produzir muitos exemplos para cenários variados.

## 7.9 SmartBody (AAMAS 2008) — detalhes complementares
- Exemplo BML: Alice diz "Wait! That's not what I mean." a Bob; um interrupt cancela a fala anterior; um gaze para Bob começa junto do interrupt e, sem sync-point de fim/relax, persiste até nova ordem; um head SHAKE com "stroke" sincronizado à palavra "not".
- Comportamento = agendamento + mescla de vários controladores: visemas por morph targets ponderados; gaze procedural que rastreia objetos; head shake por controlador procedural simples. Se simplesmente somar ou interpolar, o olhar pode não alcançar o alvo ou o gaze pode apagar o movimento de pescoço do aceno; visemas e gestos precisam estar presos aos fonemas, e a negação à palavra "not" — falhar nisso afeta realismo e interpretação.
- Implementa o "behavior realizer" do framework SAIBA (BML → animação + áudio sincronizado). BML geralmente vem de um Non-Verbal Behavior Generator a partir da intenção comunicativa. Oito tipos de BML suportados: posturas, animações, movimentos de cabeça (aceno/negação), gaze, face (FACS e visemas), fala, sbm:event (notificação de feedback, ex.: no stroke de um gesto, quando o olhar adquire o alvo, quando a fala termina) e sbm:interrupt (altera pesos de blend de controladores já agendados).
- Agendamento: sync-points BML (start, ready, stroke, relax, end...). A fala também gera sync-points em fronteiras de palavra a partir do TTS/áudio; o scheduler espera esses tempos. Atribui tempos absolutos escalando o timing padrão de cada comportamento às durações restritas; trechos parcialmente restritos são escalados para casar com o trecho adjacente (evitar descontinuidade de velocidade); um passe final pode empurrar tudo para frente se algo cair no passado.
- Categorias de controladores em ordem de aplicação (inferiores primeiro): poses e "motion textures" (base) → animações de corpo inteiro → coluna e olhar → cabeça e pescoço → expressões faciais. Superiores = movimentos mais refinados.
- Controladores recebem um buffer de canais (resultado parcial do frame vindo do controlador abaixo), podem ler o frame anterior completo (para continuidade de velocidade) e podem dirigir subordinados (encadeamento; controladores com vários subordinados = ramificação → árvore). Tipos: Pose (valores pré-armazenados; todo personagem tem uma pose de corpo inteiro de duração indefinida para onde volta), KeyFrame (poses com timestamp interpoladas), HeadTilt/Nod/Shake (SOMAM seus ajustes ao que já está no canal), StepTurn (passos de giro do tronco inferior), Gaze; meta-controladores: TimeShiftWarp (remapeia tempo/delta para variar início e velocidade), Blend (combina a entrada com a saída de um subordinado por curva spline ajustável), Schedule (pilha de faixas com Blend/TimeShiftWarp; um Schedule pode ser subordinado de outro, encapsulando grupos).
- Gaze: coordena costas, peito, pescoço, cabeça e olhos; cada junta tem um mini-controlador que cumpre parte do alinhamento e rastreia o alvo independentemente do pai (dentro de seus limites) — nos olhos isso imita o reflexo vestíbulo-ocular (os olhos compensam o movimento da cabeça). Trata aversão do olhar, intensidade aparente, gestos dêiticos de cabeça e postura dominante/submissa da coluna. Chaves de controle abstratas: BACK, CHEST, NECK, HEAD, EYES. Pesos de blend NÃO uniformes por junta (a postura subjacente influencia a parte baixa da coluna; pescoço e olhos sob controle total; ex.: personagem sentado com costas presas na cadeira).
- Interação: o HeadShake não interpola com o Gaze; SOMA sua oscilação ao resultado do Gaze — se Alice está com a cabeça virada para Bob, continua virada e a negação acontece em torno desse ângulo.

## Relevância para o Anygoshi
- A pilha de controladores do Shapiro é um checklist direto para o motor de reflexos do Anygoshi: base/idle → animação do Claude → olhar → respiração → restrições → sacadas → piscar → "cabeça" (aceno/negação via deformação/inclinação da esfera) → rosto (olhos/forma) → parâmetros gerais (cor, brilho, pulsos de luz) → override (debug).
- Regra de composição: gestos de "cabeça" (aceno, negação, inclinação) devem ser ADITIVOS sobre o olhar atual, não interpolados — o Anygoshi continua olhando para o usuário enquanto "nega". Os olhos devem compensar movimentos do corpo (reflexo vestíbulo-ocular): se a esfera se desloca, os olhos se mantêm no alvo.
- Pálpebras acompanham o pitch do olhar com pequeno atraso; baixar levemente a pálpebra superior muda radicalmente a leitura emocional (cansaço, desconfiança, ternura) — um parâmetro barato e poderoso.
- O "olhar vazio" prolongado é o pior defeito; sacadas e mudanças de foco frequentes são obrigatórias.
- Sincronizar com a FALA: o Anygoshi já pulsa por sílaba; vale usar fronteiras de palavra/sílaba do TTS como sync-points (BML stroke) para os gestos que o Claude escrever (ex.: aceno preso a uma palavra enfática). Uma API do tipo "stroke: palavra N" seria poderosa.
- Separar "intenção" (o Claude decide: aceno, alegria) de "realização" (motor local cuida de timing, blend, respiração, piscadas) — e ter um gerador não-verbal local que acrescenta piscadas/acenos/olhadas automaticamente a partir do texto da resposta (pontuação, ênfase, perguntas), escondendo isso do Claude.
- Respiração ligada a efeitos faciais (no Anygoshi: brilho/escala dos olhos acompanhando levemente a inspiração).
- Ouvintes fixam a boca de quem fala — o Anygoshi não tem boca; os pulsos de luz silábicos fazem esse papel de foco visual durante a fala.

---
