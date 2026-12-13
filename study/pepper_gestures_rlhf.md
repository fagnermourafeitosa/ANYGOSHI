# 3. Generating Natural and Expressive Robot Gestures through Iterative Reinforcement Learning with Human Feedback using LLMs (Pepper)

https://arxiv.org/pdf/2606.18747

## 3.1 Metadados

- Autores: Chris Lee, Flora Salim, Benjamin Tag, Francisco Cruz (School of Computer Science and Engineering, UNSW Sydney; Cruz também na Universidad Central de Chile).
- arXiv 2606.18747v1, cs.RO, 17 de junho de 2026.
- Apoio: bolsa RTP do governo australiano, CSIRO Next Generation Graduate Program; parceiro industrial ST Solutions PTY LTD forneceu o Pepper [Acknowledgment]. Aprovação ética UNSW HREC, referência iRECS8045.

## 3.2 Motivação e perguntas [Sec. I, Sec. II]

- Gestos expressivos complementam a fala (apontar, por exemplo). Para o humanoide Pepper, movimento natural é importante para aceitação de longo prazo.
- Problemas: animações autorais por especialistas são rígidas e não escalam a ambientes dinâmicos; ML tem dificuldade de capturar naturalidade, sobretudo com muitos graus de liberdade.
- Métricas funcionais não capturam percepção de naturalidade; questionários como GODSPEED trazem viés, mas a subjetividade reforça a necessidade de feedback humano.
- Lacuna [Sec. II.C]: trabalhos que injetam feedback humano em geração de código por LLM (ECLAIR, GenEM++, Bärmann et al.) focam em ações de alto nível (pick-and-place), não em movimentos de baixo nível livres para gestos co-fala.
- Gerar gestos é não determinístico: vários gestos servem para a mesma fala; em interações longas é desejável evitar repetição; LLMs devem conseguir gerar código de gesto diverso [Sec. II.C].
- Primitivas de baixo nível dão adaptabilidade, mas não codificam por si só os padrões expressivos humanos que políticas de alto nível têm.
- RQ1: feedback humano pode ajustar a geração de código do LLM para melhorar a expressividade percebida? RQ2: até que ponto LLMs geram código para gestos co-fala expressivos num humanoide?
- Observação inicial: os movimentos gerados pelo GPT-4 de base saíam rígidos e pouco naturais [Sec. I].

## 3.3 Pipeline completo, passo a passo [Sec. III, Figuras 1 e 2]

1. **Entrada**: linguagem natural do humano.
2. **Prompt** montado com: system prompt (persona + regras), biblioteca de funções (docstrings das primitivas), ângulos atuais das juntas (JSON tipo {"RShoulderPitch": 0.1, ...}), entrada humana e histórico de conversa.
3. **Saída do LLM**: uma tupla co-fala com (a) resposta verbal e (b) uma policy de gesto, que é uma sequência contínua de chamadas de funções primitivas parametrizadas (cada chamada é uma ação; a sequência é uma policy temporalmente estendida).
4. **Execução**:
   - Fala: chamada TTS nativa do NAOqi (tts.post.say com a resposta), que é assíncrona (post).
   - Gesto: uma função de execução concatena um setup (import time e import * da biblioteca de funções) ao código gerado, executa com exec num namespace contendo o objeto motion (proxy do ALMotion), procura a função execute_movement no namespace e a chama.
5. **Avaliação humana** dos vídeos resultantes funciona como recompensa.
6. **Fine-tuning iterativo**: offline (DPO) e online (resumo do feedback injetado como few-shot no histórico). Só a sequência de movimento é ajustada; a fala é gerada pelo GPT-4.1 e mantida fixa entre iterações no estudo.
7. **Histórico de conversa**: o sistema mantém pares (entrada humana, tupla co-fala) de ciclos anteriores e injeta no prompt para dar contexto.

Exemplo da Figura 1/2: entrada "How are you today?"; fala de saída agradecendo e dizendo que está bem; código com quatro chamadas: girar a cabeça para a direita, estender o cotovelo esquerdo, contrair o cotovelo direito, abrir a mão esquerda, cada uma com quatro argumentos (motion, velocidade, delay, radianos). Em seguida, o feedback humano do exemplo é que o robô não parece muito energético; esse feedback entra no histórico.

## 3.4 Capacidades e API expostas ao modelo [Sec. III, Fig. 2]

