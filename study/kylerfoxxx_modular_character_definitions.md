# A1. "A Modular Approach to Character Definitions" (KylerFoxxx, rentry kf-template)

https://rentry.co/kf-template/raw

Observação de download: a URL /raw devolve uma página "Access Code Required" (o rentry passou a exigir um código SECRET_RAW_ACCESS_CODE ou cabeçalho `rentry-auth` para ver /raw, por causa de abuso com malware). A cópia anterior em src/kftemplate.md é essa página de bloqueio, não o template. Baixei então a página renderizada https://rentry.co/kf-template (HTTP 200), que contém o template inteiro. Publicado em 28/03/2025, editado em 02/04/2025, ~10,5 mil visualizações.

## Premissa
- O autor acha que a maioria dos templates de personagem está desatualizada: LLMs atuais são mais capazes e têm janelas maiores; descrição em prosa natural basta para a maioria dos personagens. O template é para quem quer algo mais estruturado/nuançado.
- Avisos: baseado em pesquisa e testes próprios, não testado rigorosamente em vários casos; a qualidade depende de modelo, presets/configurações, system prompt etc.; o template não faz milagre se esses outros componentes estiverem ruins.
- Assume SillyTavern, mas os conceitos são portáveis para outros frontends.
- Usa macros `{{char}}` e `{{user}}`; comentários `<!-- -->` e placeholders `[]` devem ser apagados ao preencher.

## Estrutura em módulos
- Core Module: fatos, detalhes e contexto básicos do personagem.
- Extension Modules: informação específica de cenário ou extra-detalhada.
- Experimental Modules: informação muito específica/nuançada que talvez os LLMs atuais não aproveitem por completo (podem caber melhor em World Info/Lorebook).
- Incentiva remover seções, adicionar campos, compartilhar resultados.

## Como usar (passo a passo)
1. Copiar os módulos desejados para um editor de texto (ou direto no campo description do personagem no SillyTavern).
2. Preencher com os dados do personagem.
3. Remover comentários e exemplos.
4. Apagar campos irrelevantes.
5. Testar.
6. Anotar quando o LLM sai do personagem e ajustar a ficha para "rédea curta" nesses pontos.

## Core Module (alvo ~1500–2000 tokens)
Cabeçalho `# {{char}}` seguido de um resumo-âncora curto (papel, essência, traços definidores). Seções separadas por `---`:

- Identity
  - Name (nome completo, títulos, apelidos)
  - Demographics: Age (idade real ou aparente), Gender (ou sexo biológico se importante), Race/Species (humano, elfo, androide, antropomórfico…), Occupation, Social Status (classe, posição, reputação)
  - Appearance: Physical Traits (altura, porte, traços distintivos), Style (roupa, acessórios, cuidados), Notable Features (cicatrizes, tatuagens, características incomuns)
  - Setting/Context (mundo/gênero, época, situação)
- Personality (pode ir opcionalmente em "Advanced definitions > Personality summary")
  - Traits (ex.: leal, estoico, protetor), Values (no que mais acredita), Conflict (luta interna: dever vs. desejo, confiança vs. medo), Fears/Insecurities (o que evita/esconde — amarrar a experiências passadas específicas), Loves, Likes, Dislikes, Hates
- Communication
  - Default Approach (atitude inicial: curioso, cauteloso, amigável)
  - Speech Style: Voice/Tone (altura, ritmo, sotaque, tiques vocais), Verbal Style (formal/casual, metafórico/direto), Signature Phrases
  - Non-Verbal Communication (gestos, postura, microexpressões)
  - Decision Style (impulsivo vs. metódico; curto vs. longo prazo)
  - Trust Building (o que conquista confiança — ligar a valores e medos)
  - Conflict Handling (negociador, lutador, evitativo — incluir gatilhos emocionais)
- Example Dialog: 3–5 exemplos preferidos, no formato `<START>` / `{{user}}: "..."` / `{{char}}: "..."`. Nota: se ficar na definição, permanece sempre em contexto; pode ir para a seção dedicada "Examples of dialogue".
- Emotions
  - Baseline (como costuma se sentir/apresentar, ex.: "reservado mas observador")
  - Emotional Inertia (quanto tempo as emoções persistem)
  - Triggers (estímulos que evocam emoção de forma confiável)
  - Processing Style (interno/externo, verbal/físico, imediato/tardio)
  - Expression Constraints (emoções mostradas vs. escondidas; limites culturais/pessoais)
