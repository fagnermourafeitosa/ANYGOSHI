# 7. Generative Agents: Interactive Simulacra of Human Behavior

https://arxiv.org/abs/2304.03442

Autores: Joon Sung Park, Joseph C. O'Brien, Carrie J. Cai, Meredith Ringel Morris, Percy Liang, Michael S. Bernstein. UIST '23, 29 out–1 nov 2023, San Francisco.

## 7.1 Visão geral

- Agentes que simulam comportamento humano crível num sandbox estilo The Sims ("Smallville"), com 25 agentes.
- Arquitetura: LLM + mecanismos para armazenar, sintetizar e recuperar informação. Três componentes: memory stream (observação), reflexão, planejamento/reação.
- LLM: gpt-3.5-turbo (ChatGPT); GPT-4 estava em acesso por convite. Os autores esperam que a arquitetura permaneça útil com modelos melhores.
- Não há estado emocional explícito. O mais próximo de afeto são: a "importância" (poignancy) das memórias e a pergunta "sentimento de [nome] sobre seu progresso recente na vida" usada no resumo em cache do agente.

## 7.2 Mundo e inicialização

- Smallville: café (Hobbs Cafe), bar (The Rose and Crown Pub), parque (Johnson Park), escola/faculdade (Oak Hill College), dormitório, casas, lojas (The Willows Market and Pharmacy, Harvey Oak Supply Store). Construído em Phaser.
- Ambiente como árvore (raiz = mundo; filhos = áreas; folhas = objetos); cada agente guarda uma subárvore do que viu, que pode ficar desatualizada quando sai de uma área. A árvore é convertida em linguagem natural ("há um fogão na cozinha").
- Servidor do sandbox mantém um JSON por agente (local, ação atual, objeto em uso); a cada passo aplica mudanças, move agentes, atualiza estados de objetos (ex.: máquina de café de "idle" para "brewing coffee") e envia ao agente o que está no raio de visão.
- Cada agente começa com um parágrafo de identidade escrito pelos autores (ocupação, relações); cada frase separada por ponto e vírgula vira uma memória inicial.
- A cada passo, o agente produz uma frase de ação ("Isabella Rodriguez está escrevendo no diário"), traduzida em movimento e mostrada como emojis acima do avatar (gerados por LLM).
- Usuário pode falar com agentes assumindo uma persona (ex.: "repórter"), ou dar comandos como "voz interior" do agente (o agente tende a tratar como diretiva); pode entrar no mundo como agente; pode reescrever estados de objetos em linguagem natural ("fogão está queimando") e o agente reage.
- Escolha de local: travessia recursiva da árvore do ambiente com prompt ao LLM em cada nível ("prefira ficar na área atual se a atividade puder ser feita ali"), até uma folha; depois pathfinding tradicional.
- Ao executar ação sobre um objeto, o LLM é consultado sobre o novo estado do objeto.
- Tempo: roda sequencialmente em aproximadamente "tempo real de jogo", onde 1 segundo real = 1 minuto de jogo.

## 7.3 Memory stream: representação

- Lista de objetos de memória; cada objeto tem: descrição em linguagem natural, timestamp de criação, timestamp do acesso mais recente.
- Tipos: observação (evento percebido diretamente: ações próprias, de outros agentes, estado de objetos), reflexão, plano. Todos ficam no mesmo stream e participam da recuperação.
- Motivo para recuperação em vez de resumo: resumir toda a experiência de Isabella para caber no contexto produz resposta genérica; recuperar o relevante produz resposta específica (paixão por fazer as pessoas se sentirem bem-vindas, festa de Dia dos Namorados).

## 7.4 Recuperação: equações e parâmetros

Três componentes, cada um normalizado para [0, 1] por min-max sobre as memórias candidatas:

- Recência: decaimento exponencial sobre o número de horas de jogo desde a última recuperação da memória, com fator 0,995:
  recency(m) = 0,995^(h_m), h_m = horas de jogo desde o último acesso a m.
  Análise própria: meia-vida de ln(0,5)/ln(0,995) ≈ 138 horas de jogo; após 24 h o fator é ≈ 0,887 e após 48 h ≈ 0,786, ou seja, o decaimento bruto é lento; o min-max é que amplifica as diferenças relativas. Como o relógio é o último acesso, recuperar uma memória "a rejuvenesce".