- Pepper sob NAOqi v2.5, nomes de juntas e limites conforme a documentação oficial da Aldebaran.
- **Biblioteca de primitivas de baixo nível**: uma função por junta e direção (ex.: head_rotate_up, head_rotate_down, head_rotate_right, left_shoulder_rotate_up, left_elbow_extend, right_elbow_contract, left_hand_open). Cada uma recebe:
  - motion (proxy do serviço de movimento);
  - speed (velocidade de execução);
  - delay (pausa após o movimento, via time.sleep);
  - radians (ângulo alvo/deslocamento).
  - Nota: na assinatura mostrada a ordem é (motion, speed, delay, radians); o prompt exige seguir exatamente essa ordem.
- Cada primitiva tem docstring dizendo o que faz e o limite de ângulo (ex.: cabeça para cima com limite -0,7068 rad).
- Dentro da primitiva há **clamping**: lê o ângulo atual da junta (getAngles), e se o deslocamento ultrapassar o limite, recalcula o deslocamento para parar no limite; depois aplica changeAngles (movimento relativo) e dorme o delay. Ou seja, a segurança de limite está codificada na primitiva, não só no prompt.
- O prompt também traz faixas recomendadas e "visíveis", por exemplo: HeadPitch de -0,7 a 0,6 rad, com 0,3 a 0,5 sugerido para acenos naturais; HeadYaw de -2,0 a 2,0 rad, com 0,5 a 1,0 para viradas visíveis (outras juntas elididas na figura).
- Estado injetado: apenas limites (via biblioteca) e ângulos atuais das juntas, porque gestos co-fala são não funcionais e não precisam de mais percepção do ambiente.

## 3.5 Estrutura do prompt em detalhe [Sec. III LLM Prompting, Fig. 2]

O system prompt, pelo que a Figura 2 mostra (com trechos elididos), contém, nesta ordem aproximada:

1. **Role-playing / persona**: você é o Pepper, robô social assistivo da SoftBank Robotics, que ajuda as pessoas com respostas verbais amigáveis e fáceis.
2. **Directional prompting** para a fala: palavras simples, positivo e paciente, natural, educado e conciso.
3. **Instrução de co-geração**: depois de gerar a resposta falada, gerar também um gesto coordenado que combine com significado, humor e **timing** da fala.
4. **Restrição de vocabulário de ação**: só pode usar as funções listadas, inseridas por um placeholder de docstrings da biblioteca.
5. **Regras numeradas**, incluindo: manter as juntas dentro de faixas recomendadas e visíveis (lista por junta com faixa total e faixa sugerida).
6. **Estado atual**: placeholder com os ângulos atuais.
7. **Instrução de segurança**: o código deve calcular o ângulo atual e não exceder limites.
8. **Regras estritas de saída**: o texto cita instruções como proibir imports e comentários, exigir a ordem exata de parâmetros, e um cabeçalho em caixa alta dizendo que todas as regras de saída estritas devem ser seguidas (instruction prompting).
9. **Esquema de saída repetido no fim**: o prompt reapresenta a estrutura exigida e manda seguir exatamente: um bloco SPOKEN_RESPONSE com uma frase curta, depois um bloco GESTURE_CODE com uma função execute_movement(motion) contendo só chamadas permitidas.

Técnicas declaradas [Sec. III]:
- role-playing prompts (persona);
- directional prompting (estilo da fala);
- constraint-based code generation (proibições e ordem de parâmetros);
- instruction prompting (regras estritas em destaque);
- program synthesis para sequências coerentes de primitivas;
- **meta-prompting**: o próprio system prompt foi refinado iterativamente com análise assistida por LLM;
- **few-shot por histórico**: o histórico de interações anteriores (incluindo, nas iterações de fine-tuning online, o resumo do feedback) funciona como exemplos few-shot.

Formato do few-shot: entradas de histórico como sequência alternada "H: <entrada humana>", "L: <fala do LLM> + <código def execute_movement...>", "H: <feedback>" (Fig. 1). No fine-tuning online, cada entrada adicionada é: a frase, o código gerado e um feedback consolidado (resumo pelo LLM dos comentários livres e das médias de nota).

**Timing**: o modelo é incentivado a inserir intervalos de tempo explícitos entre primitivas (o parâmetro delay e pausas), para sincronizar com a fala. A sequência de primitivas reutilizáveis mais os intervalos compõe a policy [Sec. III Motion Sequence Generation].

## 3.6 Representação de código

