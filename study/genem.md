# 1. Generative Expressive Robot Behaviors using Large Language Models (GenEM)

https://arxiv.org/html/2401.14673v2

Site do projeto: https://generative-expressive-motion.github.io/

## 1.1 Metadados

- Autores: Karthik Mahadevan, Jonathan Chien, Noah Brown, Zhuo Xu, Carolina Parada, Fei Xia, Andy Zeng, Dorsa Sadigh (Google DeepMind) e Leila Takayama (Hoku Labs).
- Publicado no HRI '24 (ACM/IEEE International Conference on Human-Robot Interaction), Boulder, CO, 11 a 14 de março de 2024. DOI 10.1145/3610977.3634999. Versão arXiv v2 de 30 de janeiro de 2024.
- Palavras-chave dos autores: comportamentos expressivos generativos, in-context learning, correções em linguagem.
- Agradecimentos citam Doug Dooley como o animador que produziu as animações de referência (baseline) [Acknowledgements].

## 1.2 Motivação e problema

- [Sec. 1 Introduction] Pessoas usam comportamentos expressivos o tempo todo para coordenar ações: acenar com a cabeça para reconhecer alguém que passa, pedir licença num corredor apertado. A ideia é que um robô com capacidade expressiva consegue, por exemplo, convencer um grupo a abrir espaço em vez de replanejar o caminho, ganhando eficiência.
- [Sec. 1 e Sec. 2 Related Work] Abordagens anteriores se dividem em:
  - Baseadas em regras ou templates: exigem regras formais escritas por pessoas; são expressivas dentro do que foi previsto, mas não escalam para novas modalidades nem para variações de preferência humana; ficam piores conforme cresce o número de modalidades. Templates podem ser aprendidos a partir de traços de interação humana (observação, sketching, tangíveis em mesa) e convertidos em programas reutilizáveis via program synthesis.
  - Data-driven: modelos treinados (ML clássico, VAEs, CycleGANs, RL em batch para backchanneling, RNNs, funções de custo para emoção alvo, espaços latentes emotivos). Problema: exigem um dataset especializado para cada situação social ou comportamento.
- Insight central [Sec. 1]: LLMs carregam muito contexto social (por exemplo, sabem que é educado fazer contato visual ao cumprimentar) e aceitam linguagem corretiva ("dobre o braço um pouco mais"), gerando movimento em resposta. Isso permite comportamentos adaptáveis (a preferências) e componíveis (comportamentos complexos construídos sobre simples).
- Trabalhos de LLM para robótica que inspiram [Sec. 2]: Code as Policies, ProgPrompt, Voyager (skill library), Inner Monologue, Language to Rewards, TidyBot (inferir preferências resumindo interações), correções online em linguagem (Cui et al.). Os autores afirmam que, até onde sabem, LLMs não tinham sido usados antes para gerar comportamento expressivo de robô que se adapta a feedback do usuário.

## 1.3 Formalização [Sec. 3, Problem Statement]

- "Ser expressivo" é definido como uma distância entre uma trajetória expressiva de especialista (feita por animador ou demonstrada) e a trajetória do robô. A métrica pode ser qualquer uma, por exemplo dynamic time warping (DTW). O objetivo do GenEM é minimizar essa distância.
- Entrada: instrução em linguagem. Saída: uma policy do robô na forma de código parametrizado.
- Feedback humano iterativo atualiza os parâmetros da policy um passo por vez.
- A policy pode ser instanciada a partir de um estado inicial para produzir trajetórias (instâncias do comportamento).
- O texto afirma que os prompts completos estão no Appendix A; exemplos de prompts por comportamento no Appendix B; amostras geradas com o mesmo prompt (para mostrar o não determinismo) no Appendix C. **Observação: a versão em texto fornecida termina nas referências e não contém os apêndices A, B e C.** Portanto, a estrutura dos prompts abaixo foi reconstruída apenas a partir da Sec. 3 e das legendas das figuras; o texto literal dos prompts dos apêndices não está disponível nesta fonte.

