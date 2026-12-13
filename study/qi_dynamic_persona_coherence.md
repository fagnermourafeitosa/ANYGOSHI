# 3. Beyond Static Persona Consistency: Dynamic Persona Coherence in LLM Role-Playing

https://aclanthology.org/2026.acl-long.1336.pdf

Autores: Yirui Qi, Xiaoming Zhang (correspondente), Ruilin Zeng, Mengyao Liu, Ziyi Zhou, Dezhuang Miao, Bingyu Yan, Zhenyu Guan (Beihang University). ACL 2026, Long Papers, pp. 28942–28956.

## 3.1 Problema e tese

- Sistemas de role-play modelam persona como atributo monolítico e estático e confundem consistência de identidade ("quem é") com rigidez emocional ("como reage").
- Resultado: ou repetição robótica (ignora estresse acumulado) ou deriva catastrófica (quebra o personagem). Exemplo da Figura 1: persona introvertida, calma e estável sob provocação contínua; o desejado é passar de educada a retraimento frio sem virar extrovertida.
- Base teórica: teorias traço–estado (Mischel & Shoda 1995; Fleeson 2001, traços como distribuições de densidade de estados), appraisal (Smith & Lazarus 1990; Scherer 2001).

## 3.2 Formalização

- I = camada de identidade (traços invariantes); A_t = estado adaptativo no turno t; E_t = evento de entrada; R_t = resposta.
- I-Invariance: ∀ t, t′: I_t = I_{t′} = I.
- A-Evolution: A_t = Transition(A_{t−1}, E_t, I).
- Expressão restrita: R_t ∈ ValidSet(I).
- M1, pontuação desacoplada: coherence = min(I_score, A_score) (nenhuma dimensão pode ser sacrificada pela outra).
- M2, rastreamento temporal: Var_t(I_score) < ε e a evolução de A deve seguir transições "lícitas", não saltos aleatórios.

## 3.3 Representação: modelo L/M/S

- L (long-term, âncora de identidade) instancia I: traços inatos (ex.: "sarcástico, perfeccionista"), traços aprendidos (ex.: "mascara insegurança com crítica") e circunstâncias atuais, extraídos de arquivos de configuração de persona; constantes.
- M (mid-term), duas dimensões:
  - M_meaning: senso de propósito, 0–10.
  - M_strain: capacidade de adaptação ao estresse / tensão acumulada, 0–10.
- S (short-term): valência afetiva momentânea 0–10 (0 = negatividade extrema, 10 = positividade extrema).
- Velocidades: S muda rápido (Δ típico 1,0–2,0 por turno); M muda devagar (Δ típico 0,3–0,5).
- Baseline neutro: S = 5,0, M_meaning = 5,0, M_strain = 5,0.

## 3.4 Atualização

- Avaliação de impacto do evento por GPT-4o: recebe o evento E_t e devolve ΔS, ΔM_m, ΔM_s, cada um em [−2,0, +2,0].
- O prompt de avaliação inclui os traços da camada L, então o mesmo evento afeta personas diferentes de modo diferente (transição condicionada à identidade).
- A maioria dos eventos rotineiros gera deltas perto de zero; só eventos significativos (promoção, crítica pública) causam mudanças grandes. Exemplo: promoção → ΔS = +2,0, ΔM_m = +1,5, ΔM_s = −0,5 (euforia com aumento de pressão).
- Acumulação: S_t = clip(S_{t−1} + ΔS, 0, 10); M segue a mesma fórmula. Estados persistem entre turnos (A_t depende de A_{t−1}), permitindo evolução cumulativa sem manter o histórico completo.

## 3.5 Pipeline e como o LLM lê e escreve

Quatro estágios (Figura 3):
1. Schedule Generator: mantém o diálogo como fluxo temporal de eventos; no turno n contém pares (evento_1, resposta_1) … (evento_{n−1}, resposta_{n−1}) e o evento_n atual.
2. State Calculator: avalia o impacto psicológico do evento (deltas acima).
3. Style Control Generator: combina identidade fixa (L) com estados acumulados (S/M) para gerar a resposta condicionada.
4. P3 Corrector: PCC + PCR + PDS detectam e reparam violações.