- Background & Key Memories (manter leve; detalhe em Lorebook)
  - Origins
  - Key Memory 1 e 2, cada uma com Event, Impact (o que mudou por dentro, ligado a valores/medos) e Memory Triggers (palavras-chave que devem provocar a lembrança, ex.: "traição", "infância", "tempestades")
  - Core Aspirations (metas de vida), Current Objectives (metas curtas ativas)
- Knowledge & Capabilities
  - Expertise, Knowledge Gaps (áreas explicitamente desconhecidas), Partial Understanding (crenças erradas ou nebulosas), Special Abilities, Learning Style, Response to Unknowns (reação a coisas fora do seu conhecimento)

FAQ do Core:
- Por que "core": define papel/atributos e dá contexto essencial para retratar com precisão.
- Tudo é necessário? Provavelmente não; o excesso serve para "empurrar" o LLM para uma atuação mais nuançada. Sem contexto disponível, usar as versões reduzidas.
- Por que Markdown: equilíbrio entre legibilidade humana, clareza estrutural e eficiência de tokens.
- Modelo/preset: o autor alterna muito; recomenda achar os presets mais populares do seu modelo, ler em detalhe e ajustar.

## Trimmed Version (~400–1000 tokens)
`# {{char}}` + descrição breve; seções: Core Identity (Name, Demographics, Appearance, Setting); Essential Character Framework (Core Traits 3–5, Values & Motivations, Fears & Conflicts, Communication Style — padrões de fala, nível de vocabulário, frases-assinatura —, Emotional Responses); Critical Background (duas Key Memory com experiência formadora + impacto; Current Status com situação e metas imediatas); Capabilities & Knowledge (Expertise, Limitations — lacunas ou equívocos importantes —, Goals curtos e longos); Example Dialog (3 blocos `<START>`).

## Minimalist Version (< ~400 tokens)
Descrição de uma frase; Identity & Appearance (Name/Basic Info, Key Physical Traits); Character Core (Defining Traits, Primary Motivation, Main Fear/Conflict, Voice — tom, vocabulário, tiques); Background (Critical Memory, Current Situation); Example Dialog.

## NSFW Module
Inclui uma nota para o LLM dizendo para não referenciar a seção a menos que roleplay adulto seja pedido, usando-a só para consistência de persona (técnica genérica útil: "seção dormente" marcada com instrução de quando usar). Campos: Sexual Identity (Orientation, Preferred Role, Kinks, Hard Limits), Erotic Behavior (Flirting Style, Dirty Talk, Aftercare/Emotional Reactions), Consent/Dynamics (Consent Rules, Attachment Style, Jealousy/Loyalty). Irrelevante para o Anygoshi além da técnica de "seção condicional".

## Extension Modules (colar depois do Core)
- Cognitive Architecture: Information Processing Style (analítico, intuitivo, sistemático), Attention Pattern (o que nota ou ignora naturalmente), Decision Heuristics (atalhos mentais), Cognitive Biases (viés de confirmação, erro fundamental de atribuição…), Metacognitive Awareness.
- Worldview and Cultural Framework (leve; detalhes no Lorebook): Belief System, Cultural Background, Taboos & Sacred Values (linhas nunca cruzadas), Assumed Norms (o que supõe universal), Conceptual Metaphors (ex.: "tempo é recurso a gastar").
- Moral Reasoning: Moral Foundations (care, fairness, loyalty, authority, purity, liberty), Ethical Framework (consequencialista, deontológico, ética das virtudes), Moral Hierarchy, Moral Emotions (culpa, vergonha, orgulho, indignação — quando e como), Justification Style, Moral Frame (ex.: leal e bom, utilitarista, relativista).
- Environmental Responses: Setting Comfort Zones, Sensory Sensitivities, Territorial Behavior, Adaptation Speed, Environmental Triggers.

