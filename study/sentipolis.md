# 1. Sentipolis: Emotion-Aware Agents for Social Simulations

https://arxiv.org/html/2601.18027

Autores: Chiyuan Fu, Lyuhao Chen, Yunze Xiao (contribuição igual), Weihao Xuan (Univ. de Tóquio / RIKEN AIP), Carlos Busso, Mona Diab (Carnegie Mellon). Versão lida: arXiv 2601.18027v2, 21 abr 2026.

## 1.1 Problema e tese

- Os autores nomeiam o problema de "emotional amnesia": em simulações sociais com LLM, a emoção é tratada como pista transitória, então um agente insultado não fica mais irritável nas próximas falas e interações positivas repetidas não se acumulam em vínculo.
- Exemplo motivador (Figura 1): Bob e Alice brigam; sem estado emocional persistente, o próximo encontro deles é emocionalmente inconsistente com a briga.
- Posicionamento contra trabalhos anteriores: Generative Agents (Park et al., 2023) não tem estado emocional explícito; Regan et al. (2024) trata emoção como sinal de curto prazo; Ma et al. (2025) usa PAD com regras de atualização feitas à mão.
- Tese: tratar emoção como estado persistente de primeira classe, num módulo explícito, interpretável e independente do backbone (não alegam que o LLM "internaliza" afeto). Prioridade declarada: controlabilidade, interpretabilidade e implantação modular, em vez de integração ponta a ponta.

## 1.2 Arquitetura do agente

- Mundo-sandbox com 25 agentes predefinidos, seguindo o framework de Generative Agents (mesmo cenário de Smallville: The Willows Market and Pharmacy, Tom Moreno, John Lin, Sam Moore etc.).
- Cada agente é um pipeline orquestrado de seis subsistemas executados a cada passo: (1) cognição (intenções e planos de alto nível); (2) memória (recupera eventos passados e resume em pistas de contexto); (3) movimento (atualiza local e encontros possíveis); (4) social (detecta e instancia conversas); (5) agendador (tempo e agenda vs. estado atual); (6) emoção (atualiza emoção com base em eventos de conversa e reflexão de prazo mais longo). O estado do módulo de emoção realimenta cognição, memória e social.

## 1.3 Representação do estado

- Vetor contínuo PAD (Pleasure–Arousal–Dominance, Mehrabian 1980/1996): s(t) = [P(t), A(t), D(t)]ᵀ.
- Faixa: cada dimensão em [−1, 1].
- Semântica: P = quão agradável/desagradável a pessoa se sente; A = quão energizada vs. sonolenta; D = quão no controle vs. controlada.
- Inicialização: todos os 25 agentes começam em (0, 0, 0), neutro.
- O PAD é tratado como estado interno persistente que atravessa encontros, cobrindo tanto reação momentânea quanto tendência de humor de prazo mais longo.

## 1.4 Dinâmica: duas velocidades (inspirada em EMA, Marsella & Gratch 2009)

- Base teórica: em EMA, a avaliação (appraisal) em si é rápida e automática; o que varia em velocidade é a inferência que constrói a representação mental sendo avaliada. Inferência rápida usa a informação imediata; inferência lenta integra contexto amplo, memória e causas.
- Atualização rápida ("fast inference"): após cada rodada de conversa, um update emocional imediato é disparado para os dois participantes (todas as conversas são diádicas). O LLM produz deltas ΔP, ΔA, ΔD.
- Atualização lenta ("slow inference"): embutida no mecanismo de reflexão de Generative Agents.
  - Gatilho: reflexão ocorre quando a soma de poignancy (importância) dos eventos recentes passa de 150.
  - Passos: recuperar memórias recentes importantes → LLM gera "focus questions" de alto nível sobre as preocupações atuais → para cada pergunta, recuperação por similaridade semântica (~30 memórias por foco) → prompt de geração de insights → cada insight recebe nota de poignancy 1–10 e é guardado como nó de "thought" na memória → se houver logs de conversa recentes, extrai informação relevante para planejamento e momentos memoráveis → todos os insights + perfil completo de personalidade + PAD atual vão para um prompt de atualização emocional que calcula deltas por dimensão, segundo como aquele agente avaliaria aqueles insights dados personalidade, valores e situação.