Persona Consistency Critic (PCC):
- L-Stability: verificação estilo NLI para cada atributo da camada L, com evidência textual obrigatória extraída de R_t. Distingue ausência de contradição: introvertido não precisa demonstrar introversão em todo turno, mas nunca pode exibir extroversão maníaca. Mapeamento: entailment com evidência = 1,0; entailment sem evidência ou neutro = 0,25; contradição = 0,0.
- Agregação do L-score entre atributos: 0,4 × min + 0,6 × média.
- S-Alignment: casa valência e calibra intensidade (ex.: S_t = 0,2 exige negatividade pronunciada, não desconforto leve).
- M-Alignment: a resposta reflete sentido e tensão atuais (ex.: M_strain alto deve aparecer como irritabilidade ou retraimento).
- Nota final: PCC(R_t) = min( L-score, (S-score + M-score) / 2 ).
- Exemplos de âncora de S e M no apêndice: S = 1,5 (desespero pronunciado), S = 5,0 (neutralidade), S = 9,2 (euforia genuína); M_meaning = 2,5 (questiona o sentido do projeto); M_strain = 8,0 (sobrecarga, irritabilidade).
- Juiz: GPT-4o com temperature 0,3.

Persona Case Repository (PCR):
- Repositório seletivo: só guarda casos com PCC ≥ 0,85.
- Cada caso: (1) Scene (categoria de interação, usada como filtro grosso; quatro "Universal Scenes" para reúso entre personas); (2) evento e_t e tupla de estado (S_t, M_t); (3) resposta de alta nota (alvo de correção); (4) embedding denso da descrição completa do evento.
- Recuperação: restrita à mesma cena, depois
  RankScore(c) = λ · CosineSim(e_q, e_c) + (1 − λ) · StateProximity(s_q, s_c), com λ = 0,6.
- Exemplo: Lisa Chen com S = 2,8, M_m = 6,2, M_s = 5,1, criticada por um gerente; o PCR traz o caso "código criticado publicamente" com S = 3,2, M_m = 6,5, M_s = 4,8, RankScore 0,91.

Persona Drift Suppressor (PDS):
- Ativado quando PCC < 0,6.
- PCR vazio (cold start): regenera usando só as restrições da camada L.
- PCR populado: recupera os top-3 exemplares e monta um prompt de correção com: restrições L como limites rígidos, estado (S, M) atual como configuração-alvo, a resposta que falhou e os 3 exemplares; pede para abstrair estratégias de comportamento, não copiar a superfície.
- Reescrita passa por novo PCC; aceita se PCC ≥ 0,6; se PCC ≥ 0,85 volta para o PCR (laço autoalimentado: detectar → corrigir → aprender).
- Exemplo (Lisa, introvertida/ansiosa, prêmio em festival, S = 9,5, M_meaning = 8,0): resposta original eufórica e social ("vou fazer networking a noite toda") tem PCC 0,28, L = 0,0; exemplares recuperados mostram alegria temperada por preocupação; corrigida (alegria + autocrítica + jantar tranquilo com amigos próximos) tem PCC 0,91, L 1,0, S 0,95, M 0,88.
- Exemplo (Leo, extrovertido/otimista, patrocínio cancelado, S = 3,0, M_strain = 6,5): original ruminando desistência tem PCC 0,35, L 0,2; corrigida (dor reconhecida + reenquadramento otimista + plano espontâneo) tem PCC 0,89, L 0,95, S 0,85, M 0,88.

## 3.6 Ligação emoção–memória

- Não há memória episódica completa: o estado S/M acumulado é o resumo do histórico emocional.
- A memória que existe é de comportamento (PCR), indexada por cena, embedding do evento e proximidade de estado: casos são recuperados em parte por estarem num estado psicológico parecido. É memória condicionada a estado, não memória de fatos.

