# Anygoshi

Um companheiro de mesa feito de partículas. É um app Electron que abre uma janelinha sem moldura, no formato de uma tela OLED quadrada de cantos arredondados, onde ~4.200 partículas douradas formam o bichinho: um corpo de partículas com olhos. Ele ouve, fala em português, lembra de você entre os dias, sente sua falta, reconhece quando você chega pela câmera e vira outras formas quando a conversa pede (um emoji, uma foto, um retrato, um texto, o relógio).

Quem decide o que ele diz e como o corpo se mexe é o Claude, que também escreve o código das animações. O que não precisa de inteligência é resolvido no próprio Mac, sem custo: transcrição, voz, comandos de timer, pomodoro e galeria, reflexos do corpo.

## Rodando

Requisitos: Node 22+ e macOS. O app roda em outras plataformas, mas a voz é só macOS 26+ em Apple Silicon, e a agenda usa o Calendário do Mac. O primeiro build baixa o binário oficial do Pocket TTS para `vendor/pocket-tts/`, fora do git; na primeira fala ele baixa os pesos do modelo português para o cache do Hugging Face. As respostas vêm do Claude. Guarde a chave da API no Keychain uma vez; o comando pede a chave sem ela ficar no histórico do shell:

```bash
security add-generic-password -U -s anygoshi -a anthropic -w
```

Na primeira resposta, o macOS pergunta se o app pode ler o item; escolha "Permitir sempre". `ANTHROPIC_API_KEY` no ambiente, se definida, tem prioridade.

```bash
npm install
```

```bash
npm start
```

Ou `./start.sh`, que também instala as dependências se faltarem e abre o Electron como app próprio, para o macOS pedir câmera e microfone a ele, e não ao Terminal. `npm start` faz o typecheck, gera o build em `dist/` e abre o Electron. Só checar tipos: `npm run typecheck`.

Variáveis de ambiente opcionais:

| Variável | Efeito |
| --- | --- |
| `DEBUG=1` | painel embaixo do aparelho com o humor e os detalhes de cada turno, e a janela ampliada |
| `ANYGOSHI_CALENDAR` | nome do calendário da agenda; sem ela, o primeiro calendário em que dá para escrever |
| `ANYGOSHI_LOG_REPLIES=1` | imprime cada resposta do Claude com o tempo que levou |
| `ANYGOSHI_TEST_QUESTIONS="a\|b"` | troca a transcrição das próximas falas por essas frases, em ordem, para testar sem falar |

## Controles

| Ação | Efeito |
| --- | --- |
| Falar | o microfone fica aberto: cada frase, cortada numa pausa, vira um turno |
| Colar texto (⌘V) | as partículas formam o texto |
| Colar imagem (⌘V) | recorta o assunto e forma a silhueta com os tons da imagem; ele pergunta "Quem é?" e guarda com o nome que você disser (veja Galeria) |
| ⇧⌘P | mostra o retrato |
| Espaço | próxima expressão do retrato (para conferir os frames) |
| Esc | alterna entre o relógio e o bichinho |
| Passar o mouse sobre uma foto | a figura "olha" para o cursor e respira |
| Clicar e arrastar | empurra as partículas |
| Botão do microfone | desliga e religa o microfone. Depois de 10 s sem ninguém falar ele desliga sozinho, para vozes da sala não chamarem o Claude; quando a câmera te vê voltar, ele religa |
| Botão ↺ | conversa nova: o Claude esquece a conversa (a memória longa fica) |
| Botão ‹› | modo dev: outra conversa, em que ele lê o próprio código e propõe mudanças |
| Arrastar a borda superior | move a janela |

Os botões só aparecem com o mouse sobre o aparelho. Não há texto na tela: o estado aparece no corpo e num sinal no canto superior esquerdo.

