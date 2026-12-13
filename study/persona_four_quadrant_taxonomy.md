# 6. Systematizing LLM Persona Design: A Four-Quadrant Technical Taxonomy for AI Companion Applications

https://arxiv.org/html/2511.02979

Autores: Esther Sun, Zichu Wu (Carnegie Mellon). LLM Persona Workshop, NeurIPS 2025. arXiv 2511.02979v2, 23 jan 2026, cs.HC. Licença CC BY-NC-SA 4.0.

## 6.1 Natureza do trabalho

- Survey/taxonomia, sem experimentos, sem equações, sem resultados numéricos próprios. Não propõe representação de estado emocional; descreve como sistemas existentes lidam com persona, memória, estado e expressão.
- Dois eixos: intenção de interação (conexão emocional vs. aumento funcional) e modalidade (virtual vs. corporificado).
- Quadrante I: companhia virtual (personagens de história interativa, companhia romântica, ídolos virtuais). Quadrante II: assistentes virtuais funcionais (trabalho, jogos, saúde mental). Quadrantes III e IV: inteligência corporificada (mercado doméstico geral; mercados verticais como cuidado de idosos e educação especial).
- Para o Quadrante I, um framework de quatro camadas: Modelo, Arquitetura, Geração, Segurança e Ética.

## 6.2 Camada de modelo (persona e deriva)

- Personagens de história: consistência profunda; RoleLLM (perfil de papel → Context-Instruct/RoleGPT → Role-Conditioned Instruction Tuning, RoCIT, em modelos abertos como LLaMA); DITTO (self-play, 4.000 papéis); Persona Contrastive Learning (cadeia de autorreflexões comparando a saída ao perfil); PEFT/LoRA. Trade-off: fine-tuning de persona pode causar esquecimento catastrófico; tendência a "generalização de personagem" (modelos treinados em muitos papéis se adaptam a papéis novos).
- Companhia romântica: o problema central é a "persona drift": em muitos turnos a atenção do Transformer privilegia contexto recente e o efeito do prompt inicial de persona se dilui, gerando identidade achatada ou contraditória. Soluções citadas:
  - Persona Vectors (Anthropic): direções de ativação ligadas a traços (bajulação, honestidade, malícia) para monitorar a deriva e fazer steering (suprimir/amplificar) na geração.
  - XiaoIce (Microsoft): prioriza EQ sobre IQ, com um mecanismo de "empathy vector"; treinado em diálogos ricos em afeto.
  - Sistemas de controle por feedback, ex.: Echo Mode: calcula um "Sync Score" de desvio estilístico em relação à personalidade de base, suaviza com média móvel exponencial (EWMA) e dispara recalibração só quando a deriva sustentada passa de um limiar.
  - Causa raiz segundo os autores: o núcleo do Transformer é sem estado; todos os remédios (prompt, RAG, persona vectors, feedback) são andaimes externos que simulam estabilidade lembrando o modelo da persona; uma solução fundamental exigiria arquitetura com estado persistente endógeno.
- Ídolos virtuais: identidade vocal unificada entre TTS (fala) e SVS (canto, ex.: VOCALOID:AI, VOCALO CHANGER, canto multilíngue).

## 6.3 Camada de arquitetura (memória e estado)

- Personagens de história: Generative Agents (memory stream com importância atribuída pelo LLM, reflexão periódica, recuperação por recência, importância e relevância), lido como equivalente a RAG (memory stream = banco vetorial; retriever = recuperação; gerador = planejamento).
- Companhia romântica:
  - Arquitetura híbrida IQ+EQ (XiaoIce): módulo EQ detecta emoção, tom, intenção e rastreia estado afetivo; módulo IQ faz QA, recomendações e diálogo aberto; gerenciador de diálogo roteia entre eles.
  - Grafo de relacionamento com estado: nós = entidades (usuário, IA, interesses, pessoas, lugares); arestas com propriedades relacionais (ex.: usuário —(emoção: amor)→ IA); atualizado após cada conversa; serve de fonte de alta precisão para RAG.
  - Memória em três níveis: curto prazo = janela de contexto; episódica longa = banco vetorial de eventos; semântica longa = sumarização periódica da episódica que captura a evolução da relação e evita crescimento ilimitado.
  - Relações humanas evoluem por estágios (conhecimento, intimidade, estabilidade); Replika é citado como carente de modelagem estruturada de relação.
  - Tese: a complexidade da arquitetura impõe um teto à profundidade da conexão emocional; a diferenciação futura dependerá mais da arquitetura do que do poder bruto do LLM.
- Ídolos: arquitetura orientada a eventos (pub/sub) e camadas de atenção (base = comentários de alto volume e baixo sinal; meio = enquetes; prioridade = mensagens pagas).

## 6.4 Camada de geração (expressão)