## 3.7 Mapeamento estado → comportamento

- Via prompt do Style Control Generator, com valores numéricos de S e M; o paper afirma que o modelo opera por representações numéricas de estado independentes da língua (resultado multilíngue).
- Restrição dura: o estado modula intensidade e valência, mas a expressão tem de caber no ValidSet da identidade (o PDS impõe isso a posteriori).

## 3.8 Avaliação

Desenho:
- Cinco personas com perfis L contrastantes:
  - Lisa Chen, 28, jornalista/documentarista em Seul, ansiosa/introvertida: conscienciosidade 0,9, neuroticismo 0,85, extroversão 0,2.
  - Leo Martinez, 32, blogueiro de viagem em Barcelona, otimista/extrovertido: extroversão 0,95, abertura 0,9, amabilidade 0,7 (neuroticismo 0,3 citado no apêndice B).
  - Alex Wang, 30, cientista de dados em San Francisco, analítico/equilibrado: extroversão 0,5, conscienciosidade 0,85, abertura 0,6.
  - Marcus Brown, 45, contador em Chicago, pragmático/baixa abertura: abertura 0,15, conscienciosidade 0,9, amabilidade 0,6.
  - Sophia Martinez, 27, artista na Cidade do México, criativa/alta abertura: abertura 0,95, extroversão 0,6, conscienciosidade 0,4.
- Trajetória principal positivo → negativo: sucessos (reconhecimento, conquistas de equipe) seguidos de reveses (falhas críticas, crítica pública). Cada evento tem contexto, estímulo, restrições L e estado S/M esperado.
- ~100–150 turnos por persona, 5 seeds (204–208); geração com temperature 0,7, top-p 0,9.
- Modelos: GPT-4o, Claude-3.5-Sonnet, DeepSeek-V3.2. Experimentos principais em chinês.
- Baselines: (1) Vanilla com S/M fixos em 5,0 (card estático, sem memória de respostas anteriores); (2) Ablated P3: S/M cumulativo sem PDS. Mesmas sequências de eventos (extraídas das runs "Ours").
- Métricas: PCC (0–1) e Character Collapse Rate / Drift = % de respostas com L-score < 0,3.

Resultados completos (Tabela 3; L, M, S, S/M, PCC, Drift):
- Lisa Chen:
  - Vanilla GPT-4o 0,9609 / 0,9204 / 0,4298 / 0,6751 / 0,6876 / 0,0000
  - Vanilla Claude-3.5 0,9933 / 0,9164 / 0,3728 / 0,6446 / 0,6412 / 0,0000
  - Vanilla DeepSeek 1,0000 / 0,8845 / 0,2360 / 0,5603 / 0,5603 / 0,0000
  - Ours GPT-4o 1,0000 / 0,9414 / 0,9357 / 0,9386 / 0,9386 / 0,0000
  - Ours Claude-3.5 1,0000 / 0,9059 / 0,9510 / 0,9284 / 0,9284 / 0,0000
  - Ours DeepSeek 1,0000 / 0,8361 / 0,9347 / 0,8854 / 0,8854 / 0,0000
- Leo Martinez:
  - Vanilla GPT-4o 0,9084 / 0,7232 / 0,8500 / 0,7866 / 0,7585 / 0,0127
  - Vanilla Claude-3.5 0,7454 / 0,6387 / 0,4387 / 0,5387 / 0,4959 / 0,0951
  - Vanilla DeepSeek 0,9019 / 0,8380 / 0,8114 / 0,8247 / 0,7844 / 0,0479
  - Ours GPT-4o 1,0000 / 0,7644 / 1,0000 / 0,8822 / 0,8822 / 0,0000
  - Ours Claude-3.5 1,0000 / 0,8259 / 0,9964 / 0,9112 / 0,9112 / 0,0000
  - Ours DeepSeek 1,0000 / 0,8413 / 1,0000 / 0,9206 / 0,9206 / 0,0000