| Estado | Corpo | Canto |
| --- | --- | --- |
| Ouvindo | se vira para você, olhos um pouco mais abertos | ponto dourado pulsando |
| Pensando no Mac (transcrevendo, comando local) | olha para cima e para os lados | nada |
| Pensando com o Claude | a teia acende com sinais, gira mais rápido e brilha; os olhos varrem de um lado para o outro | "IA" pulsando |
| Falando | boca e corpo seguem o volume da voz, gestos que o Claude escreveu | nada |

Avisos (câmera bloqueada, sem conexão com o Claude, conversa nova) são falados numa frase fixa, sem chamar o Claude. A gaveta de texto embaixo do aparelho continua no código, escondida.

## Comandos locais

Estes pedidos são entendidos no Mac, sem chamar o Claude e sem custo. A transcrição pode errar uma letra em palavras-chave como "pomodoro"; ele tolera.

**Timer.** "Me avisa em 10 minutos para tirar o bolo": um timer por vez, e o recado é o que vier antes ou depois do tempo. "Para o timer", "cancela o lembrete", "esquece o aviso" cancelam; "reinicia o timer" recomeça. Também vale "alarme", "temporizador", "cronômetro", "lembrete" e "aviso".

**Pomodoro.** "Pomodoro" abre: 25 min de foco (ou o tempo pedido), 5 de pausa e 15 de pausa longa a cada 4 tomates. Durante o foco ele não responde a nada e não chama o Claude; só ouve comandos do pomodoro. O corpo encolhe e aparece um anel de partículas com o tempo que falta, um ponto que marca o fim e quatro pontos do ciclo. "Fecha o pomodoro" (ou encerra, termina, para) fecha. Os tomates do dia ficam guardados.

**Galeria.** Fotos guardadas por nome, já recortadas, para aparecerem na hora.
- Colar uma imagem: ele mostra e pergunta "Quem é?". A próxima fala é o nome ("é a Marta"). "Ninguém" ou "esquece" desistem. Perguntas e outros comandos não viram nome, e a imagem espera o nome por 3 minutos.
- "Mostra foto da Marta", "mostra imagem de Marta" ou só "mostra a Marta": vira a foto guardada.
- "Mostra minha foto": a sua, guardada da última vez que você pediu uma foto.
- Nome com maiúscula que não está guardado ("mostra a Carla"): ele diz que não tem, sem chamar o Claude. Um pedido de coisa ("mostra um gato") vai para o Claude, que busca a imagem.
- "Quem você conhece?" ou "de quem você tem foto?": lista os nomes.

Nomes curtos precisam bater exato; nomes longos aceitam um pequeno erro de transcrição.

**Foto.** "Tira uma foto minha" (ou selfie, retrato, fotografa) tira uma foto pela câmera. Aí sim entra o Claude: ele vê a foto com o que você disse e responde, com uma piada leve quando cabe e sem dizer se você parece feliz ou triste. A foto aparece na tela, recortada na cabeça e nos ombros com o contraste tirado do rosto, enquanto ele fala, e vai para a galeria.

## Com o Claude

**Agenda.** "Marca dentista terça às três", "muda a reunião para as cinco", "tira o futebol da agenda": o Claude entende a data e o pedido, e o app grava no Calendário do Mac por AppleScript. Mudar move o evento existente (procurado pelo título, no dia em que estava ou nos próximos 90 dias) em vez de criar outro. Se não acha, ele diz.

**Guardar.** "Guarda que meu time é o Bahia": vira um fato da memória longa na mesma hora.

**Saudação.** A primeira vez que ele te vê depois de abrir, ele tira uma foto e te cumprimenta de um jeito natural, às vezes com uma piada sobre o que vê. Depois de 30 min longe, quando você volta, ele se acende e fala primeiro, sem foto.

As fotos são vistas uma vez: não ficam no histórico da conversa, só o que ele disse sobre elas.

### Retrato

O retrato é uma das formas que ele pode assumir (⇧⌘P). Não vem no repositório. Coloque os PNGs em `~/Library/Application Support/Anygoshi/portraits/`:

```
portraits/
  retrato-teste.png            # neutro (obrigatório)
  expressions/
    boca-a.png  boca-o.png  alegria.png  curiosidade.png  surpresa.png
    olhos-fechados.png  desconfianca.png  concentracao.png
```

Todas as imagens devem ter o mesmo enquadramento do neutro. Cada frame só é aplicado dentro da sua região, com a borda esfumada, então pequenas diferenças fora dela não aparecem. Frames que faltarem são ignorados.

Os frames têm dois papéis:
- **Humores** (`alegria`, `curiosidade`, `surpresa`, `desconfianca`, `concentracao`, além do neutro) usam a região do rosto. O rosto fica no humor escolhido pela resposta.
- **Camadas** (`boca-o`, `boca-a`, `olhos-fechados`) são aplicadas por cima do humor atual. Por isso o app prepara, ao carregar, cada humor combinado com cada camada, e guarda tudo em cache.

O rosto é contínuo, não troca de frame. A cada frame a luz é o humor atual somado à diferença que cada camada faz, com pesos:
- **Boca:** segue um envelope do volume da fala (abre rápido, fecha um pouco mais devagar) e passa por "o" antes de chegar em "a".
- **Olhos:** fecham e abrem numa curva a cada poucos segundos, às vezes duas vezes seguidas.
- **Humor:** o novo esmaece sobre o anterior.

## Como funciona

### Do conteúdo às partículas

1. **Composição** (`particles/composition.ts`): o conteúdo é pintado num canvas de 294×294. O canal alfa vira a forma. Texto usa Nunito; fotos são encaixadas e, se o assunto foi cortado pela borda da foto, a luz esmaece nesse lado.
2. **Recorte** (`particles/foreground.ts`): uma imagem com transparência já é a máscara. Uma foto opaca vai para o processo principal, que roda o [U²-Net](assets/models/README.md) (ONNX) num worker thread e devolve a máscara.
3. **Forma** (`particles/shape.ts`): um campo de distância (SDF) da máscara dá, para cada pixel, a profundidade dentro da forma e a normal. Com fotos, `photo-tone.ts` extrai o tom de cada pixel para que a densidade e o brilho das partículas reproduzam a imagem.
4. **Enxame** (`particles/swarm.ts`): cada partícula segue o contorno da forma, puxada para dentro pela SDF, com ruído simplex por cima. Em ciclos de 10–17 s cada uma sai da forma, vagueia e volta para outro ponto. Ao trocar de conteúdo, `matchTargets` divide o espaço recursivamente para que cada partícula viaje para um destino próximo. `separation.ts` impede aglomeração com um grid espacial.
5. **Presença** (`particles/presence.ts`): só em fotos, a figura respira e se inclina na direção do cursor.
6. **Desenho** (`particles/render.ts`): círculos com brilho e cor da paleta, a 60 passos de simulação por segundo.

### Processos

```
main (src/main.ts)
 ├─ reply.ts               conversa com o Claude
 ├─ memory/                memória longa (SQLite)
 ├─ company/               saudade e reencontro
 ├─ addons/                timer, pomodoro, galeria, agenda, foto
 ├─ tts.ts                 Pocket TTS local
 ├─ segment-worker.ts      U²-Net via onnxruntime-node, fora da thread principal
 ├─ native-voice.ts        chama dist/anygoshi-voice e /usr/bin/say
 └─ janela ── preload.ts ── window.anygoshi (contrato em src/ipc.ts)
               └─ renderer (src/renderer)
                   ├─ display.ts        API do display
                   ├─ being.ts          o corpo: postura, olhos, reflexos
                   ├─ input.ts          ponteiro, colar, atalhos
                   ├─ voice-control.ts  microfone, turnos, fala
                   ├─ camera.ts         rosto e fotos
                   ├─ company/  idle/  addons/
                   └─ particles/        simulação e desenho
```

