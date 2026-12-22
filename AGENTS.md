# AGENTS.md

Guia para quem mexe no Anygoshi, gente ou agente. O [README](README.md) descreve o que o app faz; este arquivo descreve como o projeto está montado, as premissas de desenvolvimento e onde cada coisa deve ficar.

## Regra de manutenção

**Toda mudança que chega na `main` atualiza o README junto.** Funcionalidade nova, comando novo, comportamento mudado ou removido: a seção da funcionalidade no README muda no mesmo merge. Se a mudança aparece na tela, o print em `docs/images/` também é refeito.

## Estrutura

O app é Electron com dois processos. O processo principal tem acesso ao sistema (Claude, SQLite, arquivos, câmera e microfone via macOS, Calendário). O renderer desenha as partículas e não tem Node: tudo o que ele pede passa pela bridge tipada.

```
src/
  main.ts            processo principal: janela, turnos de voz, IPC
  triggers.ts        contrato de entrada para desktop e dispositivos físicos
  ipc.ts             contrato da bridge (canais e tipos); preload.ts só repassa
  remote.ts          serve o renderer a um navegador (tablet) com os mesmos handlers
  remote-bridge.ts   window.anygoshi no navegador, por HTTP; wire.ts leva os bytes
  reply.ts           conversa com o Claude: schema da resposta, histórico, cache
  web-search.ts      busca na web pelo Tavily e a chamada pequena que decide buscar
  prompt.md          personalidade e regras do corpo, em inglês, para o Claude
  dev-prompt.md      acréscimo do modo dev
  voice.ts           tipos compartilhados do turno (resposta, momentos, posturas)
  mood.ts            humor: dimensões, decaimento, humor de repouso
  memory/            memória longa em SQLite: store, resumo, lembrança, vida
  company/           saudade, reencontro, vontades e quem é o dono (lado do main)
  face.ts            assinatura de um rosto (SFace), no Mac
  face-finder.ts     acha rostos (YuNet) para um corpo cujo navegador não acha, como o tablet
  addons/            habilidades pedidas pelo dono, uma pasta cada
  tts.ts             voz local (Pocket TTS), com o say do macOS de reserva
  native-voice.ts    transcrição pelo helper Swift (native/voice.swift)
  location.ts        onde ele está: pergunta à tela (tablet) e depois ao Mac (native/where.swift)
  segment-worker.ts  recorte de fotos com U²-Net, fora da thread principal
  image-fetch.ts     baixa imagens da internet com limites de segurança
  renderer/
    index.ts         liga tudo no renderer
    input.ts         adaptador de entradas do desktop
    surface-input.ts estado de toque e mira, independente da origem
    display.ts       API única da tela: toda forma passa por aqui
    being.ts         o corpo: postura, olhos, reflexos, estados
    voice-control.ts microfone, turnos, fala, avisos
    camera.ts        rosto (posição) e fotos; photo-framing.ts prepara a foto
    animation-*.ts   worker que roda as animações escritas pelo Claude, e a mola das junções
    company/         quem está à vista, como ele recebe ao abrir, reencontro no corpo
    idle/            o que ele faz sozinho
    reactions/       reações ao que acontece (conversa, humor, presença, relógio), escolhidas pelo humor
    addons/          o lado de tela dos addons (anel do pomodoro, galeria)
    particles/       composição, recorte, forma, enxame, desenho
specs/               specs numeradas (modelo em 000-*)
study/  STUDY_MERCH.md   pesquisa de referências (robôs e assistentes)
.agents/skills/      skills de spec e grilling
docs/images/         prints do README
scripts/build.mjs    build (esbuild, assets, swiftc, download do Pocket TTS)
```

Fora do git: `dist/`, `vendor/`, `node_modules/`, bancos e logs (veja `.gitignore`). Os dados do usuário ficam em `~/Library/Application Support/anygoshi/`: `memory.sqlite`, `addons/<nome>/` e `portraits/`.

## Onde cada coisa fica