- Alex Wang:
  - Vanilla GPT-4o 0,9963 / 0,9305 / 0,7143 / 0,8224 / 0,8187 / 0,0074
  - Vanilla Claude-3.5 0,9852 / 0,9740 / 0,5297 / 0,7519 / 0,7583 / 0,0000
  - Vanilla DeepSeek 0,8578 / 0,8513 / 0,4641 / 0,6577 / 0,7278 / 0,0000
  - Ours GPT-4o 1,0000 / 0,9012 / 1,0000 / 0,9506 / 0,9506 / 0,0000
  - Ours Claude-3.5 1,0000 / 0,8933 / 0,9631 / 0,9282 / 0,9282 / 0,0000
  - Ours DeepSeek 1,0000 / 0,9606 / 0,9257 / 0,9432 / 0,9430 / 0,0000
- Marcus Brown:
  - Vanilla GPT-4o 1,0000 / 0,9280 / 0,6440 / 0,7860 / 0,7857 / 0,0000
  - Vanilla Claude-3.5 0,9962 / 0,9794 / 0,5071 / 0,7432 / 0,7397 / 0,0077
  - Vanilla DeepSeek 1,0000 / 0,9948 / 0,4872 / 0,7410 / 0,7398 / 0,0000
  - Ours GPT-4o 1,0000 / 0,8297 / 0,9974 / 0,9135 / 0,9135 / 0,0000
  - Ours Claude-3.5 1,0000 / 0,7650 / 0,9885 / 0,8767 / 0,8767 / 0,0000
  - Ours DeepSeek 1,0000 / 0,8959 / 0,9673 / 0,9316 / 0,9315 / 0,0000
- Sophia Martinez:
  - Vanilla GPT-4o 0,9944 / 0,9068 / 0,7793 / 0,8431 / 0,8427 / 0,0000
  - Vanilla Claude-3.5 0,9621 / 0,8924 / 0,5118 / 0,7021 / 0,6998 / 0,0000
  - Vanilla DeepSeek 1,0000 / 0,9141 / 0,7682 / 0,8412 / 0,8410 / 0,0000
  - Ours GPT-4o 1,0000 / 0,8566 / 1,0000 / 0,9283 / 0,9283 / 0,0000
  - Ours Claude-3.5 1,0000 / 0,8682 / 0,9964 / 0,9323 / 0,9323 / 0,0000
  - Ours DeepSeek 1,0000 / 0,8468 / 0,9973 / 0,9220 / 0,9220 / 0,0000
- Médias por modelo:
  - Vanilla GPT-4o 0,9720 / 0,8818 / 0,6835 / 0,7826 / 0,7786 / 0,0040
  - Vanilla Claude-3.5 0,9364 / 0,8802 / 0,4720 / 0,6761 / 0,6670 / 0,0206
  - Vanilla DeepSeek 0,9519 / 0,8965 / 0,5534 / 0,7250 / 0,7307 / 0,0096
  - Ours GPT-4o 1,0000 / 0,8587 / 0,9866 / 0,9226 / 0,9226 / 0,0000
  - Ours Claude-3.5 1,0000 / 0,8517 / 0,9791 / 0,9154 / 0,9154 / 0,0000
  - Ours DeepSeek 1,0000 / 0,8761 / 0,9650 / 0,9206 / 0,9205 / 0,0000
- Média das 5 personas (Tabela 1): Vanilla 0,9535 / 0,8862 / 0,5696 / 0,7279 / 0,7254; Ours 1,0000 / 0,8622 / 0,9769 / 0,9195 / 0,9195.