- Python executado via exec, com uma função de entrada fixa execute_movement(motion).
- Corpo restrito a chamadas sequenciais das primitivas; sem imports e sem comentários.
- Movimentos relativos (changeAngles) com clamping na primitiva.
- Execução sequencial bloqueante: cada primitiva dorme o delay antes da próxima.

## 3.7 Timing com fala

- A fala é disparada com tts.post.say (assíncrono) e o gesto roda em paralelo, sincronizado só pelos delays escolhidos pelo LLM.
- Não há alinhamento com timestamps de palavras. Os participantes enfatizaram repetidamente a sincronia fala-gesto, e os autores dizem que o TTS nativo do Pepper limitou o alinhamento temporal, o que empurrou a preferência para gestos mais simples [Sec. V.2].

## 3.8 Variedade e repetição

- Temperatura 1,5 (alta de propósito), contrastando com implementações próximas de 0, para estimular variabilidade expressiva, já que várias gestualidades servem para a mesma fala [Sec. III LLM Prompting]. O esquema de saída rígido e as restrições foram mantidos para compensar a estocasticidade.
- No estudo, frases com sobreposição semântica proposital foram incluídas para provocar gestos não determinísticos para sentidos parecidos [Sec. IV.C].
- Resultado: diversidade caiu ao longo das iterações. Na iteração 5 o few-shot incentivou reuso de sequências de iterações anteriores. Sem histórico, o modelo só com DPO teve **mode collapse severo**, reutilizando as mesmas quatro ou cinco gestualidades em todas as categorias. O modelo base com histórico completo gerou gestos parecidos com o combinado e às vezes novos, mas com menos fluidez [Sec. V.2].

## 3.9 Modelos e parâmetros

- Fala e gesto gerados por GPT-4.1 (gpt-4.1-2025-04-14) [Sec. III]. Na introdução fala-se em GPT-4 e ChatGPT genericamente.
- Temperatura 1,5.
- Fine-tuning offline pela API da OpenAI com DPO (direct preference optimisation) e comparação pareada.
- Detalhes de hiperparâmetros de fine-tuning além disso não informados. Figura 4 mostra a taxa de erro (suavizada) durante o DPO por iteração, em cerca de 350 steps, com eixo de 0,3 a 0,9; a curva cai ao longo das iterações (valores exatos não legíveis no texto).

## 3.10 Feedback iterativo (o "RLHF") [Sec. III Iterative Human Feedback]

- Inspirado em EMOTION++ (que usava a própria equipe para feedback); aqui o feedback vem de crowdsourcing para diversidade e escala.
- Cada iteração usa o mesmo conjunto de n entradas e gera n tuplas co-fala. Cada gesto recebe feedback de p participantes, totalizando n vezes p amostras, imitando episódios de RL.
- **Offline**: o modelo aprende, por DPO e comparação pareada, qual de dois gestos candidatos para a mesma fala gera feedback mais alto e é preferido. A fala fica fixa entre iterações.
- **Online**: o LLM resume o feedback das p pessoas num único texto e isso é anexado ao histórico como few-shot. Cada iteração herda o histórico anterior; na iteração i há i-1 ciclos.
- Na prática [Sec. IV.C]: pares formados permutando dentro das cinco categorias, usando a média combinada dos participantes, totalizando 1.350 comparações de código de gesto, mais 150 comparações entre iterações. Ao final o modelo havia sido treinado com 4.000 amostras de feedback e o histórico tinha 4 ciclos de feedback.

## 3.11 Desenho de avaliação [Sec. IV]

- Estudo online iterativo com 5 rodadas (i_max = 5), 4 fine-tunings. Cada rodada com nova coorte de 50 participantes; total 250 adultos, recrutados no Prolific, priorizando falantes nativos de inglês de AU, UK e US, aceitando não nativos com proficiência autodeclarada.
- Hipótese H1: gestos da iteração final serão percebidos como mais satisfatórios que os da primeira.
- 50 frases distintas em 5 categorias de 10: cumprimento, encorajamento, desculpas, explicação, colaboração. Frases geradas pelo GPT-4.1 com as mesmas diretrizes do prompt de persona; estilo coloquial (ex.: parabenizar e incentivar, perguntar como a pessoa está, pedir desculpas por confusão).
- Antes de cada rodada, gestos gerados para as frases fixas e gravados no Pepper; a fala permanece a mesma em todas as rodadas para isolar o efeito no gesto.
- Survey no Qualtrics; participantes recebiam link da documentação das juntas do Pepper para conhecer os limites e não pedir movimentos impossíveis.
- Cada participante via um subconjunto aleatório de 20 vídeos curtos. O conjunto foi dividido em 5 subconjuntos, cada um com 2 frases de cada categoria; cada participante avaliou 2 subconjuntos.
- Escalas Likert de 5 pontos (1 nada, 5 muito) para expressividade, relevância e fluidez; comentário livre opcional (ex.: braços quase não se mexeram).
- 1.000 amostras de feedback por iteração; cada par frase-gesto recebeu 20 avaliações.
- Análise: Welch t-test não pareado; notas médias por frase e depois agregadas por categoria.

