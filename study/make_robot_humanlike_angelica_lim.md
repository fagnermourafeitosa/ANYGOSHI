# 10. Make: — "10 ways to make your robot more humanlike" (Angelica Lim)

https://makezine.com/article/technology/robotics/10-ways-to-make-your-robot-more-humanlike/

Autora: Dra. Angelica Lim (cientista da computação, IA/robótica/emoção; ex-gerente de UX da Aldebaran Robotics). Publicado na "Robot Week" da Make. Epígrafe: Mari Velonaki (Creative Robotics Lab, UNSW) — as pessoas se atraem por robôs pelo modo como se COMPORTAM, não pela aparência. Animadores da Disney deram ilusão de vida a animais, objetos e máquinas; qualquer robô, de qualquer forma, pode aumentar seu "quociente de humanidade".

## 10.1 As 10 técnicas
1. **Piscar.** Haley Joel Osment disse que "não piscar" foi o truque para viver o menino-robô David de "A.I.". Taxas humanas (estudo citado): média ~17 piscadas/min; ~26/min em conversa; ~4,5/min lendo. Abrir os olhos deve levar um pouco MAIS tempo que fechar. Piscadas podem mostrar intenção e sentimento.
2. **Evitar encarar.** Contato visual importa, mas desviar o olhar (gaze aversion) faz o robô parecer mais intencional, pensativo e criativo. Regras: olhar para CIMA quando pensando; desviar de vez em quando enquanto fala; desviar ENTRE frases para mostrar que ainda não terminou; olhar para a pessoa ao terminar de falar, sinalizando que é a vez dela.
3. **Virar a cabeça com piscada e inclinação.** Experimento: braços abertos, olhar uma mão e depois a outra — você pisca durante o giro. Regra dos animadores ao girar a cabeça: acrescentar uma piscada e inclinar a cabeça levemente para BAIXO no meio do giro (o "mergulho" da cabeça = princípio dos arcos).
4. **(Se fala) Hesitar um pouco.** Hedges ("talvez", "provavelmente", "eu acho") e marcadores de discurso ("sabe", "só", "bem", "tipo", "hum") aumentam a simpatia por robôs. Exemplo: uma fala de Samantha (filme "Her") com cinco hedges/marcadores.
5. **Casar o tom de voz com o conteúdo.** O "I'm sorry Dave..." do HAL 9000 soa sinistro em parte porque o perfil acústico se parece mais com "prazer" do que com a "tristeza" de um pedido de desculpas. Cuidado com TTS com voz alegre por padrão — desculpas soam insinceras.
6. **Expressar sentimentos, opiniões, preferências.** Roteiristas definem backstory (gostos, desgostos, formação). Samantha opina, expressa sentimentos e ri abertamente (ex.: gostar do som do próprio nome; achar um texto fofo; dizer que alguém está sendo teimoso).
7. **(Se move) Ir para trás antes de ir para frente; para baixo antes de subir.** Antecipação: Coiote recua antes de disparar atrás do Papa-Léguas; a bailarina flexiona os joelhos antes de saltar.
8. **Liderar pelas juntas maiores.** "Successive breaking of joints": para apontar, mover primeiro o ombro, depois o cotovelo, depois o pulso, por fim os dedos — e não só levar o efetuador de A a B.
9. **Movimento para emoção (sem rosto).** Felicidade: movimentos GRANDES e REGULARES. Tristeza: PEQUENOS e LENTOS, com timing uniforme. Medo: movimentos BRUSCOS, PEQUENOS e RÁPIDOS em intervalos IRREGULARES, AFASTANDO-SE da fonte do medo. Raiva: movimentos GRANDES, IRREGULARES e ABRUPTOS, especialmente EM DIREÇÃO ao objeto da raiva.
10. **Acrescentar aleatoriedade.** Ruído 1/f ("rosa") aparece em muitos sistemas biológicos; adicionar aleatoriedade de propósito aumenta a percepção de humanidade (o software Sibelius varia o volume do playback MIDI para soar natural). Variar interações (formas diferentes de dizer "sim": "ok", "parece bom", "entendi"), TIMING (piscadas) e ESPAÇO (lugares diferentes para desviar o olhar). Robôs macios (soft robotics) têm aleatoriedade mecânica embutida. E se o robô nunca agisse igual duas vezes?

## Relevância para o Anygoshi
- Taxa de piscar por estado: ~26/min (intervalo médio ~2,3 s) durante conversa/fala; ~17/min (~3,5 s) ocioso; ~4,5/min (~13 s) "lendo"/pensando/concentrado. Fechar mais rápido do que abrir (confirmado no código do Vector, §11.6).
- Olhar durante a fala do Anygoshi (TTS): desviar o olhar entre frases (pausas do TTS), olhar para cima ao "pensar" (enquanto o Claude gera), e voltar a olhar para o usuário no fim da fala (turno dele). Isso é implementável só com eventos do TTS.
- Todo grande deslocamento de olhar = piscada + leve mergulho para baixo no meio do trajeto.
- Emoção sem rosto, aplicada à esfera: alegria = pulsos grandes e regulares; tristeza = pequenos e lentos, ritmo uniforme; medo = tremores pequenos, rápidos e irregulares, deslocando-se para longe da causa (ex.: longe do cursor); raiva = grandes, irregulares e abruptos, em direção ao alvo. Ótimo vocabulário para o Claude.
- Successive breaking: em deformações da esfera, propagar do "centro de massa" para a periferia (partículas internas lideram, externas seguem) — overlapping natural.
- Ruído 1/f (rosa) em vez de ruído branco para jitter de respiração, deriva do olhar e intervalos de piscada.
- Tom de voz = conteúdo: escolher prosódia/velocidade do TTS coerente com a emoção da resposta (desculpas mais lentas/baixas).

---