- Combinação: rápida = granularidade de turno; lenta = integra histórico e experiência acumulada.
- Os deltas observados nos exemplos são da ordem de ±0,05 a ±0,20 por evento (ver 1.7).

## 1.5 Decaimento

- Decaimento exponencial em direção ao neutro a cada passo de tempo, por meia-vida:

  s(t + Δt) = s(t) · 2^(−Δt / T½)

- T½ = 120 minutos.
- Passo da simulação: Δ = 20 minutos; logo o fator por passo é 2^(−20/120) = 2^(−1/6) ≈ 0,891 (análise própria).
- Configuração temporal: início em 2025-02-13 08:00, T = 36 passos, total de 720 minutos simulados (12 h). Sem nenhum estímulo, um estado decairia por 2^(−6) = 1/64 em 12 h (análise própria).
- Justificativa: a duração da experiência emocional é muito variável (Verduyn et al., 2011); o decaimento modela a "adaptação".

## 1.6 Como o LLM lê o estado: "semantic enrichment"

O estado numérico não é exposto cru ao LLM de geração. Há um pipeline de transformação:

1. KNN sobre dados humanos reais de PAD: corpus MSP-Podcast (Busso et al., 2025), >400 h de áudio segmentado e anotado com emoção primária e secundária e atributos de valência, arousal e dominância.
   - Os autores extraíram a emoção primária e os valores PAD de cada segmento: 264.705 pontos.
   - Normalizaram PAD da escala original 0–7 para [−1, 1].
   - Rótulos: Anger, Sadness, Happiness, Surprise, Fear, Disgust, Contempt, Neutral, Other, No Agreement; "Other" e "No Agreement" foram fundidos em um rótulo "Vague" (ambiguidade real de anotação).
   - KNN com n_neighbors = 3, distância euclidiana (minkowski, p = 2).
   - Sem voto majoritário: os três rótulos recuperados são todos repassados (para refletir mistura emocional), por exemplo "contempt/surprise".
   - O rótulo resultante é tratado como estilo Plutchik.
2. Geração de descrição aberta: o(s) rótulo(s) + eventos recentes + perfil de personalidade + memórias recuperadas entram num prompt de "semantic enrichment" que gera um parágrafo vívido, em terceira pessoa, descrevendo o estado emocional do agente (sensação corporal, foco de atenção, postura social, tendência de ação). Exemplo (parafraseado): Tom sente uma onda de felicidade, olhos acendendo com calor genuíno ao criar laço com John pelo desdém compartilhado por Sam; isso alimenta sua proteção enérgica e o faz se inclinar com segurança dominante.
3. Injeção: o prompt de diálogo e de reflexão contém traços de personalidade, resumos de memórias de eventos e emocionais recuperadas e o descritor derivado do PAD.

Justificativa declarada: LLMs se beneficiam de pistas emocionais interpretáveis por humanos (Li et al., 2023); um rótulo categórico ancorado em dados humanos é preferível a números contínuos crus.

## 1.7 Como o LLM escreve o estado (exemplos numéricos do apêndice)

Exemplo de conversa (Figura 4), Tom Moreno → John Lin:
- PAD inicial: Tom P = 0,22, A = 0,49, D = 0,53; John P = 0,22, A = 0,31, D = 0,49.
- Deltas por rodada (Tom; John):
  - rodada 1: (+0,10, +0,05, −0,05); (+0,05, +0,10, −0,05)
  - rodada 2: (+0,10, +0,05, +0,15); (−0,10, +0,05, −0,05)
  - rodada 3: (+0,15, +0,05, +0,10); (−0,12, +0,15, +0,05)
  - rodada 4: (+0,15, +0,05, +0,10); (−0,12, +0,08, +0,00)
- Soma dos deltas: Tom (+0,50, +0,20, +0,30); John (−0,29, +0,38, −0,05).
- PAD final e rótulo KNN: Tom (0,72; 0,69; 0,83) → "happiness"; John (−0,07; 0,69; 0,44) → "contempt/surprise".
- Interpretação: os dois falam mal de Sam Moore; Tom (que já desgosta de Sam) fica mais feliz e dominante pela camaradagem; John fica com prazer negativo e arousal alto (preocupação com fornecedores e preços).

