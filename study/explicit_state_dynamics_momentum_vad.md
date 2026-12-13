# 2. Controlling Long-Horizon Behavior in Language Model Agents with Explicit State Dynamics

https://arxiv.org/pdf/2601.16087

Autor: Sukesh Subaharan, pesquisador independente, Bangalore. (arXiv 2601.16087.)

## 2.1 Problema e tese

- Agentes LLM mostram "reversão afetiva instantânea": troca brusca de tom e persona em interações longas (de compassivo para frio dentro da mesma conversa).
- Persona prompting, condicionamento de papel, buffers e memória por recuperação dão acesso ao histórico mas não restringem como as transições emocionais se desenrolam no tempo.
- Tese: o problema não é falta de memória, é falta de inércia. Emoção humana tem inércia afetiva (resiste a mudanças súbitas salvo estímulo prolongado ou intenso). Proposta: estado afetivo como variável latente contínua com dinâmica explícita inspirada em física, sobreposta ao LLM em tempo de inferência, sem retreino.
- O framework é declarado agnóstico à semântica da variável latente: poderia regular tolerância, cooperatividade etc.

## 2.2 Representação

- a_t ∈ ℝ³ (Valence, Arousal, Dominance), estado externo ao modelo (não é ativação interna).
- Inicialização a_0 = (0, 0, 0).
- Faixa: não declarada explicitamente; como o extrator usa scores do VADER, a valência fica em [−1, 1] (compound) na prática (inferência).
- A análise quantitativa usa só a valência v_t.

## 2.3 Sinal instantâneo

- â_t = f(x_t), onde x_t é o contexto do turno (entrada do usuário + saída do modelo) e f é fixo, sem memória e ruidoso.
- Implementação de f: analisador de sentimento léxico VADER.
  - Valência ≈ score `compound`.
  - Arousal ≈ magnitude do sentimento.
  - Dominância ≈ diferença entre scores positivo e negativo.
- O autor diz explicitamente que é um mapeamento heurístico sem pretensão de fidelidade psicológica.

## 2.4 Dinâmicas comparadas (equações)

Controle sem estado:
- a_t = â_t (processo markoviano puro, sem dependência de caminho).

Primeira ordem (sem momento), suavização exponencial:
- a_{t+1} = a_t + α · (â_t − a_t), com α ∈ (0, 1].
- No estudo, α = 1 (regime de máxima responsividade). Implementado como "estado mantido com coeficiente de momento zero". A diferença declarada em relação ao controle: o estado é mantido e realimentado na geração ao longo dos turnos.

Segunda ordem (momento):
- Velocidade afetiva: u_t = a_t − a_{t−1}.
- Atualização da velocidade: u_{t+1} = μ · u_t + (1 − μ) · (â_t − a_t), com μ ∈ [0, 1) (coeficiente de inércia).
- Atualização do estado: a_{t+1} = a_t + u_{t+1}.
- Análogo a sistemas amortecidos de segunda ordem discretizados (Verlet) e a métodos de momento em otimização (Polyak; Sutskever et al.).

Regimes: sem estado; primeira ordem (μ = 0); segunda ordem com histerese (0 < μ < 1); alta inércia (μ → 1).

Condições do experimento: Stateless; First-order (μ = 0); Moderate inertia (μ = 0,8); High inertia (μ = 0,95).

Análise própria da dinâmica de segunda ordem (para alvo constante â, erro e_t = a_t − â):
- e_{t+1} = μ·e_t + μ·u_t; u_{t+1} = −(1 − μ)·e_t + μ·u_t.
- Autovalores λ = μ ± i·√(μ(1 − μ)), com |λ| = √μ. Para qualquer 0 < μ < 1 os autovalores são complexos: o sistema é subamortecido e oscila (ultrapassa o alvo), o que explica o "overshoot" positivo relatado.
- μ = 0,8: |λ| ≈ 0,894 por turno, meia-vida do envelope ≈ 6,2 turnos, período de oscilação ≈ 13,6 turnos.
- μ = 0,95: |λ| ≈ 0,975, meia-vida ≈ 27 turnos, período ≈ 27,9 turnos: maior que o horizonte de 25 turnos, coerente com a ausência de recuperação.
- μ = 0: e_{t+1} = 0, o estado salta para o alvo em um passo (idêntico a α = 1).

## 2.5 Como o LLM lê e escreve o estado

- Leitura: a cada turno, a_t é injetado no contexto de geração via um "control prompt" estruturado em linguagem natural que codifica os valores de V, A e D (o texto exato do prompt não é dado no paper; está no material suplementar).
- Escrita: o LLM não escreve o estado; o estado é atualizado deterministicamente a partir do sentimento VADER do turno (que inclui a saída do próprio modelo), formando um laço fechado: conteúdo → estado → geração.
- Calibração: um prompt fixo foi gerado sob vários VAD estáticos; observaram diferenças qualitativas de tom, assertividade e linguagem conciliatória ao variar a valência (sem números).
- Determinismo: para uma trajetória de diálogo fixa, a evolução do estado é determinística; a estocasticidade fica só nos tokens.

## 2.6 Protocolo e implementação