O renderer não tem acesso a Node. Tudo que ele pede ao sistema passa pela bridge tipada em [`src/ipc.ts`](src/ipc.ts), e o processo principal valida cada argumento.

### Voz

Um turno de conversa:

1. O renderer ouve o microfone o tempo todo e corta cada frase numa pausa (`recording.ts`), mandando um WAV de 16 kHz.
2. O main transcreve com `dist/anygoshi-voice`, compilado de `src/native/voice.swift` (`SpeechAnalyzer`, pt-BR, no próprio Mac).
3. Os addons ouvem primeiro (`src/addons/`). Se um deles entende, ele responde localmente e o turno acaba ali.
4. Senão, o main pede a resposta ao Claude (`src/reply.ts`) com saída estruturada: a fala, a mudança de humor, e uma partitura de momentos presos às palavras, cada um com postura, olhar, forma (corpo, emoji ou imagem) e animações. Também vêm os campos dos addons (a agenda) e o que guardar na memória.
5. A fala começa antes de a resposta terminar: assim que a primeira frase chega, o main já gera a voz com o Pocket TTS da Kyutai ([`src/tts.ts`](src/tts.ts)), voz `rafael`, localmente. O binário sobe como servidor em `127.0.0.1` quando o app abre e fecha junto com o app. Se ele faltar ou falhar, a fala sai pelo `say` do macOS.
6. O renderer toca o áudio, mede o volume a cada frame (`speech.ts`) e toca a partitura: o corpo segue a voz e os momentos entram na palavra certa.

**Animações escritas pelo Claude.** Uma animação é um trecho de código que move pontos ou o corpo inteiro. Roda num worker sem DOM e sem rede (`renderer/animation-worker.ts`); código que dá erro ou demora é descartado. As junções entre animações são suavizadas por uma mola (`animation-blend.ts`), para o corpo ter peso. As animações que ele escreveu ficam guardadas e voltam como repertório.

**Humor.** Algumas dimensões (alegria, empolgação, proximidade, confiança) que o Claude ajusta a cada turno e o app faz decair. O humor mexe nos reflexos (olhos, brilho, postura), não no que ele faz. Com o tempo, as conversas deslocam devagar o humor de repouso.

**Sozinho.** Parado, ele pisca, olha em volta e, na maior parte do tempo, não faz nada (`renderer/idle/`). Interrompido, reage, e conta ao Claude o que estava fazendo.

**Transformação.** Durante a fala, as partículas podem deixar o corpo e formar outra coisa, e voltam ao corpo quando o áudio termina:
- **Emoji:** para ideias genéricas (um gato, chuva, uma lua). É desenhado com a fonte de emoji do Mac, e as cores viram luz.
- **Imagem:** para coisas específicas do mundo real (a Torre Eiffel, um Fusca, uma pessoa pública). O Claude dá a URL do artigo da Wikipédia, que ele acerta bem mais que URLs de imagem inventadas. O main baixa a foto principal do artigo em memória ([`src/image-fetch.ts`](src/image-fetch.ts): só HTTPS para hosts públicos, só tipos de imagem, até 10 MB, 8 s de limite). O renderer recorta o assunto com o U²-Net, o mesmo das fotos coladas. Se a imagem falhar, entra o emoji de reserva da resposta; sem ele, o corpo.

A conversa dura até o botão ↺. O contexto segue algumas regras para ficar coerente e barato:
- **Prompt de sistema fixo:** fica em cache entre chamadas.
- **Histórico só cresce:** cada resposta volta ao Claude exatamente como veio, sem ser resumida nem cortada. A exceção são as fotos da câmera, que saem do histórico depois de vistas.
- **Dados de cada turno na mensagem do usuário:** a data, a hora, o humor, a cor e o que a memória lembrou entram ali, depois do prefixo em cache.
- **Turno que falha não entra na memória.**