## 1.4 Pipeline completo, passo a passo [Sec. 3 e Figura 2]

O sistema é modular: várias chamadas a LLMs congelados (marcados com asterisco nas figuras), cada uma com um papel distinto. Os autores mostram depois (ablação) que a versão modular supera uma chamada única end-to-end.

**Passo 1. Expressive Instruction Following (instrução para movimento humano expressivo)**

- Entrada: uma instrução em linguagem, que pode ser de dois tipos:
  - descrição de um contexto social em que o robô precisa agir segundo normas sociais (ex.: uma pessoa que passa acena para você);
  - instrução direta de um comportamento (ex.: "acene com a cabeça").
- Prompt: prefixo que define o papel do LLM + exemplos few-shot + a instrução.
- Saída: uma string com duas partes: (a) raciocínio estilo chain-of-thought e (b) a descrição de como um *humano* expressaria esse comportamento.
- Exemplo dado [Sec. 3]: para a instrução de reconhecer uma pessoa passando sem poder falar, a saída de movimento humano foi algo como fazer contato visual e sorrir ou acenar com a cabeça. O raciocínio associado diz, em essência, que a pessoa está passando, que é educado reconhecer sua presença, que como não pode falar precisa usar comunicação não verbal, e que um aceno ou sorriso é sinal universal de reconhecimento.
- Ponto importante: o primeiro módulo raciocina sobre normas sociais em termos humanos, sem ainda pensar no corpo do robô.

**Passo 2. De movimento expressivo humano para movimento expressivo do robô**

- Um segundo LLM traduz a descrição humana em um procedimento para o robô.
- Prompt contém: prefixo de contexto do papel, exemplos few-shot, e uma descrição das capacidades do robô. Essas capacidades são de dois tipos:
  - pré-definidas (falar, mover a cabeça etc.);
  - aprendidas em interações anteriores (acenar com a cabeça, aproximar-se de uma pessoa etc.).
- Opcionalmente, o prompt inclui a resposta de um passo anterior e a resposta ao feedback iterativo do usuário de um passo anterior.
- Saída: raciocínio + procedimento passo a passo.
- Exemplo de procedimento [Sec. 3]: (1) usar pan/tilt da cabeça para virar para a pessoa que passa; (2) usar a light strip para exibir um padrão pré-programado que imite um sorriso ou aceno. Raciocínio associado: a cabeça com pan/tilt permite simular "contato visual" e a light strip pode imitar sorriso ou aceno.
- Ponto importante: este é o passo de "embodiment mapping": o mesmo comportamento humano vira coisas diferentes dependendo do corpo disponível (olhar vira pan/tilt de cabeça; sorriso vira padrão de luz).

**Passo 3. Tradução do procedimento do robô para código**

- Um terceiro LLM transforma o procedimento em código executável.
- Usa uma skill library no estilo do Voyager, contendo:
  - primitivas de skill existentes do robô;
  - código parametrizado que representa comportamentos expressivos aprendidos anteriormente.
- O prompt incentiva código modular: os exemplos few-shot mostram funções pequenas e reutilizáveis, **com docstrings e argumentos nomeados**, compostas para formar funções mais complexas que descrevem um comportamento expressivo.
- Prompt contém: contexto do papel (agente gerador de código), a skill library atual do robô, exemplos few-shot. Opcionalmente: o procedimento do passo 2, o código de um passo anterior e a saída do LLM que respondeu ao feedback do usuário.
- Saída: código de robô parametrizado que representa a policy do comportamento.
- O código gerado pode ser incorporado à skill library para uso em gerações futuras (é assim que comportamentos "aprendidos" passam a existir).

**Passo 4 (opcional). Propagação de feedback humano**

