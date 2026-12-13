# Design News — "From Cozmo to Vector: How Anki Designs Robots With Emotional Intelligence" (Chris Wiltz, 21/08/2018)

https://www.designnews.com/testing-measurement/from-cozmo-to-vector-how-anki-designs-robots-with-emotional-intelligence

Conteúdo colado pelo usuário, porque a página bloqueou o acesso automático. Notas em paráfrase.

## O que o Cozmo faz, do ponto de vista do dono

- Reconhece o rosto do dono e sabe o nome dele.
- Avisa quando precisa de manutenção.
- Tem três cubos que adora empilhar, derrubar e usar para brincar.
- Diz quando está entediado e quer jogar. Quando ganha, dança. Quando perde muitas vezes seguidas, fica triste ou faz birra.
- A Anki não quer que ele seja visto como brinquedo nem como máquina, e sim como personagem, no estilo de Wall-E. A missão declarada da empresa é "criar robôs que movem você": robótica e IA para criar vínculo emocional.

## Necessidades simuladas e humor

- Pelo app, o dono controla o robô manualmente, manda empilhar ou arrumar os cubos, joga com ou contra ele e o "alimenta" ou faz "manutenção".
- A manutenção não é física: é um minijogo em que o dono repete uma sequência de botões para "afinar" o Cozmo.
- Se o dono deixar o Cozmo com "fome" ou passar tempo demais sem manutenção, **o humor e o desempenho dele pioram**. É uma necessidade simulada que decai e afeta o comportamento, ao estilo Tamagotchi ou The Sims.
- Público recomendado: a partir de 8 anos.

## O que o diferencia de Furby e Hatchimals

- Esses brinquedos funcionam por chamada e resposta e disparam gestos pré-programados. O autor chama isso de "fumaça e espelhos".
- O Cozmo também tem animações pré-feitas. A diferença é que ele combina IA (reconhecimento do ambiente e das pessoas) com movimento físico, e o resultado parece nuançado e vivo.

## Expressão multicanal

- A IA cuida de reconhecimento de objetos, visão (achar os cubos) e reconhecimento de pessoas.
- **A ênfase está em transmitir emoção pela combinação de expressão facial (dois olhos digitais), tom de voz e linguagem corporal.**
- Exemplos:
  - Feliz: não se limita a um som; os olhos se acendem e ele gira dançando.
  - Quando o dono recusa jogar: abaixa a cabeça frustrado e se afasta emburrado, "como uma criança decepcionada".
- A Anki diz que ele reconhece e responde às emoções básicas: raiva, nojo, medo, felicidade, tristeza e surpresa. O texto diz "cinco" e lista seis.

## SDK e comunidade

- O app traz o CodeLab, uma programação visual para crianças.
- Há também um SDK completo e open source em Python. O SDK não tem os filtros "família" do app, então o robô pode falar qualquer coisa.
- O controle pelo SDK é profundo o bastante para que uma comunidade faça curtas-metragens com o robô.
- Lista de curtas: https://www.youtube.com/watch?v=WM3FXAxOlyY&list=PL6JiuTDlQVeJ61YqM7uRHRgffWOsHEXoV

## Os quatro pilares de criação de personagem da Anki

- Mark Palatucci, chefe de cloud AI e data science, diz que o objetivo sempre foi trazer um personagem à vida, pensando em personagens de filmes da Pixar e no que seria preciso para levá-los ao mundo real.
- A Anki foi fundada em 2010 por Palatucci, Boris Sofman (CEO) e Hanns Tappeiner (presidente), a partir do programa de robótica da Carnegie Mellon.
- O primeiro produto foi o Overdrive (2015), carrinhos de corrida que aprendem a pista. O Cozmo veio em 2016.
- **A filosofia de design tem quatro pilares:**
  1. visão e sensoriamento (reconhecimento de rostos e objetos);
  2. animatrônica;
  3. IA;
  4. conteúdo interativo (jogos e atividades).
- A equipe mistura engenharia mecânica e elétrica, game designers, especialistas em IA e animadores.

## Pipeline de animação

- **A Anki contratou animadores da Pixar, da DreamWorks e de outros estúdios e montou um pipeline de longa-metragem.**
- Usa Maya até o robô físico. **Os animadores veem o movimento no robô real, não numa simulação**; Palatucci diz que isso foi crítico.
- O Cozmo teve storyboard e passou pelos mesmos testes de animação de um personagem de cinema ou TV, com o mesmo rigor de um projeto animado.
- **Perguntas que eles faziam sobre o personagem:** quais as motivações dele, as forças, as fraquezas, o que ele está tentando alcançar no mundo.
- Palatucci: é possível fazer centenas de variações de algo pequeno como os olhos, e isso acaba sendo uma parte importantíssima do personagem.

## A voz