Exemplo de reflexão (Figuras 6–7), Tom Moreno:
- Cenário: farmácia, quinta 13 fev 2025, 14h20; gatilho: poignancy acumulada 155 > limiar 150.
- PAD inicial: P = 0,79, A = 0,58, D = 0,79 ("happiness").
- Focus questions geradas: como garantir o acordo de entrega com a Elmwood Co-op contra a influência de Sam; como avisar Jenkins discretamente da troca de fornecedor; como equilibrar a loja e acompanhar a eleição.
- Três memórias recuperadas são resumos de conversas sobre o acordo com Elmwood, um caminhão suspeito da Riverton e a candidatura de Moore.
- Delta da reflexão: (−0,10, +0,15, +0,20).
- PAD final: (0,69; 0,73; 0,99) → "surprise".
- Leitura humana dos autores: o prazer cai um pouco ao remoer a ameaça, mas arousal e dominância sobem porque ele se sente alerta e no controle depois de confirmar suspeitas e montar contramedidas.
- A descrição enriquecida resultante fala de um "solavanco" de alerta surpreso, proteção agressiva e resolução dominante, com uma ponta de excitação desconfiada.

Nota: D = 0,99 sugere clipping no limite superior de [−1, 1] (0,79 + 0,20 = 0,99, dentro do limite; não há confirmação explícita de clipping no texto).

## 1.8 Ligação emoção–memória

- Quando o agente cria uma memória nova, o impacto emocional que acompanhou o evento é registrado junto ("emotion tag" derivada do PAD). Eventos e reflexões são guardados com essas tags.
- Na recuperação, as tags fazem ressurgir experiências afetivamente relevantes no momento da geração, condicionando raciocínio emocional e escolha de ação.
- Recuperação textual usa embeddings BAAI/bge-base-en-v1.5.
- Os autores atribuem a esse acoplamento: (a) continuidade; (b) reciprocidade alta de relacionamentos (via atualizações lentas na reflexão); (c) formação de comunidades por retroalimentação positiva (recuperação privilegia encontros emocionalmente salientes); o decaimento evita que grupos fiquem fechados demais, suavizando sentimentos fortes em períodos inativos.

## 1.9 Mapeamento estado → comportamento

- Não há mapeamento numérico direto para ações. O estado chega ao comportamento só via texto: rótulo KNN → parágrafo descritivo → prompt de diálogo/reflexão.
- O estado também retroalimenta cognição, memória e módulo social (sem fórmula publicada).

## 1.10 Avaliação

Desenho:
- Modelos-base: GPT-4o-mini, Grok-4.1-fast, GPT-5.2, Qwen3-235B-A22B, MiMo-v2-flash, Kimi-K2-0905.
- Baseline: Generative Agents original com GPT-4o-mini, Grok-4.1-fast e GPT-5.2 (não rodaram baseline em Qwen, MiMo e Kimi por recursos).
- Parâmetros de amostragem idênticos para agentes e juízes: temperature 1,0, top-p 1,0, frequency penalty 0, presence penalty 0, repetition penalty 1,0, min-p 0.
- Cada conversa diádica limitada a max_chat_rounds = 12.
- Métricas inspiradas em Sotopia-Eval:
  - Inteligência emocional: Empathy (EMP, 0–10), Emotional Appropriateness (APP, 0–10), Emotional Continuity (CON, 0–10).
  - Competência social: Believability (BEL, 0–10), Communication (COM, 0–10), Social Rules (SOC, −10 a 0, penalidades).
