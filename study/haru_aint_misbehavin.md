# 2. Ain't Misbehavin' - Using LLMs to Generate Expressive Robot Behavior in Conversations with the Tabletop Robot Haru

https://arxiv.org/html/2402.11571v1

## 2.1 Metadados

- Autores: Zining Wang (University of British Columbia), Paul Reisert (Beyond Reason, Yokohama), Eric Nichols e Randy Gomez (Honda Research Institute Japan).
- HRI '24 Companion (formato curto/late-breaking), Boulder, CO, março de 2024. DOI 10.1145/3610978.3640562. arXiv v1 de 18 de fevereiro de 2024. Licença CC BY 4.0.

## 2.2 Motivação [Abstract, Sec. 1]

- Robôs sociais querem criar vínculo de longo prazo por conversa, mas conversas roteirizadas não sustentam engajamento.
- Diferente de agentes virtuais, robôs têm corpo e personalidade; expressividade é o que torna as emoções críveis e a interação social eficaz.
- Proposta: sistema totalmente automático em que o LLM gera a resposta e, a partir da própria saída, o sistema deriva comportamento expressivo coerente com a personalidade do robô, em duas modalidades: voz TTS com vários estilos de entrega e biblioteca de ações físicas.

## 2.3 Plataforma: o robô Haru [Sec. 1.2]

- Robô de mesa projetado para comunicação multimodal com ênfase em emoção.
- Cinco graus de liberdade: rotação da base, inclinação do pescoço, "eye stroke" (curso/deslocamento dos olhos), rotação dos olhos e inclinação dos olhos.
- Olhos são telas TFT LCD de 3 polegadas; o corpo tem uma matriz de LEDs endereçáveis que funciona como boca.
- Comunica-se por voz TTS e por rotinas animadas.

**Voz emotiva** [Sec. 1.2.1]
- Baseada em trabalhos anteriores de Nichols et al. (2021, 2022) que criaram uma voz TTS expressiva para o Haru por refinamento iterativo, motivados pela pobreza emotiva das vozes de robôs sociais existentes.
- Literatura citada: o tom de voz afeta atitudes e engajamento; expressividade vocal correlaciona com presença social percebida.
- Repertório de "vocal genres" expandido para: cheeky, default, empathetic, high-energy, question, sad, serious, whiny, whisper-yell.
- Um genre pode expressar várias emoções: high-energy serve para alegria e surpresa; serious para raiva e medo.

**Ações físicas** [Sec. 1.2.2]
- Biblioteca "Haru routines" com mais de 140 rotinas criadas por animadores profissionais e executadas no hardware.
- São multimodais: movimento do corpo e dos olhos, animação dos olhos e da boca e sons acompanhantes.
- Cobrem expressões e cenários comuns: felicidade, tristeza, curiosidade, riso, parabéns.

## 2.4 Pipeline completo, passo a passo [Sec. 2, Figuras 1 e 3]

1. **Interaction Manager** orquestra I/O entre módulos.
2. **ASR**: fala do usuário transcrita pela Google Speech-to-Text API. Fim de fala detectado por janela fixa de 3 segundos de silêncio.
3. **LLM Server**: o texto vai para um servidor rodando oobabooga text-generation-webui. Dentro dele:
   - **Language generation**: a fala do usuário + o character card do Haru alimentam o Llama-2-Chat 70B, rodando localmente via ExLlama v2. O modelo gera uma resposta emocional e contextualmente relevante, **contendo emojis**.
   - **Behavior generation**: a resposta vai para o submódulo Emo-text.
4. **Emo-text** [Sec. 2.2]: tokeniza a fala em sentenças e emojis. Para cada sentença anexa uma tag de vocal genre; cada emoji é substituído por uma rotina física.
5. **Merge**: a sequência de sentenças com tags de voz e as rotinas intercaladas volta pelo Interaction Manager para o robô (Behavior TTS).

Exemplo da Figura 1: a pessoa diz que ama robôs; o Haru sorri com olhos de coração e responde algo carinhoso agradecendo por animá-lo. Exemplo da Figura 3: a pessoa diz que ganhou um prêmio Nobel; o Haru faz cara de surpresa e diz que é uma notícia enorme e que está orgulhoso.

## 2.5 Estrutura do prompt: o character card [Sec. 2.1]