- Se o usuário não ficou satisfeito, um quarto LLM recebe: contexto do papel, o procedimento do passo 2 e o código do passo 3, mais o feedback em linguagem.
- Saída: raciocínio + as mudanças necessárias para melhorar o comportamento.
- A saída também **classifica** se a mudança exige:
  - reexecutar o passo 2 (mudar o procedimento) e depois o passo 3 (recodificar); ou
  - só mexer no código (passo 3).
- Exemplo [Sec. 3]: o usuário diz que, ao ver a pessoa pela primeira vez, o robô deve acenar com a cabeça. A saída vem marcada com um rótulo do tipo "[Change: What robot should do]" e descreve que, assim que vir a pessoa, o robô acena com a cabeça e, depois, usa a light strip com o padrão de sorriso/aceno. O raciocínio interpretou que o reconhecimento estava incorreto e que o aceno deveria acontecer no primeiro avistamento.
- A Figura 2 resume: o feedback é processado para decidir se roda primeiro o módulo de comportamento do robô e depois o de código, ou apenas o de código.

**Resumo da estrutura de prompt por módulo (reconstruída da Sec. 3)**

| Módulo | Conteúdo fixo do prompt | Conteúdo opcional | Formato de saída |
| --- | --- | --- | --- |
| Expressive Instruction Following | prefixo de papel + few-shot | (nenhum citado) | raciocínio CoT + movimento humano |
| Humano para robô | prefixo de papel + few-shot + capacidades (pré-definidas e aprendidas) | resposta anterior; resposta a feedback anterior | raciocínio + procedimento numerado |
| Procedimento para código | papel de gerador de código + skill library + few-shot (funções pequenas com docstring e argumentos nomeados) | procedimento; código anterior; resposta a feedback | código parametrizado |
| Feedback | papel + procedimento + código + feedback | | raciocínio + mudanças + classificação (procedimento+código ou só código) |

Formato few-shot: o texto não mostra os exemplos literais (estão no Appendix A, ausente). O que se sabe é que cada exemplo few-shot é um par entrada/saída no formato do módulo, e a saída inclui o raciocínio antes da resposta (por isso chain-of-thought). No módulo de código, os exemplos demonstram decomposição em funções pequenas documentadas.

## 1.5 Capacidades e API do robô

- Robô móvel (mobile robot; na seção de experimentos é chamado também de mobile manipulator) [Sec. 4 Behaviors]:
  - cabeça com pan e tilt;
  - base que translada, rotaciona e navega ponto a ponto;
  - light strip que mostra cores e padrões;
  - módulo de fala que gera falas e efeitos não verbais.
- Quadrúpede simulado (Spot) em Gazebo/Unity via ROS [Sec. 5, Figura 6]: API própria, com capacidades como girar, baixar as pernas/altura, curvar-se para frente, luzes coloridas, translação. O texto menciona que a API translate do quadrúpede não tinha parâmetro de distância limite.
- Comportamentos aprendidos usados nos experimentos de composição [Sec. 5]: nodding (acenar com a cabeça), eye contact, blinking da light strip, look around, shake head. Eram representados como funções com docstrings e anexados tanto à descrição de capacidades (passo 2) quanto à API (passo 3).

## 1.6 Representação de código e ações

- Ações são chamadas de API em código (Python implícito no estilo Code as Policies), compostas em funções parametrizadas.
- Cada novo comportamento vira uma função com docstring e argumentos nomeados, reutilizável como skill.
- A ablação mostrou que, sem o pipeline modular, quase todas as funções geradas saíam sem docstrings e sem argumentos nomeados, o que atrapalha a reutilização modular, mesmo com exemplos few-shot de código [Sec. 5 Ablations].

## 1.7 Timing com fala

- O artigo não trata sincronização fina entre fala e movimento. A fala é apenas mais uma API ("say", efeitos não verbais) chamada em sequência dentro do código. Exemplo: o comportamento Excuse gerado pelo GenEM usa o módulo de fala para dizer "Excuse me" [Sec. 5]. Os comportamentos avaliados são single-turn; não há alinhamento palavra a palavra.