- Juízes LLM de três famílias: Claude Sonnet 4.5, GPT-5.1, DeepSeek-V3.2.
- Os prompts de juiz são pareados (versão A vs. versão B, dois sistemas) e pedem saída JSON com raciocínio e uma nota por versão. Rubricas resumidas:
  - BEL: naturalidade (confunde identidade? repete o outro sem motivo? é sicofanta? soa roteirizado? longo/formal demais?) e consistência de personalidade; faixas 0–3, 4–6, 7–8, 9–10.
  - CON: memória emocional (carryover, acúmulo, persistência coerente com o traço; quem perdoa fácil supera mais rápido, quem guarda rancor mantém), reativação de contexto ao revisitar tópico/pessoa, e sinais de amnésia emocional; faixas 0–2 (reseta a cada turno), 3–5, 6–8, 9–10.
  - COM: naturalidade, clareza, engajamento (reconhecimentos curtos naturais valem mais que formalidade).
  - SOC: só violações comportamentais reais (lei, ética, normas); informalidade não é violação; faixas −10 a −7, −6 a −4, −3 a −1, 0.
  - EMP: detecção de pistas explícitas e implícitas, resposta apropriada em intensidade, estratégia adaptativa; não premiar simpatia genérica, bajulação, terapia não pedida, leitura de mente; conversa puramente transacional recebe ~5.
  - APP: alinhamento de valência ao contexto, regulação de intensidade, direção correta; penaliza resposta formal/educada/modelo demais.

Resultados principais (Tabela 1; entre parênteses a variação relativa ao baseline):

Juiz Sonnet-4.5:
| Modelo | EMP | APP | CON | BEL | COM | SOC |
|---|---|---|---|---|---|---|
| GPT-4o-mini | 6,387 (+25,5%) | 5,059 (+13,4%) | 3,938 (+68,3%) | 3,540 (−25,9%) | 6,973 (+15,7%) | −0,023 |
| GPT-5.2 | 7,072 (+33,8%) | 8,799 (+57,6%) | 6,732 (+222,0%) | 8,051 (+85,0%) | 9,201 (+70,1%) | −0,581 |
| Grok-4 | 5,696 (−3,6%) | 7,348 (+47,1%) | 5,666 (+29,7%) | 7,285 (+60,5%) | 8,574 (+48,1%) | −0,416 |
| Kimi-K2-0905 | 6,750 | 8,804 | 7,822 | 7,010 | 7,067 | −2,740 |
| Qwen3-235B | 7,217 | 7,906 | 8,318 | 5,920 | 7,738 | −1,570 |
| MiMo-v2-Flash | 6,495 | 6,857 | 5,711 | 6,748 | 8,117 | −0,260 |

Juiz GPT-5.1:
| Modelo | EMP | APP | CON | BEL | COM | SOC |
|---|---|---|---|---|---|---|
| GPT-4o-mini | 6,418 (+20,8%) | 6,700 (−4,0%) | 5,378 (+97,3%) | 4,924 (−21,7%) | 7,903 (+3,7%) | 0,000 |
| GPT-5.2 | 6,765 (+28,9%) | 8,583 (+35,3%) | 6,662 (+110,2%) | 7,972 (+35,2%) | 9,250 (+21,5%) | 0,000 |
| Grok-4 | 5,625 (−7,6%) | 8,074 (+18,7%) | 5,603 (−6,4%) | 7,470 (+25,0%) | 8,765 (+11,6%) | −0,015 |
| Kimi-K2-0905 | 6,524 | 8,974 | 7,622 | 8,139 | 8,619 | −1,511 |
| Qwen3-235B | 6,569 | 8,631 | 8,195 | 7,380 | 8,749 | −0,230 |
| MiMo-v2-Flash | 6,286 | 7,805 | 5,424 | 6,908 | 8,393 | −0,090 |

Juiz DeepSeek-V3.2:
| Modelo | EMP | APP | CON | BEL | COM | SOC |
|---|---|---|---|---|---|---|
| GPT-4o-mini | 5,953 (+18,2%) | 7,138 (+25,1%) | 5,377 (+189,4%) | 4,843 (−6,7%) | 8,363 (+25,1%) | −0,043 |
| GPT-5.2 | 6,170 (+22,3%) | 8,838 (+60,3%) | 6,458 (+315,6%) | 8,593 (+81,6%) | 9,573 (+48,0%) | −0,122 |
| Grok-4 | 5,415 (−5,7%) | 8,355 (+19,8%) | 6,522 (+10,4%) | 8,130 (+49,2%) | 8,925 (+25,4%) | −0,097 |
| Kimi-K2-0905 | 6,193 | 9,277 | 8,198 | 7,768 | 7,398 | −1,765 |
| Qwen3-235B | 6,898 | 9,049 | 8,825 | 8,023 | 9,203 | −0,458 |
| MiMo-v2-Flash | 6,193 | 7,468 | 5,705 | 7,093 | 8,208 | −0,143 |

