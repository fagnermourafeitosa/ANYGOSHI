# Anygoshi

Um companheiro de mesa feito de partículas. É um app Electron que abre uma janelinha sem moldura, no formato de uma tela OLED quadrada de cantos arredondados, onde ~4.200 partículas douradas formam o relógio, um texto, a silhueta de uma foto ou um retrato com expressões.

Hoje o projeto é a **camada visual**. A ideia é que o display reaja a eventos externos (notificações, estado do sistema, conversa), e o código está organizado para isso: toda mudança de tela passa por uma única API (`Display`, abaixo).

## Rodando

Requisitos: Node 22+ e macOS. O app roda em outras plataformas, mas a voz é só macOS 26+ (Apple Silicon, com Apple Intelligence ligada para as respostas).

```bash
npm install
```

```bash
npm start
```

`npm start` faz o typecheck, gera o build em `dist/` e abre o Electron. Só checar tipos: `npm run typecheck`.

## Controles

| Ação | Efeito |
| --- | --- |
| Colar texto (⌘V) | as partículas formam o texto |
| Colar imagem (⌘V) | recorta o assunto da foto e forma a silhueta com os tons da imagem |
| ⇧⌘P | mostra o retrato e cicla pelas expressões |
| Espaço | próxima expressão do retrato |
| Esc | volta ao relógio |
| Passar o mouse sobre uma foto | a figura "olha" para o cursor e respira |
| Clicar e arrastar | empurra as partículas |
| Botão do microfone | grava até uma pausa, transcreve, responde em voz (experimental) |
| Arrastar a borda superior | move a janela |

### Retrato

O retrato não vem no repositório. Coloque os PNGs em `~/Library/Application Support/Anygoshi/portraits/`:

```
portraits/
  retrato-teste.png            # neutro (obrigatório)
  expressions/
    boca-a.png  boca-o.png  alegria.png  curiosidade.png  surpresa.png
    olhos-fechados.png  desconfianca.png  concentracao.png
```

Todas as imagens devem ter o mesmo enquadramento do neutro. Cada expressão só é aplicada dentro da sua região (boca, olhos ou rosto), com a borda esfumada, então pequenas diferenças fora dela não aparecem. As expressões que faltarem são ignoradas.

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

### Voz (experimental)

`src/native/voice.swift` é compilado no build para `dist/anygoshi-voice`. Ele transcreve o WAV com `SpeechAnalyzer` (pt-BR) e gera uma resposta estruturada com o modelo local da Apple (Foundation Models): a fala, a forma (`atual`, `retrato`, `lua`), o humor e o ritmo. O renderer aplica a forma e o humor ao display e o main fala a resposta com `say`.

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
