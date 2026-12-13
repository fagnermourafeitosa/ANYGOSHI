# 4. Robot Character Generation and Adaptive Human-Robot Interaction with Personality Shaping

https://arxiv.org/html/2503.15518v2

Autores: Cheng Tang, Chao Tang, Steven Gong, Thomas M. Kwok, Yue Hu (University of Waterloo). arXiv 2503.15518v2, 21 mar 2025, cs.HC.

## 4.1 Problema e tese

- Robôs afetivos tradicionais dependem de análise de sentimento e mapeamentos de ação predefinidos, de baixa dimensionalidade e configuração fixa, sem traços de personalidade dinâmicos nem adaptação por memória; e costumam limitar a expressão a um canal (verbal, facial ou gestual), sem relação causal entre comportamento humano e ação física proativa do robô.
- A literatura citada aponta três requisitos para relações autênticas: personalidades distintas, comportamento adaptativo baseado em interações passadas e "agilidade emocional" customizável.
- Proposta: integrar via LLM três componentes: Big Five (parametrizar personalidade), teoria do appraisal (avaliar comportamento humano), memória (adaptação mental e comportamental).

## 4.2 Representação

- Personalidade: Big Five (Abertura, Conscienciosidade, Extroversão, Amabilidade, Neuroticismo), em níveis qualitativos (high, medium, low, e intermediários como medium-high, low-medium), mais texto descritivo opcional.
- Três modos de inicialização pelo LLM: (a) valores dos cinco traços; (b) descrição textual (ex.: "um companheiro curioso e extrovertido"); (c) geração aleatória.
- Exemplo do texto: Openness high, Conscientiousness medium, Extraversion high, Agreeableness medium, Neuroticism low.
- Emoção: não há vetor numérico; a emoção é gerada em linguagem natural a cada evento dentro do "thought process" do LLM (ex.: "uma mistura de preocupação e leve divertimento").
- A tabela com as configurações exatas dos três robôs está como imagem e não pôde ser extraída. Pelo texto dos "thought processes": Adam tem conscienciosidade alta, amabilidade medium-high, abertura baixa, neuroticismo medium-low; Bella tem neuroticismo medium-high, amabilidade alta, extroversão low-medium; Caleb não tem níveis explicitados no texto (descrito como provocador mas cuidadoso).
- Descrições: Adam "calmo e estruturado" (orientação previsível, soluções comprovadas); Bella "empática e atenciosa" (calor, vínculo profundo); Caleb "provocador mas cuidadoso" (humor + atos de cuidado).

## 4.3 Atualização e memória

- Sem equações. Fluxo descrito (Figuras 1–2): influências humanas (expressão facial, gestos, linguagem) moldam a memória; influências do robô (personalidade) conduzem decisão e ação; o processamento de "mentalidade" integra personalidade, memória e appraisal para gerar emoção e escolher ação.
- Memória inspirada em Generative Agents: memória episódica recente; reflexão no fim de cada dia para extrair memória semântica de nível mais alto (ex.: preferências do usuário) para armazenamento de longo prazo, guardada como resumo semântico de alto nível.
- Em cada interação o robô resume o evento: ação humana, avaliação da valência emocional, a própria resposta e nova observação e avaliação da reação humana.
- Exemplo de aprendizado: se o usuário reage bem a brincadeiras em momentos ruins, o robô recorda e repete comportamentos lúdicos; se prefere conforto físico, replica gestos de conforto; se prefere conforto verbal, usa afirmações.
- Componentes não operam em ordem estrita; atuam simultaneamente.

## 4.4 Como o LLM lê e escreve

- Entrada por turno: fala do usuário mais uma descrição entre colchetes do estado observável (ex.: "[parece preocupada e estressada]", "[fala com voz seca e monótona]"); no robô sem inteligência emocional, a anotação é "(incapaz de detectar emoção)".
- Saída por turno em dois blocos: (1) "thought process" em primeira pessoa que percorre: percepção do estado do usuário → avaliação (causa, relevância) → emoção própria do robô modulada pelos traços → recordação de memória → escolha de abordagem; (2) ação física entre parênteses + fala.
- Exemplo (Adam, cenário II): detecta nervosismo; recorda o incidente do crachá esquecido no semestre anterior; justifica pela conscienciosidade alta (prevenir), amabilidade medium-high (ajudar), abertura baixa (solução prática e direta), neuroticismo medium-low (não reagir em excesso); entrega o crachá e menciona bife no jantar.
- Espaço de ações fixo: preparar bebidas, buscar ingredientes, pegar e posicionar objetos, movimentos como dançar (ex.: "sway and twirl", girar o braço em vitória, bloquear a porta, inclinar o braço, bater no balcão).