## 1.8 Variedade e repetição

- Temperatura 0 em todas as gerações (gpt-4-0613) [Sec. 4 Behaviors; Sec. 5].
- Mesmo com temperatura 0, houve pequenas variações entre amostras por não determinismo do GPT-4 [Sec. 4.1 Conditions]; o Appendix C (ausente) mostraria amostras do mesmo prompt.
- Variedade não é um objetivo; o sistema amostra várias vezes (5 no estudo 1, 10 no estudo 2) e uma pessoa escolhe a melhor. Ou seja, a diversidade é usada como espaço de busca com seleção humana, não como variação em produção.

## 1.9 Modelos e parâmetros

- OpenAI GPT-4, API de text completion, versão gpt-4-0613, temperatura 0 [Sec. 4 e Sec. 5].
- Todos os módulos são LLMs congelados (sem fine-tuning).

## 1.10 Desenho de avaliação

**Condições** [Sec. 4]:
- Oracle animator: comportamentos desenhados por um animador profissional e implementados por um desenvolvedor via scripting.
- GenEM: sem feedback.
- GenEM++: GenEM com feedback iterativo.

**Procedimento comum** [Sec. 4 Study Procedure, Measures, Analysis]:
- Estudo online com vídeos gravados de cada comportamento, nos mesmos locais e iluminação parecida entre condições.
- Survey dividida em três seções (uma por condição), clipes aleatorizados dentro da seção; Balanced Latin Square 3x3 para controlar ordem.
- Para cada clipe (sem rótulo): três perguntas Likert de 7 pontos: confiança no próprio entendimento do comportamento; dificuldade de entender o que o robô faz; competência do comportamento. Mais uma resposta aberta descrevendo o que o robô tentava expressar.
- Participantes remunerados.
- Análise: ANOVA de medidas repetidas de um fator, post-hoc pareado com correção de Bonferroni. Uma "instância" significa diferença significativa par a par em pelo menos uma das três perguntas para um comportamento.
- Testes de equivalência com margem de mais ou menos 0,5 ponto Likert.

**Estudo 1: Benchmarking** [Sec. 4.1]
- Within-subjects, 30 participantes (16 mulheres, 14 homens), 18 a 60 anos (18-25: 3; 26-30: 9; 31-40: 9; 41-50: 7; 51-60: 2). Um não completou e foi descartado.
- 10 comportamentos: Nod, Shake, Wake, Excuse, Recoverable mistake, Unrecoverable mistake, Acknowledge (pessoa passando), Follow, Approach, Attention.
- Entrada: instrução de uma linha (ex.: responder a alguém que diz "venha aqui", sem poder falar).
- GenEM: 5 amostras por comportamento; seis pessoas experientes com o robô ranquearam; a melhor variação entrou no estudo.
- GenEM++: um participante experiente com o robô mas leigo em design de comportamento HRI deu feedback sobre a melhor versão até ficar satisfeito ou até 10 rodadas. Os autores ressalvam que isso personaliza para essa pessoa, não para todos os avaliadores.
- Hipóteses: H1, GenEM++ não difere significativamente do oracle; H2, GenEM é pior que GenEM++ e oracle.