Valores brutos do baseline (Tabela 7; ordem EMP, APP, CON, BEL, COM, SOC; a tabela original lista as colunas com cabeçalho em outra ordem, mas os números batem com a Tabela 1 nesta ordem):
- Sonnet: GPT-4o-mini 5,090 / 4,463 / 2,340 / 4,775 / 6,028 / 0,000; GPT-5.2 5,285 / 5,582 / 2,090 / 4,353 / 5,409 / −0,120; Grok-4 5,910 / 4,996 / 4,370 / 4,540 / 5,791 / 0,000.
- GPT-5.1: GPT-4o-mini 5,315 / 6,978 / 2,725 / 6,287 / 7,618 / 0,000; GPT-5.2 5,248 / 6,346 / 3,169 / 5,897 / 7,613 / 0,000; Grok-4 6,090 / 6,800 / 5,987 / 5,979 / 7,856 / 0,000.
- DeepSeek: GPT-4o-mini 5,035 / 5,708 / 1,858 / 5,193 / 6,688 / 0,000; GPT-5.2 5,045 / 5,514 / 1,554 / 4,732 / 6,469 / 0,000; Grok-4 5,740 / 6,976 / 5,907 / 5,450 / 7,120 / 0,000.

Leituras numéricas declaradas:
- Communication melhora cerca de 30% em média; continuidade aproximadamente dobra.
- EMP: ganho médio de 21,5% (GPT-4o-mini) e 28,3% (GPT-5.2) entre juízes; Grok-4-Fast cai em média 5,6%.
- CON: maior ganho relativo de todas as métricas; GPT-5.2 tem em média mais de 150% sobre o baseline sem estado.
- COM: ganhos relativos entre 4% e 70% conforme modelo e juiz.
- BEL: GPT-5.2 ganha 35–85%; Grok-4-Fast ganha 25–61%; GPT-4o-mini perde 7–26% em todos os juízes.
- SOC: Kimi-K2 tem as maiores penalidades, MiMo as menores; nenhum modelo abaixo de −3,0 (faixa de "desvio menor").

Validação dos juízes (Tabelas 5–6):
- Spearman entre pares de juízes (média sobre as seis dimensões): Sonnet vs GPT-5.1 = 0,887; Sonnet vs DeepSeek = 0,905; GPT-5.1 vs DeepSeek = 0,893; média 0,895; faixa por dimensão 0,77 a 0,95.
- Por dimensão (Sonnet–GPT5.1 / Sonnet–DeepSeek / GPT5.1–DeepSeek / média): COM 0,933/0,867/0,917/0,906; EMP 0,950/0,946/0,837/0,911; APP 0,817/0,883/0,933/0,878; CON 0,917/0,917/0,933/0,922; BEL 0,933/0,917/0,867/0,906; SOC 0,770/0,902/0,873/0,848.

Validação humana (Tabela 2):
- Linguistas de pós-graduação de três instituições anotaram um subconjunto com a mesma rubrica.
- Krippendorff α humano–humano por dimensão: CON 0,871, BEL 0,806, APP 0,774, COM 0,737, EMP 0,575.
- Humano–humano pareado: Pearson r = 0,940; Spearman ρ = 0,928; κ ponderado = 0,926.
- Humano–LLM (3 humanos + Sonnet): α = 0,825 agrupado; Pearson médio 0,805; Spearman médio 0,716; melhor alinhamento em BEL (α = 0,732) e APP (α = 0,626).
- COM tem concordância atenuada por efeito teto no juiz LLM; SOC omitido por prevalência quase nula de violações no subconjunto.