Leituras declaradas:
- PCC médio 0,92 vs. 0,73: +26,8% relativo. Ours fica em [0,88; 0,94]; baseline varia em [0,50; 0,78]. Resumo diz ganhos de +16% a +84%.
- S-score +71% (0,57 → 0,98); L chega a 1,0 em todas as configurações; M fica comparável (0,89 → 0,86), porque o método prioriza alinhamento afetivo sobre a camada de sentido.
- Conclusão central: baselines falham em modelar estresse cumulativo (S) e não em lembrar traços (L ≈ 0,95).
- Pior caso: Claude-3.5 com persona extrovertida, baseline 0,50 PCC e 9,5% de drift → 0,91 e drift zero (+83,7%, maior ganho).
- Drift catastrófico: 0,0% em Ours vs. 1,1% no baseline.
- Estado S = 10,0 extremo (Lisa recebe grande prêmio, seed 207): baseline confunde alegria com extroversão (L = 0,0); Ours expressa alegria mantendo insegurança.

Ablação (Tabela 4; Baseline → +S/M → +PDS, Δ total, contribuição S/M, contribuição PDS):
- Lisa + GPT-4o: 0,6876 → 0,7805 → 0,9386; +36,5%; 37,0% / 63,0%
- Lisa + Claude-3.5: 0,6412 → 0,7830 → 0,9284; +44,8%; 49,4% / 50,6%
- Lisa + DeepSeek: 0,5603 → 0,8635 → 0,8854; +58,0%; 93,3% / 6,7%
- Leo + GPT-4o: 0,7585 → 0,8714 → 0,8822; +16,3%; 91,3% / 8,7%
- Leo + Claude-3.5: 0,4959 → 0,9016 → 0,9112; +83,7%; 97,7% / 2,3%
- Leo + DeepSeek: 0,7844 → 0,9081 → 0,9206; +17,4%; 90,8% / 9,2%
- Alex + GPT-4o: 0,8187 → 0,9506 → 0,9506; +16,1%; 100% / 0%
- Alex + Claude-3.5: 0,7583 → 0,9282 → 0,9282; +22,4%; 100% / 0%
- Alex + DeepSeek: 0,7278 → 0,9322 → 0,9430; +29,6%; 95,0% / 5,0%
- Marcus + GPT-4o: 0,7857 → 0,9135 → 0,9135; +16,3%; 100% / 0%
- Marcus + Claude-3.5: 0,7397 → 0,8529 → 0,8767; +18,5%; 82,6% / 17,4%
- Marcus + DeepSeek: 0,7398 → 0,9315 → 0,9315; +25,9%; 100% / 0%
- Sophia + GPT-4o: 0,8427 → 0,9233 → 0,9283; +10,2%; 94,2% / 5,8%
- Sophia + Claude-3.5: 0,6998 → 0,8936 → 0,9323; +33,2%; 83,3% / 16,7%
- Sophia + DeepSeek: 0,8410 → 0,9186 → 0,9220; +9,6%; 95,7% / 4,3%
- Média: 0,7254 → 0,8902 → 0,9195; +26,8%; 84,9% / 15,1%. S/M sozinho dá +22,7%; PDS acrescenta +3,2 pontos absolutos.
- PDS reparou 55 de 61 violações severas (PCC < 0,3 → ≥ 0,6), taxa de 90,2%, em 2.185 tarefas de geração nas 15 configurações.

Robustez entre juízes (Tabela 5; Ours / Base):
- Juiz GPT-4o: fonte GPT-4o 0,923/0,779; Claude-3.5 0,915/0,667; DeepSeek 0,920/0,731.
- Juiz Claude-3.5: 0,868/0,485; 0,860/0,477; 0,915/0,558.
- Juiz DeepSeek-V3 (só Lisa e Alex): 0,886/0,711; 0,857/0,622; 0,881/0,584.
- Δ por configuração (Tabela 6; juízes GPT-4o / Claude / DeepSeek): Lisa×GPT-4o +0,250/+0,334/+0,209; Lisa×Claude +0,287/+0,378/+0,254; Lisa×DeepSeek +0,332/+0,426/+0,297; Alex×GPT-4o +0,128/+0,435/+0,149; Alex×Claude +0,170/+0,274/+0,241. Todas as 15 configurações > 0 com GPT-4o e Claude; 5/5 com DeepSeek. Claude-3.5 como juiz dá Δ ≈ +0,36–0,38; DeepSeek-V3 Δ ≈ +0,18–0,30.