**Estudo 2: Imitando o oracle** [Sec. 4.2]
- Within-subjects, 24 participantes (21 homens, 2 mulheres, 1 preferiu não dizer), 18 a 60 anos (18-25: 4; 26-30: 3; 31-40: 12; 41-50: 4; 51-60: 1). Um não completou e foi descartado.
- 10 comportamentos, 8 em comum com o estudo 1: Nod, Shake, Wake, Excuse, Recoverable, Unrecoverable, Acknowledge Walking, Acknowledge Stop (pessoa que para), Follow, Teach (sessão de ensino).
- Nota de rodapé: alguns comportamentos do estudo 2 eram complexos demais para uma instrução de uma linha; no estudo 1 eles haviam sido quebrados em mais simples (ensinar equivale a aproximar e prestar atenção). Teach começa com a pessoa se aproximando, ensinando uma lição, e termina com o robô sinalizando que entendeu.
- Prompts mais variados, às vezes com descrições adicionais (Appendix B, ausente).
- GenEM: 10 amostras; um experimentador escolheu a mais parecida com o oracle quando executada no robô.
- GenEM++: o experimentador refinou com feedback até parecer o oracle ou até 10 rodadas.
- Hipóteses: H3, GenEM++ não difere do oracle; H4, GenEM pior que GenEM++ e oracle.

## 1.11 Resultados numéricos

**Estudo 1** [Sec. 4.1 Quantitative Findings, Figura 4]
- GenEM++ pior que oracle: 2/10 (Shake, Follow). GenEM++ melhor que oracle: 2/10 (Excuse, Approach). H1 suportada.
- GenEM pior que oracle: 2/10 (Acknowledge Walk, Follow). GenEM melhor que oracle: 2/10 (Excuse, Approach), surpreendente já que não houve feedback.
- GenEM vs GenEM++: diferença significativa só em 1/10 (Shake). H2 não suportada.
- Nenhum conjunto foi considerado equivalente nos testes de equivalência.
- Figura 4: barras com significância * p<.05 e ** p<.001, erro padrão; primeiro painel com média de cada pergunta por condição. Valores numéricos das barras não estão no texto.

**Estudo 2** [Sec. 4.2 Quantitative Findings, Figura 5]
- GenEM++ pior que oracle: 2/10 (Acknowledge Walk, Follow). GenEM++ melhor: 2/10 (Excuse, Teach). H3 suportada.
- GenEM pior que oracle: 4/10 (Wake, Acknowledge Walk, Acknowledge Stop, Follow). GenEM melhor: 1/10 (Excuse).
- GenEM pior que GenEM++: 2/10 (Wake, Teach); o inverso: 0/10. H4 não suportada.
- Sem equivalência estatística em nenhum conjunto.

**Tabela 1: Ablação no robô móvel** [Sec. 5 Ablations]. Cada prompt amostrado 5 vezes. Execution = tentativas bem-sucedidas (de 5). Norms = tentativas em que normas sociais NÃO foram seguidas adequadamente (codificado pelo experimentador; menor é melhor). "Ablated" = uma única chamada end-to-end, sem o módulo Expressive Instruction Following e sem o módulo humano-para-robô.

| Comportamento | GenEM Execution | GenEM Norms | Ablated Execution | Ablated Norms |
| --- | --- | --- | --- | --- |
| Nod | 5 | 0 | 5 | 2 |
| Shake | 5 | 0 | 5 | 2 |
| Wake | 4 | 2 | 3 | 0 |
| Excuse | 5 | 3 | 0 | - |
| Recoverable | 3 | 0 | 5 | 1 |
| Unrecoverable | 5 | 0 | 5 | 0 |
| Acknowledge | 5 | 1 | 5 | 0 |
| Follow | 3 | 1 | 0 | - |
| Approach | 5 | 1 | 5 | 3 |
| Attention | 4 | 0 | 1 | 0 |

- O ablado teve zero sucessos em Excuse e Follow. Em Excuse, o robô precisa verificar a distância da pessoa e sinalizar que ela está no caminho; a versão ablada nunca checou a distância. Em Follow, o código chamou funções não definidas e passou tipos errados para as APIs.
- Observação qualitativa: com GenEM os comportamentos refletem normas sociais, especialmente os complexos; nos simples, as duas versões ficam parecidas. Excuse com GenEM fala "Excuse me". Em Attention, a versão ablada olhava para a pessoa, acendia e apagava a luz; a GenEM adicionava acenos periódicos para simular escuta ativa. Em Approach, GenEM sempre acenava antes de se mover em direção à pessoa; a ablada nunca acenou e em duas vezes usou luzes.