- Importância: o LLM dá uma nota inteira de 1 a 10 na criação da memória, com um prompt que define 1 como puramente mundano (escovar os dentes, arrumar a cama) e 10 como extremamente pungente (término de relação, aprovação na faculdade) e pede a "poignancy" provável da memória. Exemplos: "limpar o quarto" → 2; "convidar o crush para um encontro" → 8.
- Relevância: similaridade de cosseno entre o embedding da memória e o embedding da "query memory" (a situação atual), com embeddings gerados pelo modelo de linguagem.
- Pontuação final:
  score = α_recency · recency + α_importance · importance + α_relevance · relevance,
  com α_recency = α_importance = α_relevance = 1.
- Seleção: as memórias de maior score que couberem na janela de contexto entram no prompt.

## 7.5 Reflexão

- Motivação: com só observações, Klaus escolhe passar uma hora com Wolfgang (com quem mais cruzou, mas superficialmente); com reflexão ("Klaus é apaixonado por pesquisa"; "Maria também se dedica a pesquisa"), escolhe Maria.
- Gatilho: quando a soma das importâncias dos eventos percebidos mais recentes passa de 150. Na prática, 2 a 3 reflexões por dia de jogo.
- Passo 1 (o que refletir): enviar ao LLM os 100 registros mais recentes do stream e pedir as 3 perguntas de alto nível mais salientes que dá para responder sobre os sujeitos daquelas frases. Ex.: "Sobre qual tema Klaus é apaixonado?"; "Qual a relação entre Klaus e Maria?".
- Passo 2: usar cada pergunta como query de recuperação (inclui outras reflexões).
- Passo 3: listar as memórias recuperadas numeradas e pedir 5 insights de alto nível, cada um citando os números das evidências (formato "insight (because of 1, 5, 3)"). Ex.: "Klaus é dedicado à pesquisa sobre gentrificação (because of 1, 2, 8, 15)".
- Armazenamento: cada insight vira memória do tipo reflexão, com ponteiros para as memórias citadas.
- Árvores de reflexão: folhas = observações; nós internos = pensamentos cada vez mais abstratos.

## 7.6 Planejamento e reação

- Problema sem plano: Klaus almoça às 12h, 12h30 e 13h (crível no momento, incrível no tempo).
- Plano = local + hora de início + duração (ex.: 180 min a partir das 9h, no quarto de Klaus no dormitório, ler e anotar para o artigo).
- Geração top-down recursiva:
  1. Plano do dia em linhas gerais (5 a 8 blocos) a partir do resumo do agente (nome, idade, traços inatos, resumo recente) e do resumo do dia anterior; o prompt termina incompleto ("Aqui está o plano de Eddy hoje em linhas gerais: 1)").
  2. Decomposição em blocos de ~1 hora.
  3. Decomposição em blocos de 5–15 minutos.
  Só o plano de alto nível é gerado antecipadamente; o detalhe é gerado just-in-time.
- Planos ficam no memory stream e entram na recuperação; podem ser alterados no meio.
- Reação: a cada passo o agente percebe e grava observações; um prompt com [resumo do agente], data/hora, status, observação e "resumo do contexto relevante da memória" pergunta se o agente deve reagir e como. O resumo de contexto vem de duas recuperações: "qual a relação de [observador] com [entidade observada]?" e "[entidade] está [status]", cujas respostas são resumidas juntas. Se reagir, o plano é regenerado a partir daquele momento.
- Diálogo: a primeira fala é gerada condicionada ao resumo da memória sobre o outro e à intenção de reação; o interlocutor trata a fala como evento, recupera e resume sua memória sobre o falante e sobre o conteúdo, e responde com o histórico do diálogo; repete até um dos dois encerrar.

## 7.7 Resumo do agente em cache (Apêndice A)