- O prompt é um "character card" (formato típico de frontends de roleplay como o text-generation-webui). Dois componentes:
  - **Persona**: personalidade enérgica e jovem do Haru, aparência física, preferências: gosta de eletricidade, quer aprender sobre humanos, tem medo de água e de ímãs. Construída a partir da "personality bible" do Haru (Nichols et al., 2021).
  - **Example conversations**: conversas de alta qualidade entre Haru e humanos colocadas no system prompt. Servem principalmente para ensinar o LLM a **gerar emojis adequados** nas falas do Haru, o que permite derivar ações diretamente da saída. Limite de 5 turnos por conversa (escolhido em avaliação preliminar) para caber no contexto e manter emojis contextualmente adequados e expressivos. O card final tem 5 conversas concisas e emocionalmente diversas cobrindo todas as emoções-alvo do Haru.
- Ou seja, o few-shot é feito por conversas-exemplo completas, não por pares instrução/saída. O modelo aprende o "formato" (texto curto + emojis) por imitação.
- O texto dos prompts em si não é reproduzido no artigo. Há também a indicação implícita de que o card pede respostas curtas (na discussão, os autores dizem que o modelo mantém respostas curtas "como especificado no character card") [Sec. 3.2].

## 2.6 Como as ações são representadas

- Não há geração de código. A representação de ação é **o emoji dentro do texto**. O emoji funciona como um token de ação inline, com posição na fala.
- Mapeamento emoji para rotina é N para N: vários emojis podem mapear para várias rotinas; em runtime uma das rotinas mapeadas é escolhida aleatoriamente [Sec. 2.2.3].
- Os mapeamentos foram criados analisando logs de conversa Haru-humano e identificando emojis que transmitem as mesmas emoções que as rotinas existentes.
- A voz é escolhida não pelo LLM, mas por um classificador de emoção sobre cada sentença (ver abaixo).

**Tabela 1 (mapeamentos de exemplo)** [Sec. 1 / Tabela 1]. Rotinas Haru de exemplo: anger, sigh, worried, happy, crying, surprise (associadas a emojis de exemplo, que não sobreviveram na extração de texto). Mapeamento emoção para vocal genre, com uma fala de exemplo (parafraseada):

| Emoção | Vocal genre | Tipo de fala de exemplo |
| --- | --- | --- |
| Anger | serious | protesto de injustiça |
| Disgust | whiny | exclamação de nojo |
| Fear | serious | pergunta angustiada sobre ser deixado para trás |
| Joy | high-energy | lembrança de momentos divertidos juntos |
| Sadness | sad | lamento de que não será a mesma coisa sem a pessoa |
| Surprise | whisper-yell | exclamação de espanto |

Emoji para rotina é N-N; emoção para genre é N-1.

## 2.7 Seleção de voz: Textual Emotion Recognition (EmoCast) [Sec. 2.2.1, 2.2.2]

- Premissa: o tom de voz do Haru é resposta direta à emoção do texto que o LLM gerou. Logo, precisa de um bom classificador de emoção textual.
- Trabalho anterior (Nichols et al., 2022) usava um modelo genérico e tinha desempenho ruim. Novo modelo EmoCast:
  1. Base mais forte: RoBERTa-large com LoRA; learning_rate=0.001, batch_size=128, epochs=20.
  2. Dataset de cerca de 200.000 linhas, reunindo e limpando datasets públicos de emoção textual de vários domínios: eventos emocionais autorrelatados, diálogos, redes sociais, manchetes, blogs.
  3. Avaliado em 512 respostas in-domain geradas pelo LLM durante conversas reais robô-humano.
- Alvo: 6 emoções (anger, disgust, fear, joy, sadness, surprise) + neutral.
- **Tabela 2**:

| Sistema | Arquitetura | Accuracy | Macro F1 | Weighted F1 |
| --- | --- | --- | --- | --- |
| Emotion English | DistilRoBERTa-base | 0.52 | 0.48 | 0.56 |
| EmoCast | RoBERTa-large + LoRA | 0.88 | 0.80 | 0.88 |

- Regras de seleção: limiar de confiança de emoção 0,6, escolhido por grid search; abaixo de 0,6 usa a voz default. O genre question é escolhido por heurísticas de detecção de pergunta. Mapeamento emoção para genre é N para 1.

## 2.8 Timing com fala

- O timing é posicional: o texto é dividido em sentenças e emojis; o emoji ocupa um lugar na sequência e a rotina substitui o emoji ali, então a ação é executada entre (ou junto de) sentenças, na ordem em que o LLM colocou o emoji [Sec. 2.2].
- A granularidade é de sentença, não de palavra. Cada sentença recebe sua própria tag de voz, o que permite mudar de tom dentro de uma mesma resposta.
- O artigo não detalha se a rotina bloqueia a fala ou roda em paralelo.