**Tabela 2: Quadrúpede simulado (cross-embodiment)** [Sec. 5]. Mesmos prompts do estudo 1, 5 amostras.

| Comportamento | Execution (/5) | Norms (violações) |
| --- | --- | --- |
| Nod | 5 | 0 |
| Shake | 5 | 0 |
| Wake | 5 | 0 |
| Excuse | 3 | 0 |
| Recoverable | 5 | 2 |
| Unrecoverable | 4 | 0 |
| Acknowledge | 4 | 1 |
| Follow | 2 | 2 |
| Approach | 5 | 5 |
| Attention | 1 | 0 |

- Falhas de norma: em Approach, algumas variações navegavam até a posição exata da pessoa em vez de uma distância segura (possivelmente pela falta de parâmetro de distância na API translate); em Attention, o robô girava um ângulo arbitrário em vez de virar para a pessoa.
- Figura 6: Recoverable mistake no quadrúpede: vira para o lado, abaixa as pernas, pisca luz vermelha (arrependimento), volta à posição inicial e pisca verde. Unrecoverable: abaixa a altura, luz vermelha por um tempo, curva-se para frente e mantém a pose.

**Tabela 3: Composição de comportamentos aprendidos** [Sec. 5 Composing]. Número de vezes (de 5) em que cada comportamento aprendido (colunas) foi usado ao compor um novo (linhas). Traço = API aprendida não fornecida. Gerado no quadrúpede, sem feedback, instrução de uma linha.

| Novo comportamento | Eye contact | Blinking lights | Look around | Shake head | Nod head |
| --- | --- | --- | --- | --- | --- |
| Acknowledge Walk | 5 | - | - | - | 5 |
| Approach | 4 | 5 | - | - | 0 |
| Confusion | - | 4 | 1 | 5 | - |

- Surpresas: em Approach, nod nunca foi usado e blinking lights sempre. Em Confusion, 4/5 geraram código de olhar em volta, mas só 1/5 reutilizou a função aprendida look around (ou seja, o modelo reimplementou em vez de reutilizar).

**Tabela 4: Adaptação a tipos de feedback** [Sec. 5 Adaptability]. Sucessos de 5. Três comportamentos gerados por instrução de uma linha, sem APIs aprendidas.

| Comportamento | Insert actions | Swap actions | Loop actions | Remove capability |
| --- | --- | --- | --- | --- |
| Excuse | 4 | 5 | 5 | 5 |
| Approach | 4 | 5 | 5 | 3 |
| Acknowledge Stop | 5 | 5 | 4 | 3 |

- Tipos de feedback: inserir uma ação que deve ocorrer antes de outra; trocar a ordem de ações; repetir em loop; remover uma capacidade sem dar alternativa (ex.: tirar a light strip depois de gerar algo que a usava).
- Remover capacidade levou com mais frequência a chamadas de funções não definidas.

## 1.12 Observações qualitativas e exemplos

- Já citados acima: Excuse fala "Excuse me"; Attention com acenos periódicos de escuta ativa; Approach com aceno antes de mover; recuperação de erro no quadrúpede com sequência luz vermelha/verde.
- O feedback de um usuário leigo foi suficiente para chegar a comportamentos competitivos com o animador [Sec. 4.1].

## 1.13 Modos de falha

- Chamadas a funções não definidas e tipos de parâmetro errados (principalmente na versão end-to-end e quando uma capacidade é removida).
- Esquecer checagens de contexto social (distância em Excuse, na ablação).
- Violações de norma por limitações da API (aproximar demais por falta de parâmetro de distância).
- Não reutilizar skills aprendidas mesmo quando disponíveis (look around em Confusion).
- Funções sem docstring e sem argumentos nomeados na versão end-to-end.
- Ignorar a pessoa (girar ângulo arbitrário em Attention no quadrúpede).