- Foi gravada pelo engenheiro de áudio Ben Gabaldon, com a própria voz, e depois passada por um sintetizador e uma cadeia de efeitos até chegar à "voz" do Cozmo.
- A gravação humana dá a base orgânica; a síntese e a pós-produção dão a personalidade e a performance final.

## Iterações

- Mais de 50 protótipos de engenharia mecânica até a versão final.

## Estudo do MIT Media Lab (2017)

- Link: https://robotic.media.mit.edu/wp-content/uploads/sites/14/2017/06/idcwp0180-drugaACR.pdf
- Crianças de 2 a 10 anos interagiram com Cozmo, Amazon Alexa, Google Home e um chatbot chamado Julie. Depois responderam sobre confiança, inteligência, entidade social, personalidade e engajamento.
- 40% das crianças de 3 a 4 anos acharam o Cozmo mais esperto que elas. Entre as de 6 a 10 anos, foram 20%.
- **As expressões e a capacidade de se mover foram fatores-chave.** Pelos olhos e pelos movimentos, o Cozmo comunicava emoção, e as crianças passaram a acreditar que ele tinha sentimentos e inteligência.
- As crianças citavam os olhos "confusos, bravos, felizes" e o movimento do braço.

## Arquitetura de processamento (Cozmo)

- O processamento de IA fica no smartphone e na nuvem. Na analogia do texto, o celular é o "córtex frontal".
- O controle de motores e de movimento, o "cerebelo", fica num microcontrolador NXP Kinetis a bordo: https://www.nxp.com/docs/en/data-sheet/K02P64M100SFA.pdf
- Motivo: fazer tudo no robô o levaria a US$ 400–500.
- Visão computacional foi um desafio grande, por causa da variedade de iluminação nas casas.
- **Separação por frequência:** o controle roda centenas de vezes por segundo; a visão roda em frequência menor e tolera latência.

## Vector

- Apresentado como o "irmão maior e mais esperto" do Cozmo.
- Tem processador a bordo, um Qualcomm APQ8009 (quatro núcleos Cortex-A7, 32 bits, vídeo até 720p, ISP integrado, Wi-Fi e Bluetooth de baixo consumo), e dispensa o celular: https://www.qualcomm.com/products/apq8009-processor
- É autônomo, conectado à nuvem e sempre ligado. Procura o carregador sozinho.
- **Tem mais de mil animações desenhadas cuidadosamente.**
- Câmera HD com campo de visão de 120°, quatro microfones (comandos de voz e reconhecimento de vozes individuais, que faltava no Cozmo) e detecção de borda de mesa.
- Reconhece não só pessoas, mas também fotos dessas pessoas.
- Custo e peças: Cozmo com cerca de 340 componentes a US$ 179,99; Vector com cerca de 800 peças a US$ 249,99.
- O SDK roda num computador (pode ser um Raspberry Pi) pela rede Wi-Fi. É Python, open source e integra com TensorFlow e afins.

## Comunidade e uso inesperado

- O SDK foi tratado como feature mínima viável desde cedo. Universidades passaram a usá-lo em cursos introdutórios.
- Famílias de crianças autistas escreveram dizendo que o Cozmo fez a criança passar a convidar colegas para brincar em casa.

## Futuro (em 2018)

- Planos de produtos até 2020, com "robôs com propósito para a casa e inteligência emocional bem definida".
- Atualizações OTA de firmware, app e nuvem. Palatucci: "o robô que você compra no primeiro dia pode ser bem diferente depois".

## Relevância para o Anygoshi

- **Personagem antes de função:** motivações, forças, fraquezas e o objetivo dele no mundo. É exatamente o que falta no `<role>` do `src/prompt.md`, que diz quem ele é, mas não o que ele quer nem onde falha.
- **Necessidade que decai e muda o humor:** fome e manutenção no Cozmo. No Anygoshi, o equivalente é tédio ou falta de conversa, crescendo no silêncio e alterando a postura e os reflexos.
- **Reação a ser recusado:** cabeça baixa e afastamento emburrado. É uma reação a um evento social, não a um tópico.
- **Perder muitas vezes leva a tristeza ou birra:** a emoção acumula ao longo da interação, não é por resposta. Reforça o estado persistente (ver `sentipolis.md` e `anki_cozmo_vector.md`).
- **Expressão sempre em vários canais coordenados:** olhos, voz e corpo juntos. No Anygoshi: olhos, fala, partículas e luz.
- **Os olhos são a maior alavanca:** centenas de variações; as crianças leram emoção principalmente pelos olhos e pelo movimento.
- **Animar vendo o resultado real, não uma simulação:** para nós, avaliar as animações geradas no próprio app rodando.
- **Separação por frequência:** controle rápido local (reflexos a 60 fps) e cognição lenta remota (Claude). É a mesma divisão do Anygoshi.