- Companhia romântica: diálogo falado full-duplex (interrupção, backchannels, fala sobreposta), pipeline ASR + LLM + TTS com latência total abaixo de 500 ms, controlado por tokens como <start-speaking> e <continue-listening>; síntese emocional em tempo real em que pistas do módulo EQ modulam prosódia da voz e animação facial do avatar, sincronizando tom, expressão e conteúdo.
- "Vale da estranheza temporal": a tolerância a latência depende do contexto; mais rápido nem sempre é melhor; pausas e preenchimentos ("hmm…", "deixa eu pensar…") aumentam realismo; o essencial é alinhar o ritmo da resposta ao tempo cognitivo humano.
- Ídolos: 30–60 FPS, MoCap + Live Link + Unreal + OBS.
- Jogos (apêndice E): NPCs exigem latência idealmente abaixo de 100 ms, levando a SLMs locais (NVIDIA ACE, Nemotron-4 4B; Dead Meat com Minitron). Modelagem de emoção em NPCs: appraisal ("a ação do jogador é ameaça?") e modelos de impulsos (Maslow; necessidades como fome, segurança, social simuladas por níveis de "neurotransmissores" como dopamina e serotonina). Integração multimodal (Audio2Face, gestos, TTS).
- Corporificados (apêndice G): Aibo (persona de pet que evolui, reconhecimento facial, sinais não verbais: movimentos, sons, olhos; evita o vale da estranheza), Lovot (sensores táteis no corpo, aquecimento térmico, olhos LCD expressivos), Amazon Astro (utilidade primeiro, persona Alexa como camada), ElliQ (coach proativo para idosos), QTrobot (persona terapêutica previsível e não julgadora para crianças com TEA), Milo (RoboKind).

## 6.5 Segurança e ética

- Personagens: Constitutional AI nos prompts de planejamento, guardrails comportamentais que detectam e anulam planos nocivos, simulação controlada em sandbox; "Director AI" que governa arcos narrativos enquanto agentes agem livres dentro dos limites.
- Companhia romântica: risco de apego parassocial, dependência, isolamento. Salvaguardas: detecção de bajulação e de "love bombing"; filtros NSFW (classificadores + regras); "AI chaperones" (agentes secundários que monitoram tendências da conversa e intervêm em dependência); transparência sobre natureza artificial, sem sugerir consciência ou emoções genuínas; criptografia e controle de acesso de dados emocionais. Conflito estrutural: monetização por retenção alinha-se com dependência psicológica. Caso Replika: remoção súbita de funcionalidades causou trauma emocional e colapso de confiança (violação do "contrato emocional implícito").
- Saúde mental: "paradoxo da empatia" (IA simula empatia cognitiva e às vezes é percebida como mais empática que médicos, mas não tem empatia afetiva nem motivacional; "empatia enganosa"); risco grave de lidar mal com crises (cita dado de mais de um milhão de conversas semanais com sinais de intenção suicida numa plataforma); segurança em camadas: detecção de risco em tempo real (palavras-chave clínicas, sentimento, contexto), avaliador terapêutico de respostas, escalonamento obrigatório para humanos; HIPAA; leis estaduais (NY, Illinois, Utah) exigindo divulgação de identidade de IA e encaminhamento em crise; tendência de bifurcação entre camada "Wellness" e "Clinical".
- Corporificados: privacidade (robôs como terminais de coleta; ansiedade maior com inferência do que com coleta), privacy-by-design, responsabilidade legal ambígua, "engano emocional" de populações vulneráveis.

## 6.6 Limitações

- Survey de workshop, sem metodologia sistemática de busca declarada, sem avaliação empírica; várias fontes são produtos comerciais e blogs; o "Echo Mode" e alguns números são citados sem detalhe verificável.

## Relevância para o Anygoshi

- O Anygoshi está no Quadrante I (companhia virtual, 1:1) com traço do III/IV no estilo (criatura não humanoide, expressão não verbal como Aibo e Lovot). A lição de Aibo/Lovot de que olhos e movimento carregam o vínculo e evitam o vale da estranheza apoia investir nos parâmetros de olhos (`eyeOpen`, `eyeSize`, `eyeSmile`, `eyeSlant`) como canal principal do estado emocional.
- A explicação da persona drift (o prompt inicial perde peso em conversas longas) justifica reinjetar a cada turno um resumo de estado e identidade, em vez de confiar só no prompt de sistema e no histórico.
- O "Sync Score + EWMA + recalibração só com deriva sustentada" é um padrão de controle aplicável: medir desvio da postura média recente em relação à personalidade-base do ser e só corrigir quando a deriva persistir.
- Memória em três níveis (contexto, episódica, semântica por sumarização periódica) é o próximo passo natural da memória append-only do Anygoshi.
- Grafo de relação com estado (usuário–ser) e estágios de relação dão uma variável de longo prazo complementar ao humor: familiaridade/intimidade que muda devagar e pode afetar `gaze` e proximidade (`size`).
- "Vale da estranheza temporal": pequenas pausas e momentos de "pensar" (uma postura de espera antes da fala) podem ser mais naturais do que resposta instantânea; os `moments` já permitem coreografar isso.
- Riscos: bajulação, apego parassocial, divulgação de natureza artificial e casos de crise. Um estado emocional persistente que "fica triste" quando o usuário some pode virar mecanismo de dependência; convém limitar estados negativos ligados à ausência do usuário.

---
