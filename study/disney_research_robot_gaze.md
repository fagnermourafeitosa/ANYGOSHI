# 5. Disney Research — olhar robótico realista (IEEE Spectrum + artigo IROS 2020 "Realistic and Interactive Robot Gaze")

https://spectrum.ieee.org/disney-research-robotic-gaze

Artigo subjacente (encontrado e lido em PDF): Pan, Choi, Kennedy, McIntosh, Campos Zamora, Niemeyer, Kim, Wieland, Christensen — "Realistic and Interactive Robot Gaze", IROS 2020, pp. 11072–11078, DOI 10.1109/IROS45743.2020.9341297 (Disney Research, Caltech, UIUC, Walt Disney Imagineering). Cópia do PDF obtida em https://www.autoevolution.com/pdf/news_attachements/disney-research-robot-can-hold-your-gaze-fuel-your-nightmares-151000.pdf

## 5.1 O que o IEEE Spectrum (Evan Ackerman) destaca
- Disney quer que figuras animatrônicas, hoje roteirizadas, interajam com visitantes — e é aí que entra o risco do Vale da Estranheza ao buscar "a ilusão de vida".
- Foco num único sinal social, talvez o mais importante: o olhar. A meta pode ser vista como um "teste de Turing do olhar": se o olhar do robô não se distingue do de um humano, venceu. Crucialmente é olhar MÚTUO: você olha nos olhos dele e ele te olha de volta.
- Abordagem "mais animação do que biologia/psicologia": não modelar o cérebro, mas fazer PARECER certo ("visual appeal").
- Rodney Brooks comentou que, 25 anos depois, a Disney usa sua arquitetura de subsunção para controle ocular de humanoide, melhor e mais suave que as implementações de 1995 no Cog e no Kismet (Brooks também criou Genghis nos anos 80) — e que as pessoas subestimam o tempo entre artigo acadêmico e robótica real.
- Avaliação do jornalista: parece muito bom; dá para usar essa arquitetura em qualquer robô que queira conexão pelo olhar, mesmo sem rosto realista.

## 5.2 Motivação (artigo)
- Animatrônicos da Disney: shows repetíveis com personagens humanos/animais; animadores desenham e refinam trajetórias manualmente para fluidez — isso evita o vale da estranheza mas limita a shows não interativos.
- Olhar como sinal social: quem faz mais contato visual é percebido como mais parecido conosco, mais inteligente, conscencioso, sincero e confiável; o olhar transmite estados sociais e emocionais complexos.
- Escolha deliberada: projetar o olhar com base em ANIMAÇÃO, não em psicomotricidade humana — animação foca na aparência do comportamento, é mais simples e mais tolerante (permite exagero para criar personagens memoráveis).
- Princípios usados: arcs (movimento natural em arco), overlapping action e "drag" (partes do corpo movendo-se com timings/frequências diferentes), slow in / slow out.
- Trabalhos anteriores: pessoas percebem com precisão para onde robôs olham; pistas de olhar humanas melhoram entregas de objeto robô→humano; Breazeal & Scassellati — atenção por rosto, cor e movimento com entrada de habituação, ponderadas pelas motivações/emoções do robô (olhar a pessoa ou o brinquedo); Zaraki et al. — controle de olhar dependente de contexto, proxêmica, habituação, modelagem de atenção; mapas de saliência visual (Vijayakumar, rede winner-take-all) têm problemas com o automovimento do robô e estabilização de câmera — evitados com câmera fixa e conhecimento de cena. Aprendizado profundo tende à média genérica em datasets multipessoa, exige muitos dados de uma pessoa só, e adapta mal (díade ≠ tríade) → escolheram animação artesanal + arquitetura que adapta dinamicamente.

## 5.3 Plataforma e "show"
- Busto Audio-Animatronics (cabeça e tronco superior) com 19 DoFs; usam 9: pescoço (3), olhos (2), pálpebras (2), sobrancelhas (2). Mandíbula e lábios não usados. Loop de controle em tempo real a 100 Hz.
- Percepção: câmera RGB-D Mynt Eye D-1000 (FOV 105° H × 58° V, alcance ~0,3–10 m; humano: ~200° × 135°), fixa no tronco. Esqueletos via wrnch (2D com projeção de profundidade para 3D): olhos, nariz, orelhas, pescoço, ombros, cotovelos, pulsos, quadris, joelhos, tornozelos, dedões, dedinhos, calcanhares; transformados para o referencial do robô.
- Persona: um IDOSO lendo um livro (biblioteca ou banco de praça), com audição ruim e visão em declínio, constantemente distraído por quem passa ou vem cumprimentar. Na maioria das vezes só olha de relance para pessoas se movendo rápido ao longe; quando invadem seu espaço pessoal, encara com desaprovação pela interrupção; para quem lhe é familiar, dá um reconhecimento amistoso. A persona justifica limitações de hardware (FOV limitado, latência). Sem audição de propósito, para estudar olhar sem depender de conteúdo de conversa.

