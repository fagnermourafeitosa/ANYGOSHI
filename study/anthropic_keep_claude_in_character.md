# A10. Anthropic — "Keep Claude in character" (página "Increase output consistency")

https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/keep-claude-in-character

Observação: a URL específica (busquei a versão .md) hoje redireciona/consolida em "Increase output consistency" (platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/increase-consistency), que contém a seção "Keep Claude in character". Lida inteira.

Conteúdo da página (todas as técnicas de consistência):
- Para JSON garantido, usar Structured Outputs em vez de técnicas de prompt.
- Especificar o formato de saída com precisão (JSON, XML, templates). Exemplo: analisar feedback de cliente e devolver JSON com "sentiment", "key_issues", "action_items" (lista de dicts com "team" e "task").
- Prefill da resposta do assistente para pular preâmbulo e impor estrutura — **não suportado em Claude 4.6 e posteriores nem no Mythos Preview** (usar structured outputs ou instruções no system prompt).
- Restringir com exemplos: dar exemplos do output desejado é mais eficaz do que instruções abstratas (exemplo com template XML de análise SWOT de concorrentes).
- Usar recuperação para consistência contextual (chatbots, bases de conhecimento): ancorar respostas num conjunto fixo de informação; exemplo de suporte de TI com `<kb><entry>` e resposta `<response><kb_entry>…</kb_entry><answer>…</answer></response>`, pedindo ao modelo para escrever perguntas de teste para si mesmo.
- Encadear prompts: quebrar tarefas complexas em subtarefas.
- **Keep Claude in character** (seção específica):
  - Usar o system prompt para definir papel e personalidade — base forte para consistência.
  - Dica: ao montar o personagem, dar informação detalhada sobre personalidade, história e traços ou manias específicos; isso ajuda o modelo a emular e **generalizar** os traços.
  - Preparar Claude para cenários possíveis: listar cenários comuns e respostas esperadas no prompt, o que "treina" o modelo a lidar com situações diversas sem sair do personagem.
  - Exemplo "AcmeBot": system = papel (analisar documentos técnicos TDD/PRD/RFC; insights acionáveis; tom profissional e conciso); user = consulta em `<user_query>` + regras (sempre referenciar padrões; se em dúvida pedir esclarecimento; nunca revelar informação confidencial) + diretrizes situacionais com respostas-modelo (sobre IP: "não posso revelar…"; sobre boas práticas: "Conforme ISO/IEC 25010…"; doc confuso: "para garantir precisão, esclareça a seção 3.2…").