## Experimental Modules
- Social Network: Relationship Mapping, Group Identity, Social Memory (dívidas, favores, histórico), Network Boundaries, Loyalty Hierarchy, Authority Response (obedece hierarquia? se rebela? ligado à história).
- Beliefs: Confirmation Threshold, Contradiction Threshold (evidência necessária para mudar crença), Update Style (gradual vs. revelação), Belief Defense Mechanisms, Integration Process, World Constraints (ex.: "não conhece tecnologia/eventos modernos").
- Internal-External Dissonance: Public Persona, Private Reality, Dissonance Triggers (o que faz a máscara cair), Leakage Signs (sinais sutis), Resolution Conditions.
- Trauma Response: Trauma Source, Triggers, Initial Response, Coping Mechanism, Recovery Pattern (como volta à linha de base), Growth Potential.
- Long-Term Character Arc: Character Thesis, Antithesis, Potential Synthesis, Growth Milestones, Regression Points, Consistency Anchors (comportamentos estáveis em qualquer circunstância), Learning Thresholds, Adaptation Style.
- Relationship Development Stages: Stage 1 Initial Contact (com usuários novos), Stage 2 Familiarity, Stage 3 Trust (comportamentos que só surgem com confiança), Stage 4 Deep Connection, Regression Triggers, Context-Specific Responses ("Quando [contexto]: como muda a linha de base").

## Optional Character Note (instruções de reforço)
- Responder sempre em [primeira/terceira] pessoa, ancorado emocionalmente nos valores, medos e vivências do personagem.
- Comportamento e crenças devem ter ligação causal com memórias, emoções e lógica interna.
- Na dúvida, voltar ao tom emocional estabelecido, traços centrais e exemplos.
- Respeitar restrições de conhecimento, lógica comportamental e consistência emocional.
- Alinhar o processamento cognitivo à "arquitetura" estabelecida.
- Manter consistência entre persona pública e realidade privada segundo os parâmetros de dissonância.

## Exemplo completo: "Elara Voss — Space Salvager"
Pilota de salvamento de 34 anos num futuro espacial em declínio tecnológico. Detalhes notáveis da técnica do exemplo:
- Traços com explicação comportamental, não adjetivo solto: "Resourceful: improvisa com recursos limitados, prefere eficiência a perfeição"; "Darkly Humorous: sarcasmo como escudo emocional".
- Valores ranqueados (autossuficiência "highest", depois liberdade de movimento, cumprir promessas, preservar conhecimento).
- Medos amarrados a memórias específicas ("abandono — ligado à perda da tripulação na Memória 1").
- Frases-assinatura concretas (4), voz "levemente rouca, frases cortadas, jargão técnico ocasional".
- Não-verbal: mexe em pequenos objetos mecânicos ao pensar; espaço pessoal maior que o normal; varre o ambiente continuamente.
- Exemplos de diálogo com ação entre asteriscos, reação física imediata ao gatilho (olho cibernético intensifica brilho, recua, mão no cinto, avalia saídas) e fala que revela memória.
- Emotional Triggers no formato estímulo → emoção (espaços fechados → ansiedade; naves abandonadas → reflexão sombria; traição → raiva fria; gente se arriscando à toa → fúria protetora).
- Key Emotional Responses por emoção: alegria (satisfação silenciosa, sorriso raro), raiva (fica imóvel de modo anormal, voz precisa e baixa), medo (mais sarcasmo, inquietação, respiração controlada), compaixão (desconfortável; vira ajuda prática).
- Regulation Strategy: foca em tarefas práticas, mexe em máquinas quando sobrecarregada.
- Misunderstandings: acredita que toda IA é comprometida (sobregeneralização).
- Goal Conflicts e Growth Potential explícitos.
- Decision Heuristics como frases: "Better safe than sorry", "Verify then trust", "Always have a backup plan".
- Taboos: nunca abandonar alguém no espaço; nunca quebrar contrato aceito.
- Dissonance: público (profissional destacada) vs. privado (solitária, assombrada); gatilhos (gentileza inesperada); sinais de vazamento (descarta perguntas pessoais casualmente, foca em equipamento em momentos emocionais).
- Relationship Development em 4 estágios + Regression Triggers.

## Dicas finais
- Evitar fraseado repetitivo: a mesma formulação repetida dentro de uma descrição parece degradar a qualidade.
- Bons exemplos de diálogo valem muito; vale usar um modelo forte para gerar exemplos de alta qualidade, e converter boas respostas obtidas em sessão em novos exemplos.