| Coisa nova | Onde |
| --- | --- |
| Uma habilidade (comando, lembrete, integração) | uma pasta em `src/addons/<nome>/`, listada em `src/addons/index.ts`. Nada mais muda |
| O que um addon sabe fazer e as palavras para pedir | `can` do addon, em inglês. O Claude usa para responder "o que você pode fazer?" e para corrigir pedidos mal transcritos (`command`) |
| O desenho do estado de um addon | `src/renderer/addons/<nome>-view.ts` |
| Um comando que não precisa entender linguagem | `hear()` do addon, com regex e `hasWord` de `src/addons/words.ts` |
| Algo que só o Claude entende (datas, intenção) | um campo `reply` do addon, de texto simples, e `onReply` para agir |
| Um canal entre main e renderer | `channels` e `AnygoshiBridge` em `src/ipc.ts`, `preload.ts`, e o handler em `main.ts`, validando cada argumento |
| Um momento dito em palavras ("sexta às 10") | `src/addons/when.ts` |
| Uma forma na tela | um método em `display.ts`; nada mais mexe no enxame direto |
| Um reflexo ou estado do corpo | `being.ts` (posturas por estado em `activityShifts`) |
| Algo que ele faz parado | `src/renderer/idle/actions/` |
| Uma reação a algo que aconteceu | um gatilho em `src/renderer/reactions/reaction.ts`, a reação no arquivo da categoria, e quem percebe o evento chama `display.react()` |
| Algo que ele lembra | `src/memory/`: fato, resumo ou valor (`life.value` / `setValue`) |
| Algo que ele quer do dono, e como insiste | `src/company/wants.ts`; nasce em `src/memory/consolidate.ts` |
| Personalidade e regras para o Claude | `src/prompt.md` |
| Uma ideia maior antes de implementar | uma spec em `specs/` |

## Premissas de desenvolvimento

### Desktop e dispositivo físico desde o início

Presuma sempre que o Anygoshi pode rodar tanto no desktop quanto em um dispositivo físico. Ao criar ou alterar uma funcionalidade, mantenha o comportamento reutilizável nos dois ambientes. Electron, DOM e APIs de sensores ficam nos adaptadores de plataforma. Estado, decisões e reações do bichinho ficam nos módulos que implementam o comportamento.

Todo gatilho deve chamar um método explícito. Isso vale para ativação, desativação, toque, movimento, sacudida, bússola, voz, presença e temporizadores. Um listener de janela, mouse ou sensor trata o evento da plataforma, converte os dados para o contrato e chama o método. A mesma ação deve poder ser chamada por outro adaptador ou por um teste sem fabricar eventos do desktop.