## 5.4 Arquitetura: três componentes com comunicação bidirecional
**Attention Engine.** Identifica estímulos salientes de baixo nível (hoje só pessoas, pelos esqueletos). Consome posições 3D, suaviza ao longo do tempo, atribui ID numérico, estima ações (acenar) e velocidade; distância euclidiana como fator proxêmico. Para cada pessoa calcula uma "curiosity score" Φ:
- Φ ≈ Θ(t) × [ w_mão_levantada·(h_dir + h_esq) + w_mão·(v̂_mão_dir + v̂_mão_esq) + w_nariz·v̂_nariz + w_dist·f(d_nariz) ] — a extração do PDF embaralhou a Eq. 1 (o termo de distância aparece também multiplicando), mas os componentes são esses: habituação multiplicando uma soma ponderada de mãos levantadas, velocidade das mãos, velocidade do nariz e proximidade.
- Θ(t) ∈ [0,1] = fator de habituação; w = pesos; v̂ = velocidade normalizada pela velocidade máxima média observada daquele ponto; h = booleano "mão acima do ombro"; f(d) = e^(−a·d), decaimento exponencial com a distância (m) do nariz da pessoa ao robô.
- Features inspiradas em como pessoas chamam atenção: aproximar-se, mover-se rápido, acenar. Extensível: cores de roupa, sons, emoções faciais, objetos de cena. Pesos ajustáveis permitem ao criador moldar a personalidade interativa (ex.: personagem nervoso que reage ao menor som/movimento; personagem caindo no sono que só reage a estímulos muito excitantes). Trabalho futuro: reduzir dimensionalidade dos controles por aprendizado para gerar "perfis de atenção".
- Habituação: quem já recebeu olhar mútuo tem Φ reduzido linearmente com o tempo; quem não está sendo olhado recupera Φ. Θ(t+Δt) = clamp_[0,1]( Θ(t) + (Γ·m_hab + (1−Γ)·m_rest)·Δt ), com Γ = 1 se o robô está olhando a pessoa, m_hab < 0 (taxa de habituação), m_rest > 0 (restauração). Evita responder repetidamente à mesma pessoa e ignorar as outras; permite recuperar a atenção depois de um tempo.

**Behavior Selection Engine.** Raciocínio de alto nível: máquina de estados artesanal + parâmetros (estado atual, limiares de curiosidade, timeouts) + esqueletos vistos. Estados:
- Read (padrão): parece ler um livro na altura do tronco; para onde sempre volta.
- Glance: de Read ou Engage, quando Φ passa de um limiar mas fica abaixo do limiar de Engage. Olha a pessoa de interesse com os olhos e um grau VARIÁVEL de movimento de cabeça, proporcional a Φ. Sai por timeout (também função de Φ) voltando a Read, ou se alguém atingir o limiar de Engage.
- Engage: de Read ou Glance, quando Φ atinge o limiar. Olha com olhos E cabeça. Só sai quando AMBOS: tempo mínimo cumprido e Φ da pessoa caiu abaixo do limiar — o timeout mínimo garante credibilidade/naturalidade.
- Acknowledge: de Engage ou Glance quando a pessoa é "familiar" (hoje, familiaridade atribuída aleatoriamente).
- Guestbase (memória de curto prazo): para cada pessoa, ID, primeira/última vez vista, esqueleto 3D, Φ atual, se já foi pessoa de interesse, familiaridade. Serve para: (1) guardar olhos/nariz para olhar mútuo; (2) registrar quem já foi atendido (habituação); (3) propriedades especiais (familiar). Entradas criadas ao aparecer e removidas ao sair.

**Behavior Library — Show Objects.** Cada show object é um conjunto de comandos de motor. Operações: group (simultâneos), sequence (em ordem), loop (repetir por uma duração), random select (sortear um de um conjunto); cada operação devolve um novo show object. Também podem ser SOMADOS, multiplicados por escalar e subtraídos. Exemplo (pseudocódigo da leitura):
- Pose inicial: cabeça para baixo −0,33 rad em 1,0 s; olhos para baixo −0,40 rad em 1,0 s; olhos para a esquerda 0,20 rad em 1,0 s; pálpebras a 70% em 1,0 s; agrupadas em "pose de leitura".
- Cabeça lendo: keyframes no eixo lateral 0,20 rad em t=0 s, −0,20 rad em t=3,8 s, 0,20 rad em t=4,6 s (varre a linha devagar e volta rápido).
- Três variações de keyframes de olhos lendo (A, B, C) → random select.
- Loop de (cabeça lendo + olhos lendo) em grupo; show final = sequência(pose de leitura, loop).

**Camadas de subsunção (níveis de competência; superiores podem integrar, modificar, suprimir ou substituir os inferiores):**
- L0 Zero Show: motores em posição "zero" do show (ex.: mandíbula fechada em vez de pendurada; fica fechada porque nada a subsume).
- L1 Alive Show: requisitos mínimos para parecer animado — respiração, piscar, sacadas etc. Equivale a "secondary action" (acrescenta sem interferir nos níveis superiores).
- L2 Read Show: comportamento primário, sempre rodando; fallback quando níveis superiores liberam o controle.
- L3 Glance Show: olhar de relance; Φ maior → cabeça inclina mais em direção ao estímulo.
- L4 Engage Show: atenção total; subsume leitura e glance; cabeça e olhos no estímulo; a sacada normal do L1 é interrompida e passa a sacadar entre olhos e nariz da pessoa; sobrancelhas franzidas (desdém por ser distraído).
- L5 Acknowledge Show: subsume engage; sorteia um aceno de cabeça (só atuadores do pescoço) de um conjunto pré-definido e o toca como OVERLAY sobre o engage. Acenos vêm de mocap de ator retargetado ao robô.