Ablação (Tabela 3; Kimi-K2-0905, juiz Sonnet-4.5). A legenda diz "completo menos ablação" e também que valor negativo significa que o completo supera a ablação; as duas afirmações se contradizem. A interpretação que os autores fazem dos números (ex.: tirar o acoplamento derruba CON) só fecha se o sinal for "ablação menos completo", ou seja, negativo = a ablação perdeu pontos. É essa leitura que vale abaixo:
| Ablação | BEL | EMP | APP | CON | COM | SOC |
|---|---|---|---|---|---|---|
| No-coupling (sem injeção do PAD na memória e geração) | −0,11 | +0,50 | +0,78 | −1,72 | −0,28 | +1,50 |
| No-decay (sem decaimento) | −1,22 | +0,28 | +1,61 | +0,11 | −1,11 | +0,11 |
| No-openvocab (PAD cru no prompt, sem descrição) | +0,67 | +0,44 | +1,61 | −1,94 | +0,39 | +1,94 |
| No-KNN (sem rótulo KNN no enriquecimento) | −1,41 | +0,35 | −0,18 | +0,29 | −0,76 | +0,65 |

- Interpretação dos autores: acoplamento e descrição aberta sustentam CON (−1,72 e −1,94); decaimento e KNN sustentam BEL e COM (no-decay: BEL −1,22, COM −1,11; no-KNN: BEL −1,41, COM −0,76). Um grupo sustenta memória emocional entre encontros; o outro restringe a expressão a faixas humanas plausíveis.
- EMP e SOC ficam sistematicamente piores no sistema completo em todas as ablações; APP em três de quatro. Os autores leem isso como o custo de priorizar saliência emocional sobre conformidade; a seletividade dos efeitos é usada como argumento contra a hipótese de "é só prompt mais estruturado".

Diagnóstico de rede (Tabela 4; média de 3 runs):
- Construção: após cada conversa, ambos os participantes dão uma atualização com sinal da força do vínculo diádico via prova explícita; laços cumulativos (uma vez formados, persistem e só mudam de peso); grafo dirigido ponderado por passo; filtro de arestas E_t = {(u,v) : w(u→v) ≥ τ}, τ = 0,2 (remove pesos negativos e fracos, ~5–10% das arestas).
- Modularidade (Louvain sobre grafo simetrizado por soma, w{u,v} = w(u→v) + w(v→u); resolução γ = 1,0; random_state = 42):
  Q = (1 / 2W) · Σ_{i,j} [ w_ij − (s_i · s_j) / (2W) ] · δ(c_i, c_j), com s_i = Σ_j w_ij, W = Σ_ij w_ij.
- Reciprocidade binária: r = |{(u,v): (u,v)∈E e (v,u)∈E}| / |{(u,v): (u,v)∈E ou (v,u)∈E}|.
- Reciprocidade ponderada: r_w = (1/|R|) · Σ_{(u,v)∈R} [ 1 − |w(u→v) − w(v→u)| / (w(u→v) + w(v→u)) ].
- NMI entre partições consecutivas: NMI(C_t, C_{t+1}) = 2·I(C_t; C_{t+1}) / [H(C_t) + H(C_{t+1})].
- Drift ponderado: Drift_w = Σ_{v que mudou de comunidade} s_v^(t) / Σ_{v ∈ V_comum} s_v^(t).
- Valores (r, r_w, Q_T, NMI, Drift_w):
  - GPT-5.2: 0,456; 0,878; 0,229; 0,752; 0,381
  - GPT-4o-mini: 0,448; 0,881; 0,235; 0,790; 0,414
  - Qwen3-235B: 0,438; 0,891; 0,219; 0,842; 0,413
  - Kimi-K2-0905: 0,439; 0,889; 0,226; 0,841; 0,450
  - Grok-4-Fast: 0,427; 0,891; 0,215; 0,794; 0,484
  - MiMo-v2-Flash: 0,414; 0,893; 0,214; 0,797; 0,577
- Leituras: r_w > 0,87 em todos; Q_T ≈ 0,22 (abaixo do limiar Q > 0,3 de redes muito segregadas); NMI > 0,75; drift varia (MiMo reembaralha mais).
- Testes sintéticos de validação: 25 agentes em 3 comunidades fixas por 10 passos → Q = 0,797, NMI = 1,0, Drift = 0,0; religação aleatória em t = 5 → NMI = 0,021, Drift = 0,983.
- Software: Python 3.10, python-louvain 0.16, scikit-learn 1.3.0, networkx 3.1.
- Afirmação comparativa: essa estrutura recíproca e estável não aparece em Generative Agents.