## 4.5 Mapeamento estado → comportamento

- Mediado inteiramente pelo raciocínio do LLM, com a personalidade nomeada explicitamente no raciocínio ("dado meu neuroticismo medium-high…").
- Mapeamentos qualitativos de traço → comportamento descritos no texto: abertura alta propõe atividades novas, baixa prefere rotinas; conscienciosidade alta organiza e lembra, baixa esquece; extroversão alta inicia, gesticula, toca música animada, baixa responde mínimo e faz companhia quieta; amabilidade alta conforta (chá, sentar perto), baixa age por conta própria; neuroticismo baixo calmo, alto hesita e reage demais.
- O mesmo cenário gera ações diferentes por personalidade: cenário I (frustração pré-prova): Adam quebra a matéria em partes e serve chá de jasmim; Bella entrega uma flor; Caleb provoca com piada sobre virar chef. Cenário II (saída nervosa, esquece crachá): Adam entrega o crachá; Bella dá barra de cereal e lembra do crachá com suavidade; Caleb bloqueia a porta fingindo checagem de identidade e associa sucesso a bife.

## 4.6 Avaliação

- Robô: braço robótico padrão como assistente de cozinha.
- Usuária fictícia Ella, estudante em época de provas, interpretada por um dos autores (role-play). Quatro cenários: I dia 1 jantar, frustração com a prova de fluidos e com o professor Mike; II dia 2 manhã, sai nervosa; III dia 2 tarde, volta decepcionada e usa sarcasmo ("That went so well" com voz seca); IV alguns dias depois (dia 10 numa figura), volta animada porque a nota foi ajustada por curva.
- Cinco robôs testados separadamente nos quatro cenários: Adam, Bella, Caleb, e duas ablações baseadas em Caleb (sem memória; sem inteligência emocional).
- Experimentos em ambiente simulado, com entrada "real" do role-play.
- Não há números, métricas, juízes ou estatística. Resultado é qualitativo por transcrição.
- Ablação sem memória: no cenário III o robô detecta o sarcasmo mas pede explicação, e Ella se desengaja ("posso lidar com isso sozinha"); no cenário IV interpreta "Mike me deu curva" como rejeição amorosa e oferece consolo, gerando confusão e irritação.
- Ablação sem inteligência emocional: no cenário III lê o sarcasmo literalmente ("resultado positivo detectado"), ofendendo; no IV entende o fato pela memória mas responde de forma neutra e procedural ("modificação acadêmica inesperada detectada"); Ella reclama que tudo soa como erro de sistema.

## 4.7 Modos de falha

- Sem memória: falta de contexto → pedidos de esclarecimento, mal-entendidos e respostas inadequadas.
- Sem inteligência emocional: interpretação literal, perda de sarcasmo, respostas frias.
- Com personalidade: escolhas que não servem a todos (o humor de Caleb pode irritar antes de ajudar; o lembrete de Adam causa leve constrangimento).

## 4.8 Limitações declaradas

- Só simulação; falta robô físico e estudo com usuários diversos e de longa duração (vários dias).
- Poucos casos de teste.
- Espaço de ações fixo limita ações novas.
- Percepção só por análise de sentimento; falta predição de intenção (distinguir frustração por cansaço de frustração por confusão).
- Observação própria: sem estado emocional persistente explícito; continuidade vem toda da memória textual e do traço.

## Relevância para o Anygoshi

- A estrutura de saída "pensamento → ação física + fala" é análoga ao JSON do Anygoshi (`speech` + `moments`). O paper mostra que nomear explicitamente o traço no raciocínio ("dado meu neuroticismo…") ajuda a manter ações coerentes com a personalidade; o Anygoshi pode pedir um campo curto de appraisal/raciocínio antes dos números de postura.
- Personalidade como Big Five em níveis é uma forma compacta de definir o caráter do ser; cada traço pode ter mapeamento direto para faixas de postura (extroversão → amplitude de `size`/`bounce`/`spin`; neuroticismo → variância e `asymmetry`; amabilidade → `eyeSmile` e `gaze` voltado ao usuário).
- O espaço de ações fixo do robô corresponde ao vocabulário de posturas do Anygoshi; a limitação que eles citam (não inventar ações novas) é exatamente onde o Anygoshi já é mais flexível (o Claude escreve animações como código).
- Reflexão diária para extrair preferências do usuário da memória episódica é aplicável à memória append-only: um resumo semântico periódico ("o usuário gosta de humor quando está cansado") pode entrar no prompt.
- As ablações qualitativas (sarcasmo perdido, "curva" mal interpretada) são bons casos de teste de regressão para o Anygoshi.

---
