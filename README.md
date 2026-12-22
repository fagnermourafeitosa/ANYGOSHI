# Anygoshi

**Um companheiro de mesa que inventa os próprios gestos.**

<p align="center"><img src="docs/images/carinho.gif" width="320" alt="Anygoshi acompanha uma faísca com os olhos e sorri quando recebe carinho"></p>

Chegue perto e ele levanta os olhos. Se você ficar em silêncio, ele se espreguiça e, depois de um tempo, cochila. Quando vocês conversam, as mesmas 4.200 partículas coloridas que formam o corpo podem virar aquilo que ele está descrevendo.

<p align="center"><img src="docs/images/speaking.png" width="235" alt="Anygoshi falando"> <img src="docs/images/internet.png" width="235" alt="Uma arara em partículas coloridas"> <img src="docs/images/paste.png" width="235" alt="Retrato de um cachorro feito de luz"></p>

O que acontece entre uma fala e outra é parte da conversa. O Anygoshi guarda lembranças, muda de humor e aprende movimentos. Quando um gesto conhecido serve, ele o repete com outra intensidade ou direção. Quando precisa de um movimento novo, o Claude pode escrever o código da animação na hora. O Mac executa esse código em um ambiente isolado e faz o corpo acompanhar a voz.

### Experimente em um minuto

1. **Faça carinho.** Clique de leve para ver o susto. Depois segure e passe o cursor devagar sobre a cabeça. Ele se inclina, sorri com os olhos e solta faíscas.
2. **Cole uma foto com ⌘V.** O Mac recorta o assunto e o redesenha em pontos de luz. Dê um nome para poder chamar a imagem depois.
3. **Peça um pomodoro.** O bichinho encolhe para abrir espaço ao anel de tempo e fica quieto durante o foco.
4. **Pergunte sobre um lugar.** Com o Claude habilitado, ele pode buscar uma imagem e se transformar nela enquanto fala.

