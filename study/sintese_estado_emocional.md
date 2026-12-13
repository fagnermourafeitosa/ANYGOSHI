# Síntese transversal (para orientar o desenho)

- Representações vistas: PAD contínuo em [−1, 1]³ (Sentipolis), VAD com velocidade (Momentum), S/M em escalas 0–10 com traços L fixos (QI), Big Five qualitativo sem estado numérico (robô), perfis pos/neg/neu por objeto com peso e entropia (DAM, sobre o usuário), nenhuma (Generative Agents, com importância como proxy).
- Escrita do estado: deltas pedidos ao LLM e somados com clip (Sentipolis, QI); sinal de sentimento externo integrado por dinâmica fixa (Momentum); média ponderada por força (DAM).
- Decaimento/inércia: meia-vida de 120 min com passo de 20 min (Sentipolis); momento μ ∈ {0; 0,8; 0,95} (Momentum); recência 0,995 por hora de jogo (GA); separação rápido/lento por magnitude de delta (QI: S 1–2, M 0,3–0,5 por turno).
- Leitura do estado pelo LLM: rótulo + parágrafo descritivo é melhor que número cru para continuidade (Sentipolis, ablação No-openvocab); valores numéricos funcionam para controle de intensidade e são independentes da língua (QI); "control prompt" com os valores (Momentum).
- Riscos medidos: sobre-expressão em modelos menores (Sentipolis, BEL −7% a −26%); queda de empatia quando o modelo foca demais no próprio estado (Grok); travamento com inércia alta (μ = 0,95 sem recuperação); troca de identidade sob emoção extrema (QI, L-score 0); bajulação e apego (survey, GA).
