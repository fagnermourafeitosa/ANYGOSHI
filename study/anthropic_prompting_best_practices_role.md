# A11. Anthropic — "Prompting best practices" (seção Give Claude a role e correlatas)

https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices

(A URL de system prompts/role prompting redireciona para esta página; li as seções gerais, de formatação e de raciocínio; as seções de tool use e agentes não tratam de persona.)

- Página cobre Claude Fable 5.2/5.1/5, Mythos 5.x, Opus 5.5/5/4.8/4.7/4.6, Sonnet 5.5/5/4.6, Haiku 5.5/4.5; cada modelo tem guia próprio de diferenças.
- Ser claro e direto: tratar Claude como funcionário brilhante e novo sem contexto das suas normas. Teste: mostrar o prompt a um colega com pouco contexto; se ele se confundir, Claude também. Usar passos numerados quando ordem/completude importam. Se quer que vá além, pedir explicitamente.
- Dar contexto/motivação: em vez de "NUNCA use reticências", dizer que a resposta será lida por TTS, que não sabe pronunciar reticências — Claude generaliza a partir da explicação. (Diretamente aplicável à fala do Anygoshi.)
- Exemplos: relevantes (espelham o caso real), diversos (cobrem casos de borda, variam para não induzir padrões indesejados), estruturados (`<example>` dentro de `<examples>`); 3–5 exemplos; pode pedir a Claude que avalie diversidade ou gere mais.
- XML: tags ajudam a separar instruções, contexto, exemplos e entradas variáveis; nomes consistentes e descritivos; aninhar quando há hierarquia.
- **Give Claude a role**: definir papel no system prompt foca comportamento e tom; até uma frase faz diferença (exemplo: "You are a helpful coding assistant specializing in Python." no campo `system`).
- Contexto longo (20k+): dados longos no topo, pergunta no fim (até ~30% de melhora em testes); documentos em `<document>` com `<source>` e `<document_content>`; pedir citações primeiro.
- Autoconhecimento: "The assistant is Claude, created by Anthropic. The current model is …".
- Estilo: modelos recentes mais diretos, conversacionais, menos verbosos.
- Formatação: dizer o que fazer em vez do que não fazer ("componha em parágrafos de prosa fluida" em vez de "não use markdown"); indicadores em tags XML; casar o estilo do prompt com o estilo de saída desejado (tirar markdown do prompt reduz markdown na saída); bloco `<avoid_excessive_markdown_and_bullet_points>` de exemplo. Para Fable 5.1, que já formata menos, esse bloco pode suprimir estrutura necessária.
- LaTeX: modelos recentes usam LaTeX por padrão para matemática; há prompt para texto puro.
- Migrar de prefill (proibido a partir de 4.6, retorna 400): formato → structured outputs/tools com enum; preâmbulo → instrução "responda direto, sem 'Aqui está…'" ou tags XML; recusas → prompt claro; continuações → colocar o texto interrompido na mensagem do usuário; **"context hydration and role consistency"** → em conversas muito longas, injetar os lembretes (antes feitos por prefill) no turno do usuário, ou hidratar via ferramentas/compactação. (Técnica para manter persona em sessões longas.)
- Overthinking: para Opus 4.6, trocar padrões genéricos por instruções direcionadas; reduzir excesso de "na dúvida use X"; prompt para "escolher uma abordagem e se comprometer".
- Frontend: bloco `<frontend_aesthetics>` (tipografia distinta, tema coeso com variáveis CSS, animações de alto impacto com revelações escalonadas, fundos com atmosfera; evitar Inter/Roboto/Arial, gradiente roxo sobre branco, layouts previsíveis).