## 3.12 Resultados numéricos [Sec. V.1]

- Iteração 5 melhor que iteração 1 em todas as métricas e categorias, p<0,001; H1 suportada.
- A maioria das iterações intermediárias também foi significativamente melhor que a base.
- Iteração 2 teve o maior salto imediato (efeito forte do few-shot de feedback). Depois houve regressão parcial e estabilização, e melhora consistente até a 5 (legenda da Fig. 3).
- Relevância e fluidez melhoraram mais que expressividade. Exemplo: Encouragement–Relevance subiu de 2,00 para 2,78. Maior ganho de expressividade foi modesto: delta de 0,32 em Apology–Expressiveness.
- Apology teve a melhora mais forte em todas as métricas; Greeting e Encouragement também ganharam bastante; Collaboration e Explanation, mais ambíguas, precisaram de mais aprendizado.
- RQ2: atitude positiva, com cerca de metade das avaliações da iteração 5 acima de 3 em 5.
- Médias por categoria e iteração existem só na Figura 3 (eixo de 0 a ~3,0; níveis de significância *, **, ***); os valores exatos não são legíveis no texto extraído.
- **Ablação (Fig. 5)**: quatro condições: Iteração 1 base; Iteração 5 combinado (DPO + few-shot); Iteração 5 só DPO (sem few-shot); Iteração 1 base com few-shot do histórico.
  - Taxas de erro do DPO caíram (Fig. 4), mostrando que aprendeu preferências, mas sozinho produziu padrões robustos porém pouco naturais.
  - Few-shot (no base e no combinado) deu os maiores ganhos gerais, melhorando também expressividade.
  - A contribuição do DPO apareceu mais em relevância e fluidez, onde o combinado superou o base consistentemente.
- **Fig. 6**: número médio de chamadas de primitivas por gesto, por categoria e iteração (eixo de 0 a 10). Mostra poda de funções redundantes na iteração 4; valores exatos não legíveis.

## 3.13 Mudanças qualitativas por iteração [Sec. V.2]

- Iteração 1: pouca diversidade, dominada por levantar braços e abrir mãos repetidamente (exploração inicial).
- Iteração 2: influência forte do few-shot; comentários contra uso de braços fizeram o modelo suprimir quase todo movimento de braço.
- Iteração 3: complexidade reduzida ainda mais; preferência por acenos de cabeça em vez de gestos de corpo inteiro em falas de alto contexto (estratégia conservadora sob ambiguidade).
- Iteração 4: categorias de gesto convergiram, poda de funções redundantes, mais fluidez, comportamentos novos (inclinar o tronco para frente ao pedir desculpas). Braços mais lentos e deliberados, mas cabeça ainda brusca.
- Iteração 5: diversidade caiu no modelo combinado por reuso de sequências antigas via few-shot. Isso sugere que o LLM capta quais gestos são preferidos, mas tem dificuldade de transformar essa preferência em movimento executável.
- Temas recorrentes do feedback: qualidade acima de quantidade; expressividade associada a movimento suave e fluido, não a muitos ou grandes movimentos de junta; tolerância maior à subexpressividade, sobretudo quando braços desnecessários eram omitidos em favor de cabeça natural (por isso desculpas com cabeça baixa foram bem avaliadas); sincronia fala-gesto muito enfatizada; críticas a gestos semanticamente desconexos, não humanos, ou bruscos, rápidos e exagerados.

## 3.14 Modos de falha

- Rigidez e falta de naturalidade no modelo base.
- Overcorrection a partir de feedback (suprimir braços por completo).
- Conservadorismo sob ambiguidade (só acenos de cabeça).
- Mode collapse (4 a 5 gestos para tudo) sem histórico.
- Perda de diversidade por reuso de exemplos do few-shot.
- Movimento de cabeça brusco persistente.
- Sincronia limitada pelo TTS nativo.
- Composição de primitivas de baixo nível não produz suavidade humana por si só.

