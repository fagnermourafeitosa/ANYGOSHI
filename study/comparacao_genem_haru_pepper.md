# 4. Comparação transversal (para orientar o Anygoshi)

| Aspecto | GenEM | Haru | Pepper |
| --- | --- | --- | --- |
| Modelo | GPT-4 (gpt-4-0613), congelado | Llama-2-70B-chat GPTQ 4 bits, local | GPT-4.1 (2025-04-14), com DPO |
| Temperatura | 0 | não informada | 1,5 |
| Representação da ação | código parametrizado sobre APIs de alto nível e skills aprendidas | emoji inline mapeado para rotina animada | código Python sobre primitivas por junta |
| Prompt | 4 módulos encadeados com CoT e few-shot | character card (persona + 5 conversas-exemplo) | system prompt único: persona, regras, biblioteca, estado, esquema |
| Sincronia com fala | não tratada (fala é uma chamada no código) | posicional por sentença/emoji | delays do LLM + TTS assíncrono; criticada |
| Variedade | amostrar e escolher | escolha aleatória N-N | temperatura alta; colapsou com DPO |
| Adaptação | feedback em linguagem, propagado ao plano ou ao código | nenhuma | DPO offline + feedback resumido como few-shot |
| Avaliação | 2 estudos online (30 e 24 pessoas), Likert 7 | piloto com 12, texto livre e análise de erros | 5 rodadas, 250 pessoas, Likert 5 |

Lições combinadas: raciocinar sobre intenção antes do código (GenEM); ancorar ações na posição do texto e limitar a densidade (Haru); proteger limites e suavidade no runtime e preferir pouco movimento fluido (Pepper).