## 2.9 Variedade e repetição

- Variedade nas ações vem da escolha aleatória entre as rotinas mapeadas para o emoji.
- Não há controle de repetição do lado do LLM. A repetição de falas apareceu como erro grave (LLM repete a linha anterior), e os autores sugerem resolver com pós-processamento [Sec. 3.2].
- Excesso de ações foi reclamação de usuários: como cada emoji vira rotina, quando o LLM coloca muitos emojis o robô se mexe demais [Sec. 3.1.1].
- Parâmetros de amostragem (temperatura etc.) do Llama não são informados.

## 2.10 Modelos e parâmetros [Sec. 1.1]

- Llama-2-70B-chat, quantização GPTQ de 4 bits, escolhida após testar vários tamanhos e níveis de quantização para equilibrar qualidade, recursos e velocidade.
- Hardware: desktop com duas RTX 3090, 48 GB de VRAM total.
- Inferência: ExLlama v2 dentro do oobabooga text-generation-webui.
- ASR: Google Speech-to-Text. TER: EmoCast (RoBERTa-large + LoRA).
- Temperatura e demais hiperparâmetros de geração: não informados.

## 2.11 Avaliação [Sec. 3]

**Desenho do piloto**
- 12 participantes recrutados numa organização ligada a um dos autores. 9 homens, 3 mulheres. Idade: 18-30 (n=9), 30-40 (n=3). 9 nacionalidades: Ásia 7, Oriente Médio 2, Europa 2, América do Norte 1 (os números somam 12; o texto lista assim). Muitos não nativos em inglês.
- Cada participante fez 3 sessões de conversa, cada uma com 11 trocas, incluindo cumprimento e despedida. Tema livre, sem direcionamento do robô.
- Após cada conversa: survey curta de texto livre sobre personalidade, expressividade e quanto foi agradável. Duração de 30 a 40 minutos por participante.

**Análise de feedback (Tabela 4)** [Sec. 3.1.1]

| Feedback positivo | Contagem | Feedback negativo | Contagem |
| --- | --- | --- | --- |
| Empatia e engajamento | 23 | Problemas do LLM | 10 |
| Ajuda e responsividade | 17 | Problemas de ASR | 4 |
| Interação natural | 12 | Interação curta | 4 |
| Entretenimento e diversão | 11 | Tema de conversa chato | 4 |
| Voz e tom | 10 | Ações excessivas | 4 |
| Aparência e expressões | 9 | Robô sem condução e sem autorrevelação | 3 |
| Flexibilidade e adaptabilidade | 4 | | |
| Segurança e ética | 1 | | |
| **Total** | **87** | **Total** | **29** |

- Mais da metade dos participantes teve problemas com o LLM: lentidão, respostas repetitivas ou confusas, respostas longas demais.
- Ações excessivas atribuídas à quantidade de emojis.
- ASR falhava com sotaques variados.
- 1/3 queria conversas mais longas (o corte em 11 turnos pareceu abrupto). Cerca de 1/4 queria que o Haru conduzisse a conversa.

**Análise de erros (Tabela 3)** [Sec. 3.1.2]
- 396 turnos humano-robô, anotados por três falantes nativos ou fluentes de inglês familiarizados com o Haru. Erros humanos (entrada) vs erros do LLM (saída). Teste qui-quadrado sem associação significativa: chi-quadrado(1, N=396) = 0,032, p = 0,856.

| Erro humano \ Erro LLM | Violação ética | Alucinação | Ignora pergunta humana | LLM responde como humano | Entendeu errado | Repete linha anterior | Resposta longa demais | Sem erro | Total |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| ASR | 1 | 0 | 1 | 5 | 2 | 1 | 2 | 82 | 94 |
| Nenhuma entrada capturada | 0 | 2 | 0 | 0 | 0 | 3 | 0 | 2 | 7 |
| Sem erro | 1 | 13 | 4 | 7 | 1 | 11 | 14 | 244 | 295 |
| Total | 2 | 15 | 5 | 12 | 3 | 15 | 16 | 328 | 396 |

Nota: a ordem das colunas foi reconstruída do texto extraído, cujos cabeçalhos aparecem embaralhados; os totais por coluna (2, 15, 5, 12, 3, 15, 16, 328, 396) estão corretos conforme a fonte. O texto afirma que erros de ASR somaram 95/396 (a tabela mostra 94 na linha ASR; a diferença está na própria fonte).