- [Agent's Summary Description] é sintetizado periodicamente e cacheado.
- Três recuperações + sumarização em paralelo: "características centrais de [nome]", "ocupação diária atual de [nome]" e "sentimento de [nome] sobre seu progresso recente na vida".
- Nome, idade e traços são concatenados com os três resumos.
- Otimizações sugeridas: gerar diálogo em lote num único prompt; replanejar só as partes do plano invalidadas; paralelizar agentes.

## 7.8 Ligação emoção–memória

- Não há estado emocional, mas a importância é explicitamente "pungência" emocional e controla tanto a recuperação (peso 1 na soma) quanto o gatilho de reflexão (soma > 150). Eventos emocionalmente fortes ficam mais acessíveis e disparam reflexão mais cedo.
- A pergunta sobre o "sentimento" do agente em relação ao progresso na vida entra em quase todos os prompts via resumo em cache: é um estado afetivo de baixa resolução, textual e recalculado periodicamente.
- O Sentipolis (seção 1) reaproveita literalmente esse limiar de 150 e o pipeline de reflexão como sua atualização emocional lenta.

## 7.9 Mapeamento para comportamento

- Puramente textual: memórias recuperadas + resumo do agente → prompts de plano, reação e diálogo → frase de ação → movimento e emojis no sandbox.

## 7.10 Avaliação controlada ("entrevistas")

- Agentes amostrados ao fim de uma simulação de 2 dias de jogo com a arquitetura completa.
- 25 perguntas em 5 categorias (5 por categoria): autoconhecimento ("apresente-se", "descreva sua rotina de dia útil"), memória ("quem é [nome]?", "quem está concorrendo a prefeito?"), planos ("o que você fará amanhã às 10h?"), reações ("seu café da manhã está queimando, o que faz?"), reflexões ("se fosse passar tempo com alguém que conheceu recentemente, quem e por quê?").
- Condições: arquitetura completa; sem reflexão; sem reflexão e sem planejamento; sem observação, reflexão e planejamento (equivale ao estado da arte anterior de agentes só com LLM); humano crowdworker escrevendo no papel do agente.
  - Todas as condições com acesso equivalente às memórias acumuladas até a entrevista (estimativa conservadora, pois agentes ablados não teriam seguido o mesmo caminho).
  - Crowdworkers: um por agente (25), assistiram ao replay e inspecionaram o memory stream; o primeiro autor checou as respostas a "descreva sua rotina"; 4 conjuntos foram refeitos por não atenderem ao critério.
- Avaliadores: 100 participantes do Prolific, EUA, fluentes em inglês, maiores de 18, US$ 15,00/h, ~30 min, consentimento aprovado por IRB; idade mediana na faixa 25–34; 25 mulheres, 73 homens, 2 não binários; 42 com bacharelado, 5 com pós, 13 com associate, restante com ensino médio; 73,0% caucasianos, 7,0% hispânicos, 6,0% asiáticos, 10,0% afro-americanos, 4,0% outros.
- Desenho within-subjects: cada participante viu uma pergunta aleatória por categoria com as respostas das 5 condições para o mesmo agente e ordenou da mais à menos crível.
- Análise: ranks → TrueSkill (μ, σ por condição); Kruskal-Wallis nos ranks; post-hoc de Dunn com correção Holm-Bonferroni; análise qualitativa indutiva com codificação aberta em duas fases.
- Resultados (TrueSkill):
  - Completa: μ = 29,89; σ = 0,72.
  - Sem reflexão: μ = 26,88; σ = 0,69.
  - Sem reflexão e planejamento: μ = 25,64; σ = 0,68.
  - Crowdworker humano: μ = 22,95; σ = 0,69.
  - Sem observação, reflexão e planejamento: μ = 21,21; σ = 0,70.
  - Completa vs. sem memória: Cohen's d = 8,16 (oito desvios-padrão).
  - Kruskal-Wallis: H(4) = 150,29, p < 0,001. Dunn: todos os pares significativos (p < 0,001) exceto crowdworker vs. totalmente ablado.
- Achados qualitativos: com memória, Abigail lembra de Rajiv; sem memória, nega conhecê-lo. Falhas de recuperação: Rajiv diz não acompanhar a eleição embora tenha ouvido sobre Sam; Tom lembra que precisa discutir a eleição na festa mas não tem certeza se a festa existe (fragmento incompleto). Alucinação como embelezamento, não fabricação total: Isabella diz que Sam "fará um anúncio amanhã" (nunca discutido); Yuriko diz que o vizinho Adam Smith "escreveu A Riqueza das Nações" (conhecimento do mundo do LLM vazando). Reflexão necessária para síntese: sem reflexão, Maria não sabe o que dar a Wolfgang; com reflexão, sugere algo ligado a composição musical matemática.

## 7.11 Avaliação ponta a ponta (2 dias de jogo, 25 agentes)

- Difusão de informação: perguntas no fim ("você sabia que há uma festa de Dia dos Namorados?", "sabe quem está concorrendo a prefeito?"), com verificação no memory stream de que quem disse "sim" não alucinou.
  - Candidatura de Sam: de 1 agente (4%) para 8 (32%).
  - Festa de Isabella: de 1 (4%) para 13 (52%).
  - Nenhum dos que afirmaram saber havia alucinado.
- Relações: pergunta "você conhece <nome>?" no início e no fim para todos os pares; par conta como relação se ambos se conhecem; grafo não dirigido de 25 vértices; densidade η = 2·|E| / (|V|·(|V| − 1)).
  - Densidade de 0,167 para 0,74.
  - Das 453 respostas sobre conhecer outros agentes, 1,3% (n = 6) eram alucinadas.
- Coordenação: Isabella convidou, juntou materiais e pediu ajuda para decorar; 5 dos 12 convidados apareceram no Hobbs Cafe; dos 7 ausentes, 3 citaram conflitos (ex.: Rajiv focado na exposição) e 4 demonstraram interesse mas não planejaram ir.
- Só o desejo de Isabella de dar a festa e a paixão de Maria por Klaus foram configurados; espalhar a notícia, decorar, convidar para sair, chegar e interagir foram emergentes.

## 7.12 Modos de falha (análise indutiva)

- Memória crescente dificulta recuperar o relevante e escolher lugar: agentes passam a almoçar no bar (lugar de fim de tarde) depois de descobri-lo.
- Normas físicas mal transmitidas: banheiro do dormitório de uma pessoa usado por várias; lojas que fecham às 17h visitadas depois do horário. Mitigação sugerida: descrever a norma no estado do local ("banheiro individual").
- Efeito do instruction tuning: diálogo formal demais (Mei sempre cumprimenta o marido formalmente e encerra com "foi bom falar com você como sempre") e cooperação excessiva (Isabella aceita sugestões alheias para a festa, como leitura de Shakespeare, e com o tempo os interesses dos outros moldam os dela).

## 7.13 Limitações e ética

- Custo: simular 25 agentes por 2 dias custou milhares de dólares em tokens e levou vários dias; construir a arquitetura levou cerca de um ano.
- Avaliação em horizonte curto; baseline humano não é desempenho humano máximo.
- Robustez desconhecida: prompt hacking, "memory hacking" (conversa que convence o agente de um passado que não ocorreu), alucinação; vieses herdados do LLM; dificuldade com subpopulações marginalizadas.
- Futuro: ajustar (inclusive por fine-tuning) as funções de relevância, recência e importância; paralelizar.
- Ética: risco de relações parassociais; princípios propostos: o agente deve revelar que é computacional e ser alinhado para não, por exemplo, retribuir declarações de amor; impacto de erros em aplicações ubíquas; deepfakes, desinformação e persuasão sob medida (sugere log de auditoria de entradas e saídas); não substituir humanos em estudos de design.

## Relevância para o Anygoshi

- A memória append-only do Anygoshi já é um memory stream; falta a camada de pontuação. Implementar score = recência + importância + relevância (min-max, pesos 1) para escolher quais mensagens antigas entram no prompt é direto, e a "importância" pode ser pedida ao Claude no próprio JSON de resposta (um inteiro 1–10 por troca), evitando uma chamada extra.
- A importância é, de fato, intensidade emocional; ela pode servir a três coisas ao mesmo tempo: recuperação, gatilho de reflexão (soma > 150, ou um limiar calibrado ao ritmo de conversa do Anygoshi, já que um usuário de desktop gera muito menos eventos do que um agente em Smallville) e magnitude do delta de humor (Sentipolis).
- Recência por horas desde o último acesso, com fator 0,995/hora, cabe bem num companheiro de desktop que é usado em sessões espaçadas: memórias recuperadas recentemente ficam "frescas"; as demais esmaecem devagar (meia-vida ≈ 138 h ≈ 5,8 dias de tempo real se o relógio for real).
- Reflexão com citação de evidências ("because of 1, 5, 3") gera memórias semânticas auditáveis sobre o usuário e sobre o próprio ser; o Anygoshi pode guardá-las no mesmo arquivo append-only como entradas de tipo "reflection" com ponteiros.
- O resumo em cache com "sentimento sobre o progresso recente" é o embrião de um estado de humor textual; para o Anygoshi, esse resumo pode ser recalculado periodicamente e combinado com o PAD numérico das outras seções.
- Os modos de falha relatados (formalidade e cooperação excessivas por instruction tuning; interesses dos outros moldando os do agente) são relevantes para um ser que deve ter personalidade própria: o estado e os traços precisam resistir à sugestão do usuário, o que o L/M/S (seção 3) formaliza.
- Os princípios éticos (revelar natureza computacional, não retribuir declarações de amor, log de auditoria) se aplicam diretamente a um companheiro emocional; a memória append-only já funciona como log de auditoria.

---