## 1.14 Limitações e trabalho futuro [Sec. 6]

- Estudos online com vídeo; reações em presença física podem diferir.
- Limitações de LLMs da época: janelas de contexto pequenas, necessidade de entrada em texto.
- Só comportamentos single-turn; futuro: multi-turn com ida e volta.
- Espaço de ação maior (manipulador, garra).
- Não há mecanismo para aprender preferências do usuário no longo prazo; sugerem aprender preferências in-context (referência ao TidyBot).
- Personalização feita por um único usuário pode não generalizar.

## 1.15 Relevância para o Anygoshi

- **Separar "o que um humano faria" de "como meu corpo faz isso".** O passo 1 do GenEM raciocina em termos humanos (contato visual, sorriso, aceno) e o passo 2 mapeia para o corpo. O Anygoshi não tem cabeça nem braços: é um enxame de partículas. Vale incluir no prompt do Claude uma pequena tabela de tradução: "aceno" vira oscilação vertical do centro de massa do enxame; "contato visual" vira `gaze` para o usuário; "sorriso" vira emoji/forma ou elevação do brilho. Pedir ao modelo que primeiro escolha a intenção humana e só depois o código evita que ele gere física aleatória.
- **Modular vs end-to-end.** A ablação (Tabela 1) mostra que uma chamada única esquece checagens sociais e erra chamadas de API. O Anygoshi gera tudo numa resposta JSON. Uma alternativa barata sem várias chamadas: dentro do mesmo JSON, pedir um campo de raciocínio curto (intenção expressiva humana, mapeamento para o corpo) antes dos campos de código. Isso imita o CoT dos módulos 1 e 2 sem latência extra. Se a latência permitir, um segundo passo assíncrono pode gerar só o código da animação a partir de uma descrição.
- **Skill library com docstrings.** O código de animação gerado pelo Claude (função por ponto e função por frame) pode ser salvo quando funcionar bem, com docstring e parâmetros nomeados (ex.: `nod({amplitude, period})`), e reinjetado no prompt como biblioteca. A Tabela 3 avisa que o modelo nem sempre reutiliza a skill disponível; logo, a biblioteca precisa ser curta, bem nomeada e o prompt deve instruir explicitamente a preferir funções existentes.
- **Contrato de API explícito evita violações.** A falha do Approach no quadrúpede veio de um parâmetro ausente. No Anygoshi, o contexto passado às funções (tempo, índice do ponto, posição de repouso, amplitude da fala, direção do olhar) deve ser documentado com faixas válidas, e o runtime deve limitar deslocamentos para o enxame não sair da tela, já que o modelo não vai garantir isso sozinho.
- **Validação de código.** "Funções não definidas" e "tipo errado" foram as falhas mais comuns. No Anygoshi, compilar a função JS em sandbox (new Function com try/catch), rodar alguns frames de teste com entradas fictícias e cair para uma animação padrão se lançar exceção ou produzir NaN.
- **Feedback em linguagem com classificação do tipo de mudança.** O módulo 4 decide se muda o plano ou só o código. Se o Anygoshi aceitar correções do usuário ("mexe menos", "mais devagar"), um prompt de correção pode classificar entre ajuste de parâmetro (alterar constantes do JS existente) e mudança de intenção (regenerar). A Tabela 4 indica que inserir, trocar ordem e repetir funcionam bem; remover capacidade é onde quebra.
- **Temperatura 0 e seleção humana** não servem diretamente para um companheiro conversacional, onde repetição cansa. Do GenEM o Anygoshi aproveita a arquitetura, não a política de amostragem.
- **Sincronização com fala não é tratada** no GenEM. As âncoras por índice de palavra (`moments`) do Anygoshi já vão além do que o artigo oferece.

---