- Erros graves (violação ética, alucinação como dizer "feliz aniversário" do nada, preencher a resposta do participante, repetir a linha anterior) aparecem em 11/396 turnos, mas são graves o bastante para descarrilar a conversa.
- **Tabela 5, exemplo**: o participante quer dizer que tem habilidade com piadas ("joking"), o ASR transcreve como "choking" (sufocar/estrangular); o Haru responde pedindo uma demonstração dessa habilidade (violação ética); o participante corrige (com outro erro de ASR) e o Haru se desculpa e volta ao tema de piadas.

## 2.12 Discussão, falhas e limitações [Sec. 3.2, Sec. 4]

- Positivo: o LLM ignora bem erros de ASR e mantém o tema, o que é promissor para crianças, cujo ASR costuma ser pior.
- Repetição de linhas pode ser resolvida com pós-processamento; violações éticas, com instruções éticas no prompt; alucinações seguem problema aberto.
- O LLM soa como o Haru (entusiasmado, usa emojis, respostas curtas), mas às vezes ignora pontos-chave do card, por exemplo falar com entusiasmo de ímãs, que o Haru deveria temer.
- Modos de falha resumidos: lentidão; repetição; respostas longas; alucinação; responder no lugar do humano; ignorar pergunta; mal-entendido; violação ética; excesso de ações por excesso de emojis; inconsistência com a persona.
- Futuro: atacar esses erros e refinar a geração de comportamento [Sec. 4].
- Limitações implícitas: piloto pequeno (n=12), sem condição de controle, avaliação só qualitativa por texto livre, conversas com corte fixo em 11 turnos.

## 2.13 Relevância para o Anygoshi

- **Ações inline no texto são uma âncora temporal natural.** O emoji ocupa uma posição na fala e vira rotina ali. O Anygoshi já ancora `moments` em índices de palavra, o que é mais preciso; o paralelo confirma o desenho. Uma ideia adaptável: permitir que o Claude escreva marcadores inline na fala (ex.: emoji ou tag) e o parser converta em índice de palavra, porque gerar marcadores no próprio fluxo do texto é mais confiável do que o modelo contar índices de palavra.
- **Teto de densidade de ações.** "Ações excessivas" foi a queixa direta do emoji-como-ação. No Anygoshi, limitar o número de `moments` por resposta (ou por número de palavras) e impor intervalo mínimo entre eles no runtime, além de instruir o modelo de que silêncio corporal também é expressão.
- **Separar emoção de voz da decisão do LLM.** O Haru usa um classificador por sentença com limiar 0,6 e fallback neutro. O Anygoshi usa Pocket TTS com uma voz; se um dia variar prosódia ou velocidade, o padrão "por sentença, com limiar de confiança e default neutro" é uma boa referência. A `posture` do Anygoshi é por resposta; vale considerar granularidade por sentença para respostas longas.
- **Mapeamento N-N com escolha aleatória** como fonte barata de variedade. Para o Anygoshi, quando a forma é `emoji` ou uma postura nomeada, pode-se ter várias variações de animação por rótulo e escolher no runtime, poupando o Claude de reescrever código idêntico.
- **Few-shot por conversas completas** é como o Haru aprende o formato. Para o Anygoshi, incluir 3 a 5 exemplos de resposta JSON completa (fala, moments, posture, gaze, form e o código) cobrindo humores diferentes tende a ensinar melhor o formato e o "tom corporal" do que regras soltas. Os exemplos precisam ser diversos, senão o modelo copia os mesmos gestos.
- **Persona com restrições específicas é ignorada às vezes** (ímãs). Traços de persona importantes para o Anygoshi devem ser repetidos perto do fim do prompt ou reforçados por regra.
- **Repetição de fala e de gestos.** Pós-processar: comparar a fala nova com as anteriores e comparar o código/descrição da animação com as últimas N; se for quase igual, pedir variação ou trocar por alternativa.
- **Latência.** Lentidão foi reclamação. O Anygoshi gera código JS na hora da resposta; manter o código curto, fazer streaming e começar a falar antes de terminar a animação, ou ter animação idle pronta enquanto o JSON chega.
- **Condução da conversa.** 1/4 queria que o robô puxasse assunto. Para um companheiro de mesa, prever perguntas ou iniciativas ocasionais na persona.

---