## 3.15 Limitações e trabalho futuro [Sec. IV.B, Sec. V.2, Sec. VI]

- Vieses culturais e de idioma pelo uso de estímulos em inglês.
- Avaliação por vídeo online.
- Depender só de composição de funções de baixo nível limita a expressividade; sugerem abordagens híbridas com abstrações de movimento de mais alto nível, interpolação de pose, gradientes de movimento ou modelos dinâmicos aprendidos, especialmente para sequências contínuas longas.
- Manter diversidade e fluidez exige mecanismos adicionais.
- Futuro: autocrítica por VLM ou embodiment visual para ancorar melhor o LLM.

## 3.16 Relevância para o Anygoshi

- **Primitivas com clamping embutido.** O Pepper protege limites dentro de cada primitiva, não confiando no modelo. No Anygoshi, o runtime que chama a função por ponto e a função por frame deve limitar deslocamento, velocidade e brilho (clamp por frame e suavização tipo low-pass sobre a saída), para que um código exagerado vire, no pior caso, movimento contido.
- **Faixas "recomendadas e visíveis" além de limites duros.** O prompt do Pepper dá faixa total e faixa sugerida para cada junta. No Anygoshi, documentar no prompt amplitudes típicas em pixels/unidades normalizadas para respirar, acenar, tremer, se encolher, com valores sugeridos, reduz exageros e movimentos invisíveis.
- **Qualidade acima de quantidade; subexpressão é tolerada, brusquidão não.** Esta é a lição de percepção mais forte. Para o Anygoshi: instruir o Claude a preferir poucos movimentos suaves (easing, senoides, envelopes de ataque e decaimento) e proibir saltos; no runtime, interpolar transições entre animações sucessivas em vez de trocar de função de forma abrupta. Os autores sugerem exatamente interpolação de pose e abstrações de mais alto nível; o fato de o Anygoshi gerar funções contínuas no tempo (e não sequências de poses com sleep) já é uma vantagem estrutural.
- **Timing explícito vs âncoras de palavra.** No Pepper, sincronia vinha só de delays escolhidos às cegas, e foi a reclamação recorrente. O Anygoshi ancora `moments` em índices de palavra e o TTS (Pocket TTS) pode fornecer tempos; usar os tempos reais das palavras para disparar os moments, e expor à função por frame o tempo relativo ao moment atual e o envelope de amplitude da fala.
- **Temperatura e variedade.** O Pepper usou 1,5 para variar e ainda assim colapsou com DPO e convergiu com few-shot. Para o Anygoshi: o histórico de respostas recentes no contexto tende a fazer o Claude copiar as próprias animações; é melhor resumir as últimas animações como lista de "já usados" e pedir algo diferente, em vez de deixar o código anterior inteiro no contexto.
- **Esquema de saída repetido no fim do prompt e regras estritas em destaque.** O Pepper reapresenta o formato obrigatório no final e proíbe imports e comentários. No Anygoshi, com JSON contendo código JS, repetir o esquema no fim, proibir acesso a globais (window, document, require), proibir loops sem limite, e validar com parse e execução de teste.
- **Estado atual no prompt.** O Pepper recebe os ângulos atuais. O Anygoshi pode informar ao modelo a forma atual (relógio, retrato, emoji), a postura e o olhar atuais, para que a próxima animação comece de onde a anterior terminou.
- **Feedback do usuário como few-shot resumido.** O ganho maior veio do feedback resumido e injetado como exemplo (iteração 2), mais do que do fine-tuning. Para o Anygoshi, um arquivo local de "preferências de movimento" (ex.: "menos tremor", "gosto quando ele se encolhe ao pedir desculpas") resumido por um LLM e incluído no system prompt é uma forma barata de personalização. Cuidado com overcorrection: um comentário negativo não deve eliminar uma classe inteira de movimento; formular como ajuste de intensidade.
- **Categorias semânticas claras se beneficiam mais.** Desculpas (cabeça baixa, tronco à frente) foram as mais fáceis de acertar. Para o Anygoshi, ter metáforas corporais claras para atos de fala frequentes (pedir desculpas, cumprimentar, encorajar, explicar) como orientação no prompt, deixando o código livre.
- **Contagem de chamadas como métrica.** A Fig. 6 mede quantas primitivas por gesto. No Anygoshi, uma métrica análoga (tamanho do código, número de moments, energia média do movimento) pode ser logada para detectar excesso ou monotonia ao longo do uso.

---
