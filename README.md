# Anygoshi

Um companheiro de mesa feito de partículas. É um app Electron que abre uma janelinha sem moldura, no formato de uma tela OLED quadrada de cantos arredondados, onde ~4.200 partículas douradas formam o relógio, um texto, a silhueta de uma foto ou um retrato com expressões.

Hoje o projeto é a **camada visual**. A ideia é que o display reaja a eventos externos (notificações, estado do sistema, conversa), e o código está organizado para isso: toda mudança de tela passa por uma única API (`Display`, abaixo).

## Rodando

Requisitos: Node 22+ e macOS. O app roda em outras plataformas, mas a voz é só macOS 26+ em Apple Silicon. O primeiro build baixa o binário oficial do Pocket TTS para `vendor/pocket-tts/`, fora do git; na primeira fala ele baixa os pesos do modelo português para o cache do Hugging Face. As respostas vêm do Claude. Guarde a chave da API no Keychain uma vez; o comando pede a chave sem ela ficar no histórico do shell:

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

Ou `./start.sh`, que também instala as dependências se faltarem. `npm start` faz o typecheck, gera o build em `dist/` e abre o Electron. Só checar tipos: `npm run typecheck`.

## Controles

| Ação | Efeito |
| --- | --- |
| Colar texto (⌘V) | as partículas formam o texto |
| Colar imagem (⌘V) | recorta o assunto da foto e forma a silhueta com os tons da imagem |
| ⇧⌘P | mostra o retrato |
| Espaço | próxima expressão do retrato (para conferir os frames) |
| Esc | alterna entre o relógio e o retrato |
| Passar o mouse sobre uma foto | a figura "olha" para o cursor e respira |
| Clicar e arrastar | empurra as partículas |
| Botão do microfone | grava até uma pausa e o Anygoshi responde em voz, com expressão e boca. Os botões somem enquanto ele fala e o texto sai numa gaveta embaixo do aparelho, palavra por palavra |
| Botão ↺ | conversa nova: o Claude esquece tudo o que foi dito |
| Arrastar a borda superior | move a janela |

### Retrato

O app abre no retrato quando ele existe; sem retrato, fica no relógio. O retrato não vem no repositório. Coloque os PNGs em `~/Library/Application Support/Anygoshi/portraits/`:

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
 ├─ segment-worker.ts      U²-Net via onnxruntime-node, fora da thread principal
 ├─ native-voice.ts        chama dist/anygoshi-voice e /usr/bin/say
 └─ janela ── preload.ts ── window.anygoshi (contrato em src/ipc.ts)
               └─ renderer (src/renderer)
                   ├─ display.ts        API do display
                   ├─ input.ts          ponteiro, colar, atalhos
                   ├─ voice-control.ts  botão do microfone
                   └─ particles/        simulação e desenho
```

O renderer não tem acesso a Node. Tudo que ele pede ao sistema passa pela bridge tipada em [`src/ipc.ts`](src/ipc.ts), e o processo principal valida cada argumento.

### Voz

Um turno de conversa:

1. O renderer grava o microfone até uma pausa (`recording.ts`) e manda um WAV de 16 kHz.
2. O main transcreve com `dist/anygoshi-voice`, compilado de `src/native/voice.swift` (`SpeechAnalyzer`, pt-BR, no próprio Mac).
3. O main pede a resposta ao Claude (`src/reply.ts`) com saída estruturada: `fala`, `expressao`, `ritmo`, `mostrar` (rosto, emoji ou imagem), `emoji` e `imagem_url`.
4. O main gera a fala com o Pocket TTS da Kyutai ([`src/tts.ts`](src/tts.ts)), voz `rafael`, localmente. O binário sobe como servidor em `127.0.0.1` quando o app abre, para o modelo ficar carregado, e fecha junto com o app. O Pocket não controla velocidade, então o `ritmo` só vale para a reserva: se o binário faltar ou falhar, a fala sai pelo `say` do macOS.
5. O renderer põe o rosto na expressão, toca o áudio e mede o volume a cada frame (`speech.ts`), que abre e fecha a boca. O texto aparece na gaveta no ritmo do áudio.

**Transformação.** Durante a fala, as partículas podem deixar o rosto e formar outra coisa, e voltam ao rosto quando o áudio termina:
- **Emoji:** para ideias genéricas (um gato, chuva, uma lua). É desenhado com a fonte de emoji do Mac, e as cores viram luz.
- **Imagem:** para coisas específicas do mundo real (a Torre Eiffel, um Fusca, uma pessoa pública). O Claude dá a URL do artigo da Wikipédia, que ele acerta bem mais que URLs de imagem inventadas. O main baixa a foto principal do artigo em memória ([`src/image-fetch.ts`](src/image-fetch.ts): só HTTPS para hosts públicos, só tipos de imagem, até 10 MB, 8 s de limite). O renderer recorta o assunto com o U²-Net, o mesmo das fotos coladas. Se a imagem falhar, entra o emoji de reserva da resposta; sem ele, o rosto.

O prompt explica ao Claude que é um gesto, como funciona o recorte (assunto único e destacado funciona, paisagem e multidão não) e que na maioria das respostas ele deve ficar no rosto, onde aparecem a expressão e a boca. Num teste com 12 pedidos, 10 das 11 imagens pedidas baixaram.

A conversa tem memória até o botão ↺. O contexto segue algumas regras para ficar coerente e barato:
- **Prompt de sistema fixo:** fica em cache entre chamadas.
- **Histórico só cresce:** cada resposta volta ao Claude exatamente como veio, sem ser resumida nem cortada.
- **Dados de cada turno na mensagem do usuário:** a data e a hora entram ali, depois do prefixo em cache.
- **Turno que falha não entra na memória.**

O modelo é `claude-opus-5-5` com esforço baixo, para responder rápido. A chave fica só no processo principal.

## Reagindo a eventos

Qualquer fonte de eventos deve falar com o display só por estes métodos de [`src/renderer/display.ts`](src/renderer/display.ts):

```ts
display.showClock();
display.showText('reunião 15h');
await display.showImage(blob);
await display.showPortrait('alegria');
display.setExpression('surpresa');
display.showMoon();
```

Cada `show*` cancela o anterior, inclusive cargas lentas de imagem ou retrato ainda em andamento. Para uma forma nova, escreva um `Painter` (uma função que desenha num canvas 294×294, como `moon` em `display.ts`) e exponha um método.

Um evento vindo do processo principal (ex.: uma notificação) precisa de um canal em `channels` e de um método em `AnygoshiBridge` (`src/ipc.ts`). O preload repassa para o renderer, que chama o `Display`.

## Estrutura

```
assets/models/   U²-Net (u2netp.onnx) e licença
scripts/build.mjs  esbuild do main e do renderer, cópia de assets, swiftc
src/
  main.ts  preload.ts  ipc.ts
  segmenter.ts  segment-worker.ts  segmentation.ts
  native-voice.ts  voice.ts  native/voice.swift
  portrait-frames.ts
  renderer/
```

## Licenças

O modelo U²-Net é Apache 2.0, veja [`assets/models/`](assets/models/README.md).