[Instalação](#rodando) · [Ajustes e privacidade](#ajustes-e-privacidade) · [Consumo](#custo) · [Funcionamento](#como-funciona) · [Guia de desenvolvimento](AGENTS.md)

## Ajustes e privacidade

<img align="right" src="docs/images/settings.png" width="228" alt="Painel de uso, limite diário, câmera, voz e transcrição">

Abra **⌘,** ou passe o mouse sobre o aparelho e clique em **•••**. Role o painel para ver todas as opções.

- **Só recursos locais** mantém o corpo, relógio, lembretes, pomodoro e galeria. Usa Kokoro ou a voz do Mac e bloqueia novas chamadas ao Claude, buscas de imagem e a previsão do tempo. Os modelos precisam estar instalados para uso sem rede.
- **Câmera** fica ligada enquanto a janela do Anygoshi está ativa e visível; o botão do painel desliga. "Olha pra mim" ou "está me vendo?" faz ele conferir de novo quem está ali e cumprimentar. Trocar de aplicativo, ocultar ou minimizar a janela encerra a captura, inclusive durante uma foto. Ao voltar, ela religa. A saudação é local e dispensa foto. Só o pedido de foto envia uma imagem ao Claude. Para reconhecer você, um recorte do rosto é comparado no próprio Mac e descartado.
- **Esquecer meu rosto** apaga o nome e a assinatura do rosto do dono. Ele pergunta de novo quem você é na próxima abertura. O nome que virou fato fica na lista de Memória, onde você também pode apagá-lo.
- **Voz e transcrição** permitem escolher Alex, Dora ou Santa do Kokoro, Pocket TTS ou Luciana. Para transcrever, escolha Whisper local (o padrão) ou o Mac.
- **Memória** permite corrigir ou esquecer um fato. A alteração vale imediatamente: a conversa continua, e na próxima fala ele fica sabendo do que mudou. Resumos antigos e falas ainda pendentes de resumo continuam no banco.

<br clear="right">

**Ativação por palavra.** Se preencher o campo, comece cada pedido com a palavra escolhida. O microfone fica aberto até você silenciá-lo. A transcrição é local e o filtro vem antes dos comandos e do Claude. Deixe em branco para voltar ao desligamento automático em 10 segundos.

**Interrupção.** Pressione Espaço para parar a fala. Com “Interromper com a voz”, você pode começar a falar enquanto ele responde. Prefira fones para reduzir o risco de o microfone captar a própria resposta. Interromper o áudio não desfaz uma chamada que já foi enviada.

## Rodando

Requisitos: Node 22+ e macOS. O app roda em outras plataformas, mas a voz é só macOS 26+ em Apple Silicon, e a agenda usa o Calendário do Mac. O primeiro build baixa o binário oficial do Pocket TTS para `vendor/pocket-tts/`, fora do git; na primeira fala ele baixa os pesos do modelo português para o cache do Hugging Face. A conversa livre usa o Claude. Para usar só os recursos locais, abra os ajustes e habilite o modo local. Para conversar, guarde a chave da API no Keychain uma vez; o comando pede a chave sem ela ficar no histórico do shell:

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

Para instalar as **vozes brasileiras do Kokoro**, use `brew install espeak-ng` e `bash scripts/kokoro.sh`. O script baixa o [modelo ONNX e os perfis vocais](https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX) para `vendor/kokoro/` e verifica os arquivos. O áudio é gerado no Mac. Com o modelo instalado, a voz inicial é Alex. Uma preferência já salva tem prioridade.

Para usar o **Whisper**, instale o CMake e rode `bash scripts/whisper.sh`. O script compila o whisper.cpp com a GPU (Metal) e baixa o modelo large-v3-turbo quantizado, de cerca de 550 MiB, que entende bem português e nomes técnicos. No M1 Pro, uma fala de 5 segundos leva cerca de 1,5 segundo. O Whisper é o padrão; sem ele, ou se falhar, o Mac transcreve.

Para conferir a lógica local após o build, rode `node scripts/check-local.mjs`, `node scripts/check-addons.mjs` (comandos), `node scripts/check-reminders.mjs` (lembretes, localização e clima), `node scripts/check-wants.mjs` (vontades), `node scripts/check-camera.mjs` (câmera) e `node scripts/check-owner.mjs` (apresentação e reconhecimento do dono). Para comparar o reconhecimento das mesmas frases sintetizadas em português, use `node scripts/check-voice.mjs`. Ambos dispensam chave e usam dados de teste.

Variáveis de ambiente opcionais:

| Variável | Efeito |
| --- | --- |
| `DEBUG=1` | painel embaixo do aparelho com o humor e os detalhes de cada turno, e a janela ampliada |
| `ANYGOSHI_CALENDAR` | nome do calendário da agenda; sem ela, o primeiro calendário em que dá para escrever |
| `ANYGOSHI_LOG_REPLIES=1` | imprime cada resposta do Claude com o tempo que levou |
| `ANYGOSHI_TEST_QUESTIONS="a\|b"` | troca a transcrição das próximas falas por essas frases, em ordem, para testar sem falar |
| `ANYGOSHI_REMOTE=<porta>` | o corpo vai para o navegador de um tablet e o Mac fica sem janela; veja [No tablet](#no-tablet) |

### No tablet

Um tablet Android ligado ao Mac pelo cabo USB pode ser o corpo do Anygoshi, numa tela toda preta, como app em tela cheia. O Mac continua sendo a cabeça: Claude, memória, transcrição e voz rodam nele, sem janela e sem abrir o próprio microfone. O tablet desenha o bichinho, ouve pelo microfone dele e fala pelo alto-falante dele.

Ative a depuração USB no tablet, instale o `adb` (`brew install android-platform-tools`) e redirecione a porta. O comando vale até o cabo sair ou o `adb` reiniciar:

```bash
adb reverse tcp:47321 tcp:47321
```

```bash
ANYGOSHI_REMOTE=47321 ./node_modules/electron/dist/Electron.app/Contents/MacOS/Electron .
```

Na primeira vez, abra `http://localhost:47321` no Chrome do tablet e toque no botão de instalar da barra de endereço. Depois, abra o app Anygoshi pela tela inicial. Para o tablet o endereço é `localhost`, então o Chrome libera microfone e câmera sem certificado. No Mac, o servidor só aceita conexões da própria máquina e não fica exposto na rede.

Quando o app reabre no Mac, a página do tablet se recarrega sozinha.

Para encerrar, use Ctrl+C no terminal ou Sair no ícone do Dock.

## Funcionalidades

### O bichinho

**Bata um ritmo.** Dê de dois a quatro cliques rápidos no corpo, com menos de 0,8 segundo entre eles, e espere. Ele responde com pequenos saltos e pulsos de luz no mesmo ritmo.

**Pegue a faísca.** Às vezes um punhado de partículas se solta da teia. Ele acompanha a luz com os olhos. Clique nela enquanto estiver no ar e ele comemora. Se você deixar passar, ele mesmo a recolhe.

**Faça carinho.** Comece de um lado da cabeça e deslize com o botão pressionado. Ele se inclina, sorri e usa 60 partículas para desenhar o contorno de um coração que flutua acima da cabeça, pulsa e se desfaz. Deixe passar alguns segundos antes de repetir.

<p align="center"><img src="docs/images/batidas.gif" width="300" alt="Anygoshi repete as batidas, recebe carinho e forma um coração"></p>

**Hábitos.** Depois de um período de silêncio, ele pode oferecer o lado da cabeça que costuma receber carinho, marcar duas batidas ou soltar uma faísca para você pegar. Sem um favorito ainda, ele se espreguiça de manhã, brinca com a luz à tarde e no começo da noite e boceja mais tarde. As brincadeiras dão espaço à conversa e ficam suspensas durante o foco e com movimento reduzido.

**O que fica no Mac.** Quatro contagens por período do dia registram carinho à esquerda ou à direita, ritmos e faíscas pegas. Cada nova interação dá menos peso às antigas. O SQLite guarda esses números entre sessões. O caminho do cursor e os intervalos das batidas são descartados. O aprendizado dessas preferências dispensa o Claude.

<img src="docs/images/being.png" width="240" alt="O bichinho parado: uma teia de partículas com dois olhos">

A forma de casa: uma teia de partículas com dois olhos. Ele pisca num ritmo calibrado, olha em volta, procura seu rosto quando abre e faz contato visual. Parado, na maior parte do tempo não faz nada; de vez em quando faz algo sozinho, e se você o interrompe ele reage e conta ao Claude o que estava fazendo.

Tem humor persistente: alegria, empolgação, proximidade e confiança. O Claude ajusta a cada fala e o app faz decair. O humor mexe nos reflexos (olhos, brilho, postura), não no que ele faz. Com o tempo, as conversas deslocam devagar o humor de repouso.

### Reações

Ele reage antes de qualquer resposta, no próprio Mac, sem chamar o Claude:
- **Ouvindo:** quando você começa a falar ele se vira para você, se inclina, fica quieto e acena nas suas pausas. O corpo ondula com o volume da sua voz.
- **Falando:** balança com as frases da própria voz; pulsos de luz correm pela teia a cada sílaba.
- **Olhos:** piscam em intervalos irregulares, às vezes duas vezes seguidas, e também quando o olhar dá um salto grande. Seguem o cursor e, enquanto a câmera está ligada, o seu rosto, mesmo com alguém mais perto dela.
- **Sozinho:** em silêncio, de tempos em tempos ele faz uma de 16 coisas: se ajeita numa pose nova, olha em volta, se espreguiça, suspira, cantarola balançando, devaneia, se sacode soltando faíscas, espia da borda, se arruma, anda de um lado para o outro, se estufa, se encolhe ou persegue uma luz em volta de si. Quase sempre não faz nada: um bicho que nunca para cansa. O humor escolhe o que é mais provável: murcha só quando está triste, se estufa quando está orgulhoso, persegue a luz só quando está feliz e animado.
- **Sono:** depois de uns minutos de silêncio ele fica sonolento e cochila. Se você fala, ele acorda devagar, meio grogue.
- **Interrompido:** se você fala no meio de algo que ele fazia sozinho, ele mostra uma pequena irritação, menor quanto mais próximo de você. A resposta pode comentar a ação interrompida. Os convites baseados nos hábitos ficam fora dessa descrição.
- **Reencontro:** quando você volta depois de um tempo longe, ele se acende e fala primeiro. Se ficou horas sozinho e está magoado, vem com uma birra.
- **O que ele sentiu:** a mudança de humor chega antes da fala, e o corpo mostra na hora: um salto com faíscas quando fica mais feliz, murcha quando fica triste, treme de animação, solta o ar quando se acalma, se aconchega, se recolhe, se estica de orgulho ou se encolhe de vergonha.
- **Na conversa:** se anima quando você fala depois de um silêncio longo, mostra impaciência quando a resposta demora, solta uma luz que varre em volta enquanto busca na web, inclina a cabeça quando não entendeu, desaba quando algo falha e engole seco quando é interrompido.
- **Você na câmera:** recua de olhos arregalados se você chega perto demais, acompanha até a borda quando você sai e desvia o olhar se é encarado por muito tempo. Diante de um rosto que não conhece, recua e olha de lado; se abre e não vê ninguém, procura em volta.
- **O relógio:** se espreguiça na primeira vez que você aparece de manhã, dá um pulinho na hora cheia, baixa a luz quando a noite começa e boceja de madrugada.

O gatilho nunca escolhe o movimento: ele diz o que aconteceu, e o humor define com que força a reação vem. Repetida em pouco tempo, a mesma reação enfraquece.

### Conversa por voz

<p><img src="docs/images/listening.png" width="240" alt="Ouvindo: ponto dourado no canto e olhos abertos"> <img src="docs/images/asking.png" width="240" alt="Pensando com a IA: IA no canto e olhos varrendo"></p>

Com o microfone ativo, uma pausa de cerca de 0,85 s encerra um pedido curto; depois de mais de um segundo de fala, a pausa precisa chegar a 1,4 s, para uma hesitação no meio da frase não virar duas falas. A transcrição é feita no Mac. Ele responde em voz, com o corpo acompanhando a fala e gestos que o próprio Claude escreve na hora, como código. A fala começa antes de a resposta terminar.

Não há texto na tela. O estado aparece no corpo e num sinal no canto superior esquerdo:

| Estado | Corpo | Canto |
| --- | --- | --- |
| Ouvindo | se vira para você, olhos um pouco mais abertos | ponto dourado pulsando |
| Pensando no Mac (transcrevendo, comando local) | olha para cima e para os lados | nada |
| Pensando com o Claude | a teia acende com sinais, gira mais rápido e brilha; os olhos varrem de um lado para o outro | "IA" pulsando |
| Falando | boca e corpo seguem o volume da voz | nada |

<img src="docs/images/internet.png" width="260" alt="Uma arara em partículas, com as próprias cores">

Durante a fala ele vira a foto do assunto da resposta: busca na internet, recorta o assunto e forma em partículas, e volta ao corpo quando termina de falar. Um assunto abstrato vira o objeto que o representa, como uma nuvem para a previsão de chuva. Se você pedir, ele fica naquela forma.

A troca não tem corte. Para virar outra coisa, ele fecha os olhos, e cada partícula leva o próprio brilho no voo, trocando pelo da figura só ao chegar; a figura se junta do centro para as bordas. Na volta, cada partícula assume o lugar do corpo mais perto de onde está, os olhos se formam primeiro, a teia se tece em volta e só então eles abrem.

**Busca na web.** Perguntas que dependem do que muda (notícia, clima, cotação, resultado) passam por uma busca no [Tavily](https://tavily.com). Uma chamada pequena ao Haiku decide se a fala precisa de busca, ao mesmo tempo em que a resposta começa; se precisar, o Mac busca, a resposta é refeita com o primeiro resultado e só ela é falada. Sem a chave do Tavily, nada muda. Guarde a chave no Keychain:

```bash
security add-generic-password -U -s anygoshi -a tavily -w
```

Com a ativação por palavra em branco, o microfone desliga após 10 segundos de silêncio (1 minuto, se ele perguntou quem você é ou foi atrás de algo que quer) e pode reabrir num reencontro. Se você silenciar pelo botão, ele permanece desligado até você religar.

Avisos (câmera bloqueada, sem conexão com o Claude, conversa nova) são falados numa frase fixa, sem chamar o Claude.

### Memória longa

Ele lembra de você entre os dias. Guarda fatos curtos sobre você, sobre a relação e sobre ele mesmo, que vão em toda conversa. Cada conversa, quando termina, vira um resumo de poucas frases; quando você fala de algo, os resumos que combinam voltam. As falas palavra por palavra são apagadas depois do resumo.

"Guarda que meu time é o Bahia" vira um fato na mesma hora. O ↺ começa uma conversa nova sem apagar a memória longa.

### Companhia

Ele sente sua falta: a saudade cresce com o tempo longe e com quão próximos vocês estão, e o corpo mostra isso. Quando ele te vê depois de 30 min longe, ao abrir ou quando você pede que ele olhe, ele se acende e fala primeiro.

**Quem é você.** Se ainda não tem um dono registrado, ele pergunta seu nome ao abrir. Você responde ("Meu nome é…" ou só o nome), ele pede que você olhe para ele por alguns segundos e guarda seu nome e seu rosto. Se o nome que ele ouviu difere em uma letra de um que já está na memória, vale o da memória. Se ouviu errado, corrija logo em seguida com "Não, é…". Se não quiser responder, diga "depois". Sem câmera, ele guarda só o nome e tenta o rosto na próxima abertura.

Depois disso, cada abertura é diferente:

| Quem ele vê | O que faz |
| --- | --- |
| Você | se acende e cumprimenta pelo nome, com mais saudade quanto maior a ausência |
| Outra pessoa | recua, estranha e pergunta quem é. O que ele sabe sobre você não deve ser contado, e a conversa não vira fato seu |
| Ninguém, por 8 s | olha em volta e chama por você |
| Um rosto que não dá para distinguir | pergunta se é você. "Sou eu" ensina mais um jeito de te ver, se o rosto for parecido |

Só você conta para a saudade e o reencontro. Ele também guarda desde quando conhece seu rosto e em quantos dias já te viu, e leva isso para a conversa. Tudo isso roda no Mac, sem chamar o Claude. O reconhecimento não serve como senha: uma foto sua pode enganá-lo.

### O que ele quer

Quando você conta algo da sua vida, ele pode sair da conversa querendo uma coisa: saber como terminou, testar um palpite, fazer algo com você. É uma vontade por vez, e ela dura até 5 dias. Se você ignora, ele insiste de outro jeito:

| Tentativa | O que faz | Espera antes da próxima |
| --- | --- | --- |
| 1 | pergunta | 3 h |
| 2 | dá um palpite, sem perguntar | 18 h |
| 3 | vira uma imagem do assunto e olha para você, sem falar | não tenta mais por conta própria |
| Carona | volta ao assunto quando você fala de algo próximo | 18 h |

A primeira tentativa pode vir logo depois do cumprimento, quando ele te reencontra. Fora isso, ele espera uma hora depois da conversa e só tenta com o seu rosto à vista, 3 minutos de silêncio e fora do pomodoro. Com o microfone desligado no botão, ou sem reconhecer seu rosto, resta a carona.

"Depois eu conto" adia para outro dia. "Não quero falar disso" encerra, e ele guarda que não deve insistir. No fim, realizada ou não, a vontade vira uma lembrança comum. Dores, doença, aperto de dinheiro e brigas não viram vontade.

### O que ele sabe fazer

Não precisa decorar comandos. Pergunte "o que você pode fazer?", "como eu guardo uma foto?" ou "você consegue…?", e ele responde com o que existe de verdade e com as palavras para pedir. Cada addon descreve o que faz (`can`, em `src/addons/`), e é dessa lista que o Claude responde.

**Quando a transcrição erra.** O Mac tenta entender o pedido primeiro, de graça. Se não reconhece, a frase vai para o Claude como uma conversa comum. Ele compara o som do que chegou com o que sabe fazer e com os nomes da galeria, e devolve o comando corrigido na própria resposta, sem outra chamada. O Mac então executa. Se duas leituras são possíveis, ele pergunta qual. Durante o foco do pomodoro e com "Só recursos locais", só vale o que o Mac entende.

### Hora e data

"Que horas são?" e "que dia é hoje?" são respondidos na hora pelo relógio do Mac, sem o Claude. Ao dizer as horas, ele vira o relógio por alguns segundos.

"Vira relógio" ou "mostra o relógio" deixam ele assim. Se vocês conversam, ele volta ao corpo para responder e depois vira relógio de novo. "Pode voltar" ou "tira o relógio" trazem o bichinho de volta. Com o microfone fechado pelo silêncio, toque no botão do microfone antes de pedir.

### Lembretes

<img src="docs/images/timer.png" width="240" alt="Lembrete próximo: tempo restante e o recado embaixo do bichinho">

| Diga | O que acontece |
| --- | --- |
| "me avisa em 15 minutos para tirar o bolo" | fala quando o tempo passar |
| "me lembra sexta às 10 de ligar para o banco" | fala no dia e na hora |
| "me lembra de comprar pão" | pergunta "Quando?" e espera a resposta |
| "quais são os lembretes?" | lista o que está marcado |
| "cancela o lembrete do banco", "cancela todos os lembretes" | cancela; se houver dúvida, pergunta qual |
| "reinicia o timer" | recomeça a última contagem |

Cabem vários ao mesmo tempo. Eles ficam no banco e sobrevivem ao fechar o app. Se a hora passou com o app ou a tela do tablet fechados, ele avisa quando a tela voltar: "Era para eu te lembrar às 10 da manhã: ligar para o banco". Ele sempre repete o dia e a hora que entendeu. Sem dizer manhã ou tarde, "às 8" é o próximo 8 que vem, e "amanhã às 3" é 3 da tarde. O que falta e o recado aparecem embaixo do corpo nas contagens e na última hora antes dos outros.

Ele ainda não repete lembretes ("todo dia às 8"). Tudo local, sem o Claude. Compromissos continuam na [Agenda](#agenda).

### Clima

<img src="docs/images/weather.png" width="240" alt="Nuvem com chuva em partículas">

"Vai chover?", "como está o clima?", "vai chover sábado à tarde?": ele diz a previsão de onde vocês estão e vira o céu dela (sol, lua, nuvem, chuva, tempestade, neve ou neblina). Vale para agora e para os próximos 7 dias, e para outra cidade se você disser o nome: "vai chover em Curitiba amanhã?".

**Localização.** Ele pergunta ao aparelho onde está. No tablet, o Chrome pede permissão na primeira vez. Se o tablet não souber ou negar, ou se a tela for a do Mac, quem responde é o Mac, que pede permissão em nome de "Anygoshi" (Ajustes › Privacidade e Segurança › Serviços de Localização). A posição é arredondada para cerca de 1 km, fica só na memória por 30 minutos e vai apenas para o [Open-Meteo](https://open-meteo.com), que é gratuito e não pede chave. O pedido direto não usa o Claude. "Só recursos locais" desliga a previsão.

### Pomodoro

<img src="docs/images/pomodoro.png" width="240" alt="Pomodoro: anel de partículas com o tempo, bichinho pequeno no meio">

"Pomodoro" abre: 25 min de foco (ou o tempo pedido), 5 de pausa e 15 de pausa longa a cada 4 tomates. O corpo encolhe e abre um anel de partículas: os pontos acesos são o tempo que falta, um ponto marca o fim e uma faísca dá a volta a cada minuto. Embaixo, o tempo e os quatro pontos do ciclo. Os tomates do dia ficam guardados.

Durante o foco ele não responde a nada e não chama o Claude; só ouve comandos do pomodoro. "Fecha o pomodoro" (ou encerra, termina, para) fecha. A transcrição pode errar uma letra em "pomodoro"; ele tolera.

### Agenda

"Marca dentista terça às três", "muda a reunião para as cinco", "tira o futebol da agenda": o Claude entende a data e o pedido, e o app grava no Calendário do Mac. Mudar move o evento existente em vez de criar outro; ele procura pelo título, no dia em que estava ou nos próximos 90 dias. Se não acha, ele diz. O calendário é o primeiro em que dá para escrever, ou o de `ANYGOSHI_CALENDAR`.

### Foto

<img src="docs/images/photo.png" width="260" alt="Foto do dono tirada pela câmera, formada em partículas">

"Tira uma foto minha" (ou "faz uma selfie", "bate um retrato", "me fotografa") tira uma foto pela câmera. O Claude vê a foto com o que você disse e responde, com uma piada leve quando cabe. A foto aparece em partículas enquanto ele fala, recortada na cabeça e nos ombros e com o contraste tirado do rosto, para os traços aparecerem mesmo contra a luz. O desenho não é o que ele usa para te reconhecer: disso só fica a assinatura numérica do rosto. Ela também vai para a galeria. A foto não fica no histórico da conversa, só o que ele disse sobre ela.

### Galeria

<img src="docs/images/paste.png" width="240" alt="Uma imagem colada formada em partículas">

Fotos guardadas por nome, já recortadas, para aparecerem na hora. O que está guardado aparece sem o Claude.
- **Guardar:** cole uma imagem (⌘V). Ele mostra e pergunta "Quem é?". A próxima fala é o nome ("é a Marta"). "Ninguém" ou "esquece" desistem. Perguntas e outros comandos não viram nome, e a imagem espera o nome por 3 minutos.
- **Mostrar:** "mostra foto da Marta", "mostra imagem de Marta" ou só "mostra a Marta". "Mostra minha foto" traz a sua.
- **Nome que não tem:** um nome com maiúscula que não está guardado ("mostra a Carla") vai para o Claude. Se for alguém público, ele busca a foto na internet, vira a pessoa e fica assim até a próxima conversa; se for alguém que ele não conhece, pede que você cole uma foto. Com "Só recursos locais", responde que não tem. Se for parecido com um nome guardado, ele mostra esse e diz o nome ("Achei: Marta"). Um pedido de coisa ("mostra um gato") vai para o Claude, que busca a imagem.
- **Listar:** "quem você conhece?" ou "de quem você tem foto?".

Nomes curtos precisam bater exato; nomes longos aceitam um pequeno erro de transcrição.

### Formas na tela

<p><img src="docs/images/clock.png" width="240" alt="O relógio em partículas"> <img src="docs/images/text.png" width="240" alt="Um texto colado em partículas"></p>

<img src="docs/images/anygoshi.gif" width="240" alt="O bichinho se transforma em relógio e texto">

**Cores.** O corpo, o relógio, os textos e o anel do pomodoro têm várias cores, que passeiam devagar pela tela. Os olhos ficam claros, para se destacarem. Fotos, imagens da web e o céu do clima aparecem com as próprias cores. "Fica azul" deixa o corpo todo de uma cor só, olhos também, e "volta ao normal" traz todas de volta.

Além do corpo, as partículas formam o relógio (Esc ou "vira relógio"), um texto colado (⌘V), a silhueta de uma imagem colada, com os tons dela, e um retrato com expressões (⇧⌘P). Sobre uma foto, a figura respira e se inclina na direção do cursor.

#### Controles

| Ação | Efeito |
| --- | --- |
| Falar | cada frase vira um turno |
| Colar texto (⌘V) | as partículas formam o texto |
| Colar imagem (⌘V) | forma a imagem e pergunta quem é (veja Galeria) |
| ⇧⌘P | mostra o retrato |
| Espaço | interrompe a fala ou avança a expressão do retrato em silêncio |
| ⌘, | abre ajustes, consumo e memória |
| Esc, ou "vira relógio" e "pode voltar" | alterna entre o relógio e o bichinho |
| Arrastar pela moldura ou pelo topo da tela | move a janela no Mac |
| Clicar e arrastar | faz carinho no bichinho ou empurra partículas de uma imagem |
| Botão do microfone | desliga e religa o microfone |
| Botão ↺ | conversa nova; a memória longa fica |
| Botão ‹› | modo dev: outra conversa, em que ele lê o próprio código e propõe mudanças |
| Arrastar a borda superior | move a janela |

Os botões só aparecem com o mouse sobre o aparelho.

#### Retrato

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


## Custo

O painel de ajustes mostra o uso do dia. O limite inicial é de **50 tentativas de chamada**, compartilhadas entre conversa, modo dev e memória. Ajuste para zero para bloquear novas chamadas. A contagem reinicia na virada do dia, pelo relógio local.

| Ação | Chamadas à API de mensagens do Claude |
| --- | --- |
| Cumprimentar, acompanhar o olhar, transcrever ou falar | 0 |
| Comando reconhecido por um addon local | 0 |
| Conversa comum ou pedido de foto | 1 por resposta |
| Conversa que precisou de busca na web | 2 por resposta, mais a decisão da busca, que soma tokens mas não conta no limite. O plano grátis do Tavily cobre cerca de mil buscas por mês |
| Modo dev | Até 4 por turno, incluindo as consultas a ferramentas |
| Resumir uma conversa | 1 por tentativa, inclusive ao retomar pendências |

A reserva acontece antes do envio. Uma falha também consome a vaga. O painel soma os tokens de entrada, saída, leitura e gravação de cache que a API informou. Chamadas variam de tamanho, então o limite não fixa um valor em dinheiro. Processos separados do Claude Code têm consumo próprio.

Quando não há cota ou o modo local está ativo, os resumos pendentes ficam no Mac até uma próxima abertura com acesso disponível. O aplicativo conserva as falas até concluir o resumo.

## Inspirações

O Anygoshi nasceu de uma pesquisa sobre o que faz uma máquina parecer viva. As fontes estão em [`study/`](study/), uma por arquivo, e a síntese em [`STUDY_MERCH.md`](STUDY_MERCH.md).
- **Cozmo e o robô Vector (Anki):** humor contínuo que muda os reflexos, piscadas em intervalo irregular, animações escolhidas por gatilho e por humor. Os números deles foram o ponto de partida dos olhos e do humor.
- **EMO (Living.ai):** um bichinho de mesa com vida própria no silêncio, que faz coisas sozinho e reage a quem chega.
- **Reachy Mini, Haru, IRIS:** o modelo decide a intenção e a emoção, e uma camada local executa o movimento. É o padrão que o Anygoshi segue, com o Mac fazendo tudo o que não precisa de entendimento.
- **GenEM e os gestos do Pepper:** o modelo escreve o código do movimento em vez de escolher de uma biblioteca fixa. É o lado em que o Anygoshi fica: o Claude escreve as animações.
- **Disney Research, olhar de robô:** o olhar que segue a pessoa com pequenos desvios e saltos, para não parecer fixo nem mecânico.
- **Generative Agents e memória afetiva (DAM-LLM):** memória em camadas, com lembrança por relevância, importância e quão recente é.
- **Princípios de animação:** respiração, antecipação e peso nas junções entre movimentos.

## Como funciona

A camada de entrada traduz eventos do desktop em métodos de ativação, toque e mira. Um dispositivo físico pode chamar os mesmos métodos com botões, sensores ou uma tela sensível ao toque. O comportamento do corpo é compartilhado. [Guia para adaptar novas entradas](AGENTS.md#desktop-e-dispositivo-físico-desde-o-início)

### Do conteúdo às partículas

1. **Composição** (`particles/composition.ts`): o conteúdo é pintado num canvas de 294×294. O canal alfa vira a forma. Texto usa Nunito; fotos são encaixadas e, se o assunto foi cortado pela borda da foto, a luz esmaece nesse lado.
2. **Recorte** (`particles/foreground.ts`): uma imagem com transparência já é a máscara. Uma foto opaca vai para o processo principal, que roda o [U²-Net](assets/models/README.md) (ONNX) num worker thread e devolve a máscara.
3. **Forma** (`particles/shape.ts`): um campo de distância (SDF) da máscara dá, para cada pixel, a profundidade dentro da forma e a normal. Com fotos, `photo-tone.ts` extrai o tom de cada pixel para que a densidade e o brilho das partículas reproduzam a imagem.
4. **Enxame** (`particles/swarm.ts`): cada partícula segue o contorno da forma, puxada para dentro pela SDF, com ruído simplex por cima. Em ciclos de 10–17 s cada uma sai da forma, vagueia e volta para outro ponto. Ao trocar de conteúdo, `matchTargets` divide o espaço recursivamente para que cada partícula viaje para um destino próximo. `separation.ts` impede aglomeração com um grid espacial.
5. **Presença** (`particles/presence.ts`): só em fotos, a figura respira e se inclina na direção do cursor.
6. **Desenho** (`particles/render.ts`): círculos com brilho e a cor da imagem ou do campo de cores (`particles/color.ts`), a 60 passos de simulação por segundo.

### Processos

```
main (src/main.ts)
 ├─ reply.ts               conversa com o Claude
 ├─ memory/                memória longa (SQLite)
 ├─ company/               saudade, reencontro e vontades
 ├─ addons/                lembretes, clima, relógio, pomodoro, galeria, agenda, foto
 ├─ location.ts            onde ele está: o tablet ou, na falta dele, o Mac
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

No tablet, o mesmo renderer roda no navegador. [`src/remote.ts`](src/remote.ts) serve a página em `127.0.0.1` e atende as chamadas da bridge pelos mesmos handlers da janela. [`src/remote-bridge.ts`](src/remote-bridge.ts) faz o papel do `preload.ts`: chamadas por `POST /invoke` e avisos do main por server-sent events. [`src/wire.ts`](src/wire.ts) leva os bytes (gravação, fala, fotos) sem perder o tipo.

### Voz

Um turno de conversa:

1. O renderer guarda um breve trecho antes da voz e envia um WAV mono de 16 kHz após a pausa.
2. O Silero VAD verifica se há fala. O Mac transcreve com SpeechAnalyzer em pt-BR ou com Whisper, conforme os ajustes. A palavra de ativação, se definida, é verificada aqui.
3. Os addons ouvem primeiro (`src/addons/`). Se um deles entende, ele responde localmente e o turno acaba ali.
4. Senão, o main pede a resposta ao Claude (`src/reply.ts`) com saída estruturada: a fala, a mudança de humor, e uma partitura de momentos presos às palavras, cada um com postura, olhar, forma (corpo, emoji ou imagem) e animações. Também vêm os campos dos addons (a agenda), o que guardar na memória e, quando a transcrição errou um pedido, o comando corrigido.
5. A síntese local pode começar quando o primeiro trecho da fala chega. O Kokoro usa o eSpeak NG para converter texto em fonemas e o ONNX Runtime para gerar a voz. O Pocket TTS roda em 127.0.0.1. A voz Luciana do Mac serve de alternativa.
6. A reprodução ajusta o ritmo ao humor. O volume move o corpo e as pausas do áudio ajudam a estimar quando apresentar cada gesto.

**Animações escritas pelo Claude.** Uma animação é um trecho de código que move pontos ou o corpo inteiro. Roda num worker sem DOM e sem rede (`renderer/animation-worker.ts`); código que dá erro ou demora é descartado. As junções entre animações são suavizadas por uma mola (`animation-blend.ts`), para o corpo ter peso. As animações que ele escreveu ficam guardadas e voltam como repertório.

**Transformação.** Durante a fala, as partículas podem deixar o corpo e formar outra coisa, e voltam ao corpo quando o áudio termina:
- **Emoji:** para ideias genéricas (um gato, chuva, uma lua). É desenhado com a fonte de emoji do Mac, e as partículas ficam com as cores dele.
- **Imagem:** para coisas específicas do mundo real (a Torre Eiffel, um Fusca, uma pessoa pública). O Claude dá a URL do artigo da Wikipédia, que ele acerta bem mais que URLs de imagem inventadas. O main baixa a foto principal do artigo em memória ([`src/image-fetch.ts`](src/image-fetch.ts): só HTTPS para hosts públicos, só tipos de imagem, até 10 MB, 8 s de limite). O renderer recorta o assunto com o U²-Net, o mesmo das fotos coladas. Se é o retrato de uma pessoa só, enquadra e ilumina o rosto como na sua foto. Quando o endereço não serve (uma lista de homônimos, por exemplo), ele procura na Wikipédia um artigo com aquele nome exato e, por último, no Openverse. Se a imagem falhar, entra o emoji de reserva da resposta; sem ele, o corpo.

O contexto segue algumas regras para limitar o consumo.
- O prompt fixo envia o catálogo de movimentos. O código da biblioteca e as conversas de demonstração ficam no Mac. O aplicativo solicita cache e registra o uso informado pela API.
- A cada 16 respostas normais ou 8 no modo dev, o histórico recomeça com trechos das duas últimas trocas. A renovação dispensa uma chamada de resumo. Dentro de cada bloco, o histórico cresce sem reescrever mensagens anteriores. Fotos saem antes de entrar no histórico.
- **Dados de cada turno na mensagem do usuário:** a data, a hora, o humor, a cor e o que a memória lembrou entram ali, depois do prefixo em cache.
- **Turno que falha não entra na memória.**

O modelo é `claude-haiku-5-5` com esforço baixo, para responder rápido e custar pouco. A chave fica só no processo principal.

### Memória longa, por dentro

Um SQLite em `~/Library/Application Support/anygoshi/memory.sqlite` (`src/memory/`), em três camadas:
- **Fatos:** frases curtas sobre você, sobre a relação e sobre ele mesmo. Vão em toda conversa.
- **Conversas resumidas:** uma conversa termina no ↺, depois de 30 min de silêncio ou quando o app fecha. Com cota disponível, o Claude recebe o diálogo e até 40 fatos recentes, escreve um resumo, atualiza os fatos e ajusta o humor de repouso. As falas palavra por palavra são apagadas depois do resumo. Uma conversa que o app fechou antes de resumir é resumida na próxima abertura.
- **Lembrança:** quando você fala de algo, a busca por palavras (FTS5) traz os resumos que combinam, pesando importância e quão recente é.

### Companhia, por dentro

A câmera só procura rostos (o detector do macOS, a poucos quadros por segundo; quando ele não acha ninguém, como contra a luz, o YuNet procura também, a cada quadro se alguém estava ali há pouco e uma vez por segundo com a sala vazia; no tablet, cujo navegador não tem detector, uma cópia de até 320 px vai pelo cabo e o Mac procura com o [YuNet](https://github.com/opencv/opencv_zoo/tree/main/models/face_detection_yunet), MIT, 230 KB, em `vendor/yunet/`); nenhuma imagem é guardada nem vai para o Claude, a não ser as fotos descritas acima. Para saber se é o dono, um recorte de 112 px, alinhado pelos olhos e pela boca, vira 128 números no [SFace](https://github.com/opencv/opencv_zoo/tree/main/models/face_recognition_sface) (Apache 2.0, 38,7 MB, baixado no primeiro build para `vendor/sface/`). O SQLite guarda só esses números do dono, nunca a foto, e nada de outras pessoas. A média de algumas comparações decide: a partir de 0,40 é o dono, abaixo de 0,28, sem nenhuma comparação acima de 0,40, é outra pessoa (virado de lado, o próprio dono pontua baixo), e no meio ele não afirma nada (`src/company/who.ts`). Com `DEBUG=1`, o terminal mostra cada semelhança, para calibrar. Um rosto com pelo menos 12% da largura do quadro conta como presença depois de 1,2 s. A saudade cresce com o tempo longe e com quão próximos vocês estão (`src/company/`), e o corpo mostra isso. Voltar depois de 30 min é um reencontro.

**A vontade** (`src/company/wants.ts`) nasce no resumo da conversa, já com a pergunta, o palpite, a imagem e as palavras que chegam perto dela. Por isso não custa chamada extra, e as tentativas não mudam conforme a reação à anterior. O Mac decide a hora. A resposta do Claude diz, em `remember`, se ela foi satisfeita (`got:`), adiada (`later:`) ou encerrada (`stop:`). O registro fica separado dos fatos (`company:want`), e o resumo recebe as últimas 12 para não repetir. A conversa agora se encerra sozinha após 30 min de silêncio, para a vontade estar pronta no reencontro.

### Addons, por dentro

Cada addon é uma pasta em `src/addons/` listada em `src/addons/index.ts`. Um addon pode entender palavras sozinho (`hear`), segurar a conversa (`holding`, como o pomodoro), pedir um campo na resposta do Claude e agir sobre ele (`reply`, `onReply`, como a agenda), falar quando algo acontece (`host.say`), guardar valores e arquivos (`host.load`, `host.save`, `host.folder`), receber algo da tela (`receive`, como a imagem colada) e desenhar seu estado (`src/renderer/addons/`). O contrato está em [`src/addons/addon.ts`](src/addons/addon.ts).

O formato da resposta do Claude tem um limite de tamanho; campos novos de addon devem ser texto simples ou listas de texto, sem enums nem objetos aninhados.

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
AGENTS.md        estrutura, premissas de desenvolvimento e onde cada coisa fica
assets/models/   U²-Net (u2netp.onnx) e licença
assets/icons/    ícones do app instalado no tablet
docs/images/     prints deste README
specs/           specs das mudanças maiores
study/           pesquisa de referências
scripts/build.mjs  esbuild do main e do renderer, cópia de assets, swiftc
src/
  main.ts  preload.ts  ipc.ts
  remote.ts  remote-bridge.ts  wire.ts
  reply.ts  prompt.md  dev-prompt.md  mood.ts  voice.ts  web-search.ts
  memory/  company/  addons/
  tts.ts  native-voice.ts  native/voice.swift
  segmenter.ts  segment-worker.ts  segmentation.ts  image-fetch.ts
  portrait-frames.ts
  renderer/
```

## Licenças

O U²-Net usa a licença Apache 2.0 e o Silero VAD usa a licença MIT. Veja [`assets/models/`](assets/models/README.md).