## 5.5 Lições de implementação (números)
- Sacadas: robôs humanoides costumam ter câmera nos olhos/cabeça (Pepper, EMYS), o que gera borrão e distorção durante o movimento dos olhos e obriga a movimentos lentos e suaves, pouco fiéis. Câmera externa fixa permite sacadas humanas. O busto sacada a até 20 Hz. No olhar mútuo (glance e engage), os olhos sacadam ALEATORIAMENTE entre três pontos que formam um TRIÂNGULO no rosto da pessoa: os dois olhos e o nariz. Intervalo entre sacadas aleatório de 0,1 a 0,5 s.
- Largura de banda de movimento (overlapping action): cada DoF com taxa próxima à humana — pálpebras a 10 Hz; cabeça/pescoço limitados a 5 Hz ou menos. Todo movimento de virar para olhar (glance/engage) é LIDERADO PELOS OLHOS: os olhos chegam primeiro, rápido, e a cabeça segue mais devagar — transição realista para o olhar mútuo.
- Sacadas criam ilusão de VERGÊNCIA: os olhos do busto são ligados mecanicamente com linhas de visão paralelas (foco no infinito), o que faz o robô parecer olhar ATRAVÉS de você. As sacadas pelo rosto resolvem: como humanos não conseguem focar os dois olhos do outro ao mesmo tempo (olham um, depois o outro), o movimento entre olhos/nariz torna difícil perceber o plano focal real e cria a ilusão de que ambos os olhos focam na pessoa. As sacadas melhoram significativamente o realismo.
- Credibilidade é função de TEMPO e DISTÂNCIA: de longe e por pouco tempo, comportamentos de baixa fidelidade convencem; de perto e por mais tempo, é preciso mais complexidade (movimento de cabeça basta de longe; de perto o olhar dos olhos vira essencial). O cenário funciona de perto por 1–2 minutos; interações mais longas trazem outros desafios (aparência física/uncanny, expectativas de aperto de mão, entrega de objetos).
- Limitação: pouca amplitude emocional (só variação entre encarar e reconhecer); trabalho futuro: transições de estado emocional no movimento.
- Subsunção facilita complexidade: análoga ao comportamento humano — no nível mais baixo, movimentos involuntários (batimento, respiração, piscar); respostas superiores podem assumir os inferiores (luta-ou-fuga acelera batimento e respiração). Mudar a velocidade de sacada, piscar ou respiração exige alterar UMA camada, em vez de regenerar todas as trajetórias de motor.

## Relevância para o Anygoshi
- A pilha L0–L5 mapeia quase 1:1: L0 = pose neutra da esfera; L1 Alive = respiração + piscar + microssacadas (já existentes); L2 = comportamento padrão (ex.: "ocioso/observando a tela"); L3/L4 = olhar para o usuário/cursor quando algo chama atenção; L5 = overlays (aceno, emoji, animação do Claude). As animações JS do Claude devem ser uma camada que SUBSUME (pode suprimir/modificar) camadas inferiores, nunca substituir o motor inteiro; ao terminar, o controle volta à camada abaixo.
- Microssacadas no "olhar mútuo": quando o Anygoshi "olha para o usuário" (centro/câmera/cursor), fazer os olhos saltarem aleatoriamente entre 3 pontos próximos (triângulo) a cada 0,1–0,5 s — dá a sensação de estar olhando PARA você e não através. Como os dois olhos do Anygoshi provavelmente se movem juntos, esse truque resolve a falta de vergência.
- Olhos lideram, corpo segue: em toda mudança de foco, olhos chegam primeiro (rápido), depois a esfera inclina/desloca (mais lento). Limitar frequências: pálpebras ~10 Hz, corpo ≤5 Hz.
- Curiosity score + habituação: modelar estímulos (cursor se movendo rápido, cursor perto, janela focada, digitação, som/voz) com pesos e decaimento exponencial por distância; habituar ao estímulo atendido (Θ cai) e restaurar quando ignorado. Pesos = personalidade (nervoso vs sonolento).
- Estados com timeout mínimo (Engage só sai após tempo mínimo) evitam olhar "nervoso" que troca de alvo rápido demais.
- Show objects com group/sequence/loop/random select/soma/escala é um ótimo formato de API para o Claude escrever animações compostas em JS (e permite variação por random select embutida).
- Exemplo de leitura: quando o Claude está "pensando"/gerando, um show de "leitura" (olhos varrendo devagar para um lado e voltando rápido, pálpebras a ~70%, cabeça levemente baixa) comunica atividade mental.
- Credibilidade tempo/distância: companheiro de desktop é visto de perto e por longos períodos — exige mais camadas e variação do que um personagem visto de relance.

---