Use o contrato em [\`src/triggers.ts\`](src/triggers.ts) para ativação e entradas da superfície. O desktop liga foco e visibilidade a \`activate()\` e \`deactivate()\`. Um botão ou evento de energia de um dispositivo pode chamar os mesmos métodos. O desktop converte o mouse em \`beginTouch()\`, \`moveTouch()\` e \`endTouch()\`. Uma tela sensível ao toque pode entregar as mesmas coordenadas lógicas. A câmera é um adaptador. Seu ciclo de vida responde à ativação e à preferência do usuário.

Quando implementar um comportamento de sacudida, orientação ou direção, declare o método e documente o significado e a unidade dos dados que ele recebe. O adaptador converte a leitura do acelerômetro ou da bússola para esse contrato. A reação fica em um método do corpo ou do módulo responsável, com uma única implementação compartilhada.

### Comportamento dinâmico, sem casos listados

O comportamento do Anygoshi é gerado pelo Claude. Nunca liste exemplos de pedidos, formas, lugares ou frases de teste em prompts, descrições de ferramentas ou código que vai para o Claude. Dê o mecanismo (um valor de postura, `hold`, `release`, uma ferramenta) e uma regra geral; o Claude decide o resto. Antes de fechar uma mudança de prompt, procure exemplos concretos e as palavras de teste recentes, e troque por texto geral. Teste com frases diferentes das que o dono usou.

A exceção são os comandos locais: neles, as palavras que disparam o comando são o próprio mecanismo.

### O Claude decide o quê, o Mac decide o como

É o padrão dos robôs de companhia estudados em `study/`: o modelo escolhe a intenção, a emoção e a ação; uma camada local executa. No Anygoshi, o Claude também escreve o código do movimento, que roda isolado num worker. RAG só aparece para memória, nunca para gestos.

### Local primeiro, porque é um laboratório sem dinheiro

- O que não precisa de entendimento roda no Mac, de graça: transcrição, voz, comandos de addon, reflexos, avisos.
- Comandos são determinísticos: um addon entende as palavras e responde com uma frase fixa. Só vai para o Claude o que exige entendimento.
- O modelo é o Haiku 5.5. Nada de chamada extra ao Claude quando a resposta normal pode carregar o dado (um campo a mais no schema).
- A câmera fica ligada enquanto a janela está ativa e a opção Câmera do painel permite. Procurar e reconhecer rostos roda no Mac, sem chamar o Claude.
- Foto vai para o Claude uma vez e sai do histórico. O microfone fecha sozinho no silêncio.
- Antes de algo que gasta, pense no custo por fala e diga.

### Modular

Cada funcionalidade é um módulo com um contrato pequeno. Addons não se conhecem; o registro em `addons/index.ts` é o único ponto em comum. Código de tela de um addon fica no renderer, o resto no main.

### Limites da API do Claude

- **Tamanho do schema da resposta.** A API compila o schema numa gramática com limite. Passou do limite, toda resposta falha (`The compiled grammar is too large`). Campos novos: texto simples. Uma lista de texto a mais já passou do limite em 21/12/2026. Nada de enum nem objeto aninhado novo.
- **Histórico só cresce.** O raciocínio do Claude fica preso ao que veio antes dele; reescrever uma mensagem antiga faz a próxima chamada falhar. Para tirar algo (a foto), troque antes de entrar no histórico e tire os blocos de raciocínio daquela resposta.
- **Prompt de sistema fixo** para o cache; dados do turno vão na mensagem do usuário.

### Pessoas e privacidade

- A chave da API fica no Keychain (`security add-generic-password -U -s anygoshi -a anthropic -w`). Nunca em arquivo, log ou commit.
- Memória, fotos e galeria nunca são versionadas.
- Do rosto do dono só fica a assinatura numérica, no SQLite. O rosto de outras pessoas é comparado e descartado.
- Nas instruções ao Claude, ninguém é "he" ou "she" sem ter dito: use o nome, "the owner" ou "they".
- Testes que chamam a API usam nomes fictícios, nunca os do dono.
- Teste de agenda não escreve no Calendário real.
- Nenhuma foto do dono sai do Mac fora da chamada ao Claude, e nenhum print com o rosto dele vai para o repositório sem ele autorizar (o da seção Foto do README foi autorizado).

### Personalidade antes de pedido

As melhorias seguem o que a pesquisa diz que mais importa para parecer vivo (olhos, humor persistente, corpo que acompanha a voz, iniciativa), não a ordem em que foram pedidas. Números de referência (o robô Vector, o Cozmo) são ponto de partida; calibre no Anygoshi.

### Design

- Tudo é partícula sobre preto. Uma imagem empresta as próprias cores; o resto usa o campo de cores de `particles/color.ts`, ou a cor única que o dono pediu. Os olhos ficam claros. Nada de emoji, ícone ou elemento que não pertença ao bichinho.
- Sem texto na tela: estado aparece no corpo e no sinal do canto; avisos são falados.
- Botões só aparecem com o mouse sobre o aparelho.
- Quando algo precisa de espaço (o pomodoro), o corpo encolhe e a interface abre; a interface também é feita de partículas.
- Pense como designer: o que importa ao olhar de relance, e se muda com o tempo.

### Idioma

- Fala do Anygoshi, frases locais e README: português do Brasil.
- Código, comentários, prompts e commits: inglês.
- Comentários explicam o porquê, não repetem o código.

## Rodar e testar

- `npm start` (ou `./start.sh`) faz o typecheck, o build e abre o app. `npx tsc --noEmit -p .` só checa tipos; `node scripts/build.mjs` só faz o build.
- **Não faça build com o app aberto:** o build recria `dist/` e o helper de transcrição some por um instante; o turno que cair nisso falha. Feche, faça o build e abra de novo.
- O dono usa o app sem `DEBUG`: `./node_modules/electron/dist/Electron.app/Contents/MacOS/Electron .`.
- `ANYGOSHI_TEST_QUESTIONS="a|b"` troca a transcrição das próximas falas; com `--remote-debugging-port=9333`, dá para chamar `window.anygoshi.*` e tirar prints pelo protocolo do Chrome.
- Lógica do main (addons, schema, memória) testa fora do Electron: um script com esbuild (`--loader:.md=text --loader:.applescript=text`) e `node`, com banco descartável.
- Dado de teste que caiu no banco real (galeria, fatos) é apagado depois.

## Git

- Commit só quando o dono pedir. Push só quando ele pedir.
- Nunca versione segredos, bancos, fotos ou `vendor/`.
- Merge na `main` leva o README atualizado (veja a regra no topo).