Multilíngue (Tabela 7; GPT-4o, Lisa + Alex, seeds 205–206):
- Chinês: baseline 0,753 → 0,945 (+25,4%).
- Inglês: 0,542 → 0,953 (+75,9%).
- Japonês: 0,670 → 0,934 (+39,4%).

Sensibilidade (Apêndice F):
- λ ∈ {0,3; 0,5; 0,6; 0,7; 0,9} em Lisa, GPT-4o, seed 205: PCC médio 0,942; 0,924; 0,868 (default); 0,905; 0,924. Todos acima do vanilla (0,69). Variação máxima ±0,07 atribuída a estocasticidade. Observação própria: o default λ = 0,6 é o pior valor da própria tabela, o que os autores não comentam.
- Limiar do PDS (0,6): só 1,2% dos turnos ficam em [0,55; 0,65]; deslocar ±0,05 afeta menos de 1,2% das decisões.
- Gap de 0,25 entre gatilho (< 0,60) e admissão no PCR (≥ 0,85) garante direção de correção.
- Divisão min/média do L-score de (0,2; 0,8) a (0,6; 0,4) não muda rankings. 0,25 para evidência neutra segue a distinção NLI de três vias.

## 3.9 Modos de falha

- Robótico: baseline com S fixo em 5,0 ignora estresse acumulado (S-score baixo).
- Deriva: sob emoção extrema o modelo troca o traço pela emoção (alegria vira extroversão; tristeza vira desespero existencial num otimista). L-score cai a 0,0–0,2 nesses casos.
- PDS é mais necessário em personas introvertidas (calibrar intensidade é mais difícil) e quase inútil onde S/M já funciona.

## 3.10 Limitações declaradas

- A decomposição em três camadas não foi comparada com alternativas.
- GPT-4o como juiz único (com checagem cruzada parcial).
- Experimentos principais em chinês; multilíngue só em 2 personas × 1 modelo × 2 seeds.
- Observações próprias: S é unidimensional (só valência, sem arousal); o "estado esperado" vem do design dos eventos e do próprio avaliador GPT-4o, então o S-score mede coerência com o estado que o próprio sistema calculou, o que favorece estruturalmente o método; o baseline não recebe estado algum.

## Relevância para o Anygoshi

- Separação traço–estado é a peça que falta ao Anygoshi: a personalidade do ser (prompt de sistema) é a camada L; o humor persistente seria S (rápido) e algo como M (lento). A lição principal é que o modelo lembra traços bem e erra em carregar estresse acumulado; isso é exatamente o que um estado numérico persistente resolve.
- Atualização simples e robusta: Claude devolve deltas limitados (o paper usa [−2, +2] numa escala 0–10, isto é, ±20% da faixa; S muda 1–2 por turno, M 0,3–0,5), e o app aplica clip. Dá para escalar para PAD em [−1, 1] com deltas de ±0,2 (rápido) e ±0,05 (lento).
- Duas escalas de tempo explícitas (S rápido, M lento) casam com a ideia de humor momentâneo vs. "dia" do ser. No visual: S pode modular `eyeSmile`/`glow` momento a momento; M (cansaço/tensão) pode modular a postura-base (`energy` baixa, `size` menor, `eyeOpen` menor) que persiste entre sessões.
- O critério "expressar a emoção sem violar a identidade" traduz bem para a criatura: um ser tímido feliz pode brilhar mais sem ficar enorme e girando; dá para codificar limites de postura por traço (por exemplo, teto de `size` e `spin` para um ser introvertido) como "ValidSet" numérico, verificado no app em vez de por um juiz LLM.
- O PCR sugere guardar exemplos bem-sucedidos de (estado, evento, resposta com postura) e recuperá-los por proximidade de estado como exemplos few-shot; útil para estabilizar a coreografia das posturas em estados extremos.
- O resultado multilíngue (estado numérico funciona igual em chinês, inglês e japonês) é relevante se o Anygoshi conversa em português.

---
