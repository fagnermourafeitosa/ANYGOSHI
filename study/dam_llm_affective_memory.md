# 5. Dynamic Affective Memory Management for Personalized LLM Agents (DAM-LLM)

https://arxiv.org/html/2510.27418v1

Autores: Junfeng Lu, Yueyan Li (Beijing University of Posts and Telecommunications). arXiv 2510.27418v1, 31 out 2025, cs.CL.

## 5.1 Problema e tese

- Agentes personalizados dependem de bancos externos de memória (RAG) com três problemas: redundância, memória desatualizada e má integração com o contexto, por falta de atualização da memória durante a interação.
- Dois defeitos nomeados: "Memory Stagnation" (fatos isolados; se o usuário passa de gostar para não gostar, o sistema guarda registros contraditórios ou confia cegamente no último) e "Memory Bloat" (guardar tudo faz o índice crescer sem limite, aumenta latência e ruído, problema de agulha no palheiro).
- Causa raiz segundo os autores: tratar afeto como fatos discretos e imutáveis em vez de sinal contínuo e probabilístico construído de várias observações ponderadas.
- Aqui o "estado emocional" não é o do agente, e sim a crença do agente sobre o sentimento do usuário em relação a objetos e aspectos.

## 5.2 Formulação

- Em n turnos, no turno t o sistema recebe x_t e mantém M_t = {m_1, …, m_k}; cada m_i tem descrição-resumo D_i.
- Objetivo: max Σ_{t=1..n} [ Rel(r_t, D_t) − λ·|M_t| ], com Rel = relevância entre resposta e descrição de preferências; |M_t| = número de unidades; λ = troca entre qualidade e eficiência (valor de λ não informado).

## 5.3 Representação: Memory Unit

Campos (Tabela 1):
- `object_id`: identificador único.
- `object_type`: categoria (ex.: Movie, Product).
- `aspect`: aspecto avaliado (ex.: price, acting).
- `sentiment_profile`: confianças para positivo, negativo, neutro (0–1 cada, na extração).
- `H`: entropia da confiança atual.
- `summary`: resumo da evidência histórica.
- `reason`: justificativa do estado de confiança atual.
- Além disso, um peso acumulado W.
- O perfil é descrito como conjunto de pesos de evidência que representa grau de confiança, não como distribuição de probabilidade padrão.

## 5.4 Equações

- Extração: E-Agent(x) → E, Q, C, S, onde E = descrição da atitude afetiva; Q = consulta semântica; C = vetor de confiança (pos/neg/neu) da evidência; S = força da evidência.
- Primeira vez: guarda E como D, S como peso W, C como perfil P.
- Atualização "Bayesian-inspired" (média ponderada), como escrita no paper:
  C_new = (C × W + S × P) / (W + S)
  W_new = W + S
  O perfil atual é o prior, a nova entrada é a evidência, o resultado é o posterior. Observação própria: a nomenclatura da fórmula está trocada em relação ao texto (C é a confiança da evidência e P o perfil guardado); a leitura coerente é P_new = (P_old · W + C_evidência · S) / (W + S).
- Faixa de S: [0, 3] (Tabela 3). A força S é atribuída pelo Master Agent segundo a intensidade emocional.
- Entropia de crença: H(m) = −Σ_{k ∈ {pos, neg, neu}} p_k · log₂ p_k, com p_k = confiança normalizada. Máximo possível com 3 classes: log₂ 3 ≈ 1,585.
- Limiares: H < 0,8 = baixa entropia (memória "madura, saudável"); H > 1,4 = alta entropia (confusa, alvo de otimização). Evidência com H > 1,4 é descartada na entrada.
- Objetivo do Master Agent: minimizar Σ_{m ∈ M} H(m).

## 5.5 Operações de gestão

- Store: unidade nova.
- Update: média ponderada acima + reescrita do resumo D a partir do perfil atualizado.
- Integrate: funde unidades do mesmo objeto e aspectos diferentes que estão fragmentadas, para baixar a entropia.
- Delete: remove unidades com H persistentemente alta e W muito baixo (ruído ou informação velha): esquecimento ativo.
- Compressão ocorre durante a recuperação (síncrona com o diálogo).

## 5.6 Recuperação em dois estágios

- Estágio 1: parser LLM extrai `object_type`, `aspect` e consulta Q; filtro por casamento exato de metadados.
- Estágio 2: similaridade de cosseno entre o vetor de Q e os resumos vetorizados dos candidatos; reordenação; top-K = 5.

## 5.7 Como o LLM lê e escreve (prompts do apêndice, parafraseados)

- Routing Agent parte 1: papel de "robô companheiro que dá valor emocional e feedback positivo"; responde direto com o contexto se nenhuma memória casa; não supor necessidades sem intenção clara; não mostrar raciocínio.
- Routing Agent parte 2: classificador: se a entrada tem expressão afetiva explícita ("gosto", "odeio") retorna "Yes"; senão extrai objeto e tipo ("apple, fruit"); senão "No". Afeto tem prioridade sobre objeto.
- Extraction Agent: extrai object_id, object_type (Person, Brand…), aspect (Quality, Price…), sentiment_profile com confianças 0–1 (positive_confidence, negative_confidence, neutral_confidence), summary, reason; saída JSON; sem campo H.
- Master Agent: missão de reduzir a entropia total; prioridades: potencial de redução de entropia e estabilidade de longo prazo; classifica memórias recuperadas em "same_or_high_related" (mesmo objeto, ex.: carne de cordeiro e sopa de cordeiro; integra descrições mantendo valores originais), "related" (objetos diferentes mas conectados, ex.: cordeiro e boi) e "irrelevant"; cria memórias quando não há object_id consistente; atribui S pela intensidade; recalcula pesos; saída JSON com dir_info, conteúdo, p_pos, p_neg, p_neu, key, weight, S.
- Generate Response: mesmo papel de companheiro; recebe pergunta, contexto e "possível informação do usuário" (memórias recuperadas).