O modelo é `claude-haiku-5-5` com esforço baixo, para responder rápido e custar pouco. A chave fica só no processo principal.

### Memória longa

Um SQLite em `~/Library/Application Support/anygoshi/memory.sqlite` (`src/memory/`), em três camadas:
- **Fatos:** frases curtas sobre você, sobre a relação e sobre ele mesmo. Vão em toda conversa.
- **Conversas resumidas:** uma conversa termina no ↺, depois de 30 min de silêncio ou quando o app fecha. Aí o Claude a resume em poucas frases, atualiza os fatos e ajusta o humor de repouso. As falas palavra por palavra são apagadas depois do resumo. Uma conversa que o app fechou antes de resumir é resumida na próxima abertura.
- **Lembrança:** quando você fala de algo, a busca por palavras (FTS5) traz os resumos que combinam, pesando importância e quão recente é.

### Companhia

A câmera só procura rostos (o detector do macOS, a poucos quadros por segundo); nenhuma imagem sai dela, a não ser as fotos descritas acima. Um rosto conta como você depois de 1,2 s, e você foi embora depois de 90 s sem rosto. A saudade cresce com o tempo longe e com quão próximos vocês estão (`src/company/`), e o corpo mostra isso. Voltar depois de 30 min é um reencontro.

### Addons

Cada addon é uma pasta em `src/addons/` listada em `src/addons/index.ts`. Um addon pode entender palavras sozinho (`hear`), segurar a conversa (`holding`, como o pomodoro), pedir um campo na resposta do Claude e agir sobre ele (`reply`, `onReply`, como a agenda), falar quando algo acontece (`host.say`), guardar valores e arquivos (`host.load`, `host.save`, `host.folder`), receber algo da tela (`receive`, como a imagem colada) e desenhar seu estado (`src/renderer/addons/`). O contrato está em [`src/addons/addon.ts`](src/addons/addon.ts).

O formato da resposta do Claude tem um limite de tamanho; campos novos de addon devem ser texto simples ou listas de texto, sem enums nem objetos aninhados.

### Custo

Só gasta quando ele ouve fala que vai para o Claude, quando cumprimenta você e quando resume uma conversa. Parado e em silêncio, nada vai para a API. Transcrição, voz, comandos locais e reflexos rodam no Mac.

## Reagindo a eventos

Qualquer fonte de eventos deve falar com o display só por estes métodos de [`src/renderer/display.ts`](src/renderer/display.ts):

```ts
display.showBeing();
display.showClock();
display.showText('reunião 15h');
await display.showImage(blob);
display.transformInto(foreground, 'rótulo');
await display.showPortrait('alegria');
display.setExpression('surpresa');
```

Cada `show*` cancela o anterior, inclusive cargas lentas de imagem ou retrato ainda em andamento. Para uma forma nova, escreva um `Painter` (uma função que desenha num canvas 294×294, veja `Content` em `particles/composition.ts`) e exponha um método.

Para um evento que só precisa de um comando de voz, de uma fala ou de um estado na tela, um addon costuma bastar.

Um evento vindo do processo principal (ex.: uma notificação) precisa de um canal em `channels` e de um método em `AnygoshiBridge` (`src/ipc.ts`). O preload repassa para o renderer, que chama o `Display`.

## Estrutura

```
assets/models/   U²-Net (u2netp.onnx) e licença
scripts/build.mjs  esbuild do main e do renderer, cópia de assets, swiftc
src/
  main.ts  preload.ts  ipc.ts
  reply.ts  prompt.md  dev-prompt.md  mood.ts  voice.ts
  memory/  company/  addons/
  tts.ts  native-voice.ts  native/voice.swift
  segmenter.ts  segment-worker.ts  segmentation.ts  image-fetch.ts
  portrait-frames.ts
  renderer/
```

## Licenças

O modelo U²-Net é Apache 2.0, veja [`assets/models/`](assets/models/README.md).