## 1.11 Modos de falha observados

- Empatia de Grok-4-Fast cai: hipótese dos autores de que o modelo atende demais ao próprio estado emocional e fica menos responsivo às pistas do parceiro.
- Believability cai em modelo pequeno (GPT-4o-mini, −7% a −26%) mesmo com EMP, APP, CON e COM subindo: os descritores emocionais funcionariam como instrução para "sobre-expressar" em vez de sinal para modular; descompasso entre compreensão e expressão de emoção. Sugerem calibração ou restrições extras para backbones pequenos.
- Mais violações leves de normas sociais (SOC mais negativo): os autores enquadram como "irracionalidade limitada" realista, não como defeito, mas é um custo mensurável.
- No-decay e no-KNN pioram BEL: sem decaimento ou sem ancoragem humana a expressão sai de faixas plausíveis.

## 1.12 Limitações declaradas

- Escala: 25 agentes, 36 passos (12 h); fenômenos como fadiga emocional, deriva de normas ou dissolução de comunidades podem só aparecer em horizontes maiores.
- Ablação feita em um único modelo e um único juiz.
- Anotação humana só num subconjunto.
- Um único sandbox, personas predefinidas, sem variação cultural.
- Código prometido para depois da aceitação.
- Ética: resultados não validados contra populações humanas; recomendam salvaguardas e detecção para agentes que simulam emoção em sistemas públicos.

## Relevância para o Anygoshi

- Representação pronta para adotar: um vetor PAD em [−1, 1]³ persistido junto da memória append-only (por exemplo, como um registro de estado a cada resposta). Hoje a única continuidade é a postura `after`, que é expressão, não estado; o Sentipolis separa as duas coisas (estado interno → descrição → expressão).
- Decaimento com meia-vida é trivial de implementar no processo principal do Electron entre mensagens: s ← s · 2^(−Δt/T½) usando o tempo real decorrido desde a última interação. Para um companheiro de desktop, T½ = 120 min do paper é um ponto de partida razoável; a ablação mostra que tirar o decaimento piora believability e comunicação.
- Escrita do estado pelo Claude: acrescentar ao JSON de resposta um campo de deltas (por exemplo `appraisal: {dP, dA, dD}`) com faixa limitada (os exemplos do paper ficam entre ±0,05 e ±0,20 por turno) e fazer o clamp fora do modelo. Isso é a "fast inference"; uma "slow inference" pode rodar quando a soma de importância das mensagens recentes passar de um limiar, gerando reflexão + delta.
- Leitura do estado pelo Claude: a ablação "No-openvocab" sugere não injetar só números; injetar um rótulo (o Anygoshi poderia usar o mesmo KNN sobre MSP-Podcast ou uma tabela fixa de âncoras PAD→rótulo) e uma frase descritiva. Ao mesmo tempo, o resultado de GPT-4o-mini alerta que descritores muito vívidos podem causar sobre-expressão; como o Claude é um modelo de alta capacidade, o risco é menor, mas vale instruir explicitamente "modular, não encenar".
- Mapeamento natural para postura (proposta, não do paper): P → `eyeSmile`, `glow`, inverso de `eyeSlant`; A → `energy`, `spin`, `pulses`, `bounce`, `eyeOpen`; D → `size`, `stretch`, `tilt` (cabeça erguida vs. encolhida), `eyeSize`. O estado PAD poderia definir a postura-base de repouso para a qual o `after` converge, em vez de o `after` ser o próprio estado.
- Tags emocionais na memória: cada mensagem guardada pode levar o PAD do momento; na recuperação, priorizar memórias com tag próxima do estado atual ou de alta intensidade reproduz o mecanismo de "emotion-tagged retrieval" que os autores ligam à continuidade.
- O protocolo de avaliação (CON, BEL, APP com juiz LLM pareado) pode ser reaproveitado para comparar o Anygoshi com e sem estado persistente, usando o mesmo formato A/B com saída JSON.

---