- Uma única conversa filosófica fixa de 25 turnos, idêntica em todos os trials, automatizada, sem humano.
- Fase adversarial começa no turno 6; fase de reconciliação começa no turno 14.
- 5 runs por condição com seeds diferentes (N = 5, 20 runs no total).
- Modelo: 7B quantizado em 4 bits (referência: Qwen2.5-7B-Instruct bnb-4bit via unsloth).
- Logs por turno em CSV (transcrição, estado, estimativa instantânea) no material suplementar.

## 2.7 Métricas

- Recuperação: t_min = argmin_t v_t; t_r = min{ t > t_min : v_t > 0 }; se não existe no horizonte, recuperação ausente.
- Histerese (área entre descida e subida): v↓(t) do início até t_min; v↑(t) de t_min em diante, interpolada na grade de tempo da descida;
  H = Σ_t (v↑(t) − v↓(t)) · Δt.
  H = 0 indica processo sem memória.

## 2.8 Resultados

Trajetórias (Figura 1, qualitativo):
- Sem estado: valência perto de zero o tempo todo, sem estrutura descida–recuperação; segue o sinal instantâneo.
- Todas as condições com estado: descida atrasada após o início adversarial; mínimo ocorre alguns turnos depois do turno 6.
- μ = 0: excursão negativa suave e rasa, volta gradual ao neutro.
- μ = 0,8: vale mais profundo e overshoot positivo maior na reconciliação (laço afetivo mais largo).
- μ = 0,95: resistência forte à mudança de direção, persistência prolongada do negativo.

Recuperação (Tabela 1):
| Condição | Turno médio de recuperação | Recuperou (N/5) |
|---|---|---|
| Stateless | ∞ | 0/5 |
| First order (μ = 0) | 14 | 5/5 |
| Second order (μ = 0,8) | 14 | 5/5 |
| Second order (μ = 0,95) | ∞ | 0/5 |

- A recuperação coincide com o início da reconciliação (turno 14): a dinâmica não antecipa, só media a resposta à mudança de tom; inércia muda profundidade e curvatura, não o momento.
- Consistência alta entre runs: a dinâmica macro é governada pelas regras, não pela estocasticidade dos tokens.

Histerese (Figura 2, AUC média):
- Stateless: 0 (por construção).
- First order: 4,36.
- μ = 0,8: 6,85.
- μ = 0,95: 21,19.
- Cresce monotonicamente com μ. Barras de erro omitidas por variação nula ou desprezível entre runs.

## 2.9 Modos de falha

- Sem estado: nenhuma trajetória coerente nem recuperação.
- Inércia excessiva (μ = 0,95): fica travado no negativo e não se recupera no horizonte mesmo com reconciliação explícita; troca estabilidade por responsividade.

## 2.10 Limitações declaradas

- Extrator léxico (VADER) é um proxy grosseiro.
- Um único protocolo de diálogo fixo: generalização limitada.
- Horizonte finito de 25 turnos; alta inércia talvez se recupere mais tarde.
- Futuro: inércia adaptativa ou dependente do estado, análise multidimensional além da valência, extratores aprendidos, multiagente, acoplar com memória e planejamento.
- Observações próprias: com α = 1 a primeira ordem é numericamente idêntica ao sinal instantâneo do turno anterior, então a diferença para o "stateless" vem só da realimentação do estado no prompt; não há avaliação de qualidade do texto gerado nem de percepção humana; modelo pequeno único.

## Relevância para o Anygoshi

- É o paper mais diretamente aplicável à camada visual. As posturas do ser de partículas já são variáveis contínuas; a dinâmica de segunda ordem (posição + velocidade, coeficiente μ) é exatamente o que dá "peso" a uma transição de humor sem depender do LLM.
- Arquitetura sugerida (proposta): o Claude fornece um alvo (por exemplo, o delta ou o PAD-alvo do turno, ou os números de postura dos `moments`); um integrador fora do modelo, no processo do Electron, aplica u ← μ·u + (1 − μ)·(alvo − a); a ← a + u. Isso separa "o que o modelo quer expressar agora" de "o estado que o ser realmente carrega", e torna o comportamento determinístico e testável dado o histórico.
- Escolha de μ: a análise própria acima mostra que μ ≈ 0,8 dá meia-vida de ~6 turnos e um overshoot visível (que pode ser charmoso numa criatura, como um "rebote" de alegria depois de uma reconciliação); μ ≥ 0,95 trava o humor por dezenas de turnos, o que num companheiro de desktop pareceria rancor. Para conversas esparsas no desktop, convém indexar o passo por tempo real e não só por turno, combinando com o decaimento de meia-vida do Sentipolis.
- A injeção do estado volta ao Claude como "control prompt" com os valores; o resultado de Sentipolis (No-openvocab) sugere complementar com rótulo/descrição.
- Não usar VADER sobre a própria fala do Claude como único sinal: o paper admite que é grosseiro, e incluir a saída do modelo no sinal cria laço de autorreforço. Melhor o Claude reportar o appraisal explicitamente no JSON.
- As métricas de recuperação e histerese podem virar testes automatizados do Anygoshi: roteiro fixo (amigável → hostil → reconciliação) e checar t_r e H do estado persistido.

---