## 5.8 Avaliação

Implementação: Qwen-Max como LLM base; Text-Embedding-V1 para embeddings.

Dataset DABench (gerado com GPT-4 por prompts):
- 2.500 sequências de observação (mudanças de estado afetivo do usuário e respostas), para testar extração e retenção.
- 100 sessões, 1.000 turnos de interação simulada, para aprendizado e convergência.
- 500 pares consulta–memória (consulta + 5 a 15 entradas cronológicas com tempo e conteúdo; exemplo: trajetória de um usuário com corrida ao longo de anos, de odiar a amar, lesão no joelho, retorno), para avaliação de sistema.
- Validação: amostragem manual (plausibilidade, consistência, fluência) e scripts de formato.

Cenários de teste das unidades: (1) acumulação consistente (ex.: café de manhã, foco no trabalho, aroma confortante); (2) conflito afetivo (ex.: amar dias de chuva e depois odiar; melhor câmera e depois bateria horrível); (3) variação de intensidade.

Resultados:
- Rastreamento de 30 observações sequenciais de "coffee"/"taste": as 10 primeiras conflitantes, depois convergindo. Confiança inicial forma-se em cerca de 10 interações segundo a introdução, ou "em 15 observações" segundo a seção 4.3.3 (inconsistência interna do paper); depois converge estável; confiança neutra cai conforme a certeza sobe.
- Segregação por aspecto: duas descrições sobre a embalagem do café ficaram separadas das de sabor.
- Caso de compressão: "boa textura", "amargor distinto" e "satisfatório" consolidadas numa unidade com confiança positiva composta 0,86 e peso cumulativo 22,4.
- Intensidade: expressões intensas geram score dominante alto na categoria; fracas geram scores mais equilibrados (Figura 5, sem números no texto).
- Crescimento de memória: 5 rodadas de 500 observações aleatórias geradas por LLM a partir de memória vazia; sem atualização bayesiana o número de unidades cresce quase linearmente; com ela, compressão de 63,7% a 70,6%, estabilizando em 130–140 unidades.
- Avaliação de sistema: GPT-4 como juiz, respostas de dois sistemas lado a lado em ordem aleatória, 1.000 comparações pareadas, escala 1–5 em seis dimensões; calibração por prompt com exemplos e regras, validação cruzada com subconjuntos repetidos, 95% de concordância em amostras repetidas.

| Sistema | AC | LC | RMR | ER | Pers. | LF |
|---|---|---|---|---|---|---|
| DAM-LLM | 5,0 | 4,7 | 4,7 | 4,5 | 4,6 | 5,0 |
| LLM (baseline com memória de longo prazo) | 4,9 | 4,2 | 4,1 | 3,8 | 3,5 | 4,9 |

(AC = acurácia; LC = coerência lógica; RMR = razoabilidade da referência à memória; ER = ressonância emocional; Pers. = personalização; LF = fluência.)
- DAM-LLM usa cerca de 40% das unidades de memória do baseline.
- Melhor em memórias grandes e redundantes, evolução afetiva complexa e consultas que exigem compreensão ampla; o baseline vai melhor quando há poucas memórias relevantes e elas cabem no limite de recuperação.

## 5.9 Modos de falha e limitações

- Declaradas: sem fine-tuning; atualização de memória síncrona durante a recuperação (poderia ser processo de fundo assíncrono).
- Observações próprias: dataset, juiz e cenários todos sintéticos e gerados por LLM; baseline pouco especificado; sem humanos; sem desvio-padrão; valor de λ do objetivo não informado; a média ponderada não tem esquecimento temporal (uma mudança real de opinião depois de muito peso acumulado demora a refletir, pois W só cresce); o "conflito" é resolvido por média e particionamento, não por recência.

## Relevância para o Anygoshi

- Útil para a memória do usuário, não para o humor do ser: em vez de só acumular mensagens append-only, manter unidades (objeto, aspecto) com perfil pos/neg/neu e peso, atualizadas por média ponderada pela força S, permite ao ser "saber" que o usuário odeia segundas-feiras ou adora café sem reler todo o histórico.
- A entropia como sinal de incerteza é aproveitável: se a crença sobre algo está confusa (H alta), o ser pode perguntar; se está firme (H baixa), pode afirmar com confiança. Isso também pode modular a expressão (olhar inclinado, `tilt`, `eyeSlant` de dúvida quando H é alta).
- A memória append-only continua sendo a fonte da verdade; as unidades DAM podem ser um índice derivado e recalculável, o que evita o risco de perder histórico com o "Delete".
- Cuidado: a média ponderada sem decaimento temporal faz opiniões antigas pesarem para sempre; para um companheiro de longa duração, multiplicar W por um fator de decaimento por tempo (como o recency de Generative Agents ou a meia-vida do Sentipolis) seria necessário.
- O prompt deles enquadra o agente como "companheiro que dá valor emocional e feedback positivo", o que o survey (seção 6) aponta como risco de bajulação; não copiar esse enquadramento.

---
