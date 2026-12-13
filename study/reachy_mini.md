# Reachy Mini Conversation App: notas técnicas de pesquisa

Fonte principal: repositório `pollen-robotics/reachy_mini_conversation_app` (branch `main`, lido em 2026-12-13), mais o SDK `pollen-robotics/reachy_mini`, a biblioteca `reachy_mini_dances_library`, o dataset de emoções no Hugging Face e o artigo do Google sobre Gemini Live.

Árvore de arquivos usada para descobrir os arquivos:
https://api.github.com/repos/pollen-robotics/reachy_mini_conversation_app/git/trees/main?recursive=1
https://api.github.com/repos/pollen-robotics/reachy_mini/git/trees/main?recursive=1

Observação importante sobre a versão: o código atual **mudou de lugar** a parte de movimento reativo à fala. Nas versões antigas (é o que o artigo do Google descreve), o `HeadWobbler` e os "secondary offsets" (wobble + face tracking) moravam dentro do app, no `MovementManager`. Na `main` atual, o `moves.py` do app só lida com movimentos primários; o wobble foi portado para o SDK (`reachy_mini/motion/speech_tapper.py` e `head_wobbler.py`) e a composição final acontece no **daemon**, antes da cinemática inversa. O face tracking também virou responsabilidade do daemon (`start_head_tracking(weight)`). O docstring do `speech_tapper.py` diz explicitamente que ele foi "portado do reachy_mini_conversation_app".

---

## 1. Visão geral da arquitetura

Diagrama do repositório (mermaid), resumido:

- Usuário → (stream de áudio) → camada de UI (Web UI / console) → (stream de áudio) → backend realtime (áudio + tool calls + visão).
- Backend → stream de áudio → controle de movimento ("Audio Sync").
- Backend → tool calls → camada de ferramentas (built-in + externas + MCP Tool Spaces).
- Profile selecionado (`profile.md` + acesso a ferramentas local à instância) → define as ferramentas habilitadas.
- Ferramentas → pedidos de movimento → controle de movimento → comandos → `reachy_mini` (biblioteca de controle).
- `reachy_mini` → frames de câmera → ferramentas; ferramentas → imagem para análise → backend; ferramentas → resultados → backend.

https://raw.githubusercontent.com/pollen-robotics/reachy_mini_conversation_app/main/docs/scheme.mmd
https://raw.githubusercontent.com/pollen-robotics/reachy_mini_conversation_app/main/README.md

Pontos da README:

- Conversa de áudio de baixa latência pelo backend realtime do Hugging Face (servidor embutido "deployed" ou endpoint local `speech-to-speech`, via `HF_REALTIME_CONNECTION_MODE` = `deployed`|`local` e `HF_REALTIME_WS_URL`, ex. `ws://127.0.0.1:8765/v1/realtime`). O protocolo é compatível com o da OpenAI Realtime (eventos `response.output_audio.delta`, `input_audio_buffer.speech_started` etc.; o handler usa o SDK `openai` com `AsyncOpenAI`).
- Visão: feita pelo próprio backend realtime quando a ferramenta `camera` é usada.
- "Sistema de movimento em camadas": enfileira movimentos primários (danças, emoções, poses goto, respiração) enquanto mistura o wobble reativo à fala.
- Ferramentas assíncronas (movimento, câmera, MCP Tool Spaces). Web UI opcional com `--ui` em `http://127.0.0.1:7860/`.
- Flags: `--no-camera`, `--ui`, `--robot-name`, `--debug`.
- Variáveis relevantes: `REALTIME_TRANSCRIPTION_LANGUAGE` (default `auto`), `LOCAL_VAD_ENABLED` (default true), `LOCAL_BARGE_IN_ENABLED` (default true), `GESTURES_ENABLED` (default true), `GESTURES_LEVEL` (default `when_sure`), `REACHY_MINI_APP_TIMEOUT_MINUTES` (default 1440 = um dia; 0 desliga; depois disso o robô vai dormir e o app para), `REACHY_MINI_INSTANCE_PATH`, `REACHY_MINI_MEMORY_ENABLED` (default true), `REACHY_MINI_CAMERA_ENABLED` (default true). O que se muda na UI vai para `settings.json` na instância e vence o env.

Fluxo de controle segundo o SDK (skill "ai-integration"): o LLM nunca controla motores diretamente. "LLM decide → tool call (ex. `dance`) → enfileira move → o loop de controle executa suavemente". Isso isola a latência do LLM da suavidade do movimento e evita condições de corrida.

https://raw.githubusercontent.com/pollen-robotics/reachy_mini/main/skills/ai-integration.md

### 1.1 Hardware (contexto para os números)

Do `AGENTS.md` do SDK:

- Cabeça: 6 DoF (x, y, z, roll, pitch, yaw) via plataforma de Stewart (`stewart_1-6`).
- Corpo: rotação no eixo vertical (`body_rotation`, "body_yaw").
- Antenas: 2 motores (`right_antenna`, `left_antenna`), PID com P baixo, semi-passivas, usáveis como botões físicos.
- Limites de segurança: pitch/roll da cabeça [-40, +40]°; yaw da cabeça [-180, +180]°; body yaw [-160, +160]°; diferença yaw cabeça-corpo no máximo 65°. O SDK faz clamp automaticamente.
- Variantes: Lite (USB, compute do laptop) e Wireless (CM4 a bordo, compute limitado). O app é otimizado pensando no CM4 (vários comentários sobre o GIL travando áudio no robô).

https://raw.githubusercontent.com/pollen-robotics/reachy_mini/main/AGENTS.md

---

## 2. Arquitetura de movimento em camadas

### 2.1 Filosofia do SDK: `goto_target` vs `set_target`

- `goto_target()`: interpolação suave por uma duração, é o padrão para gestos, coreografia e transições. Métodos de interpolação: `linear` (velocidade constante), `minjerk` (natural, default), `ease_in_out`, `cartoon` (exagerado, "bouncy"). Durante um goto o robô **não reage** a estímulos externos, ele se compromete com o movimento. AGENTS.md recomenda goto para gestos de pelo menos 0,5 s.
- `set_target()`: imediato, sem interpolação; exige um loop de controle a 50–100 Hz, **um único lugar no código** chamando `set_target`, e continuar mandando alvos mesmo "parado".
- Antipadrão documentado: vários callbacks chamando `set_target` (um no face tracking, um no botão, um no idle). Padrão correto: um loop que computa `compute_final_pose()` combinando tudo; os callbacks só atualizam variáveis de alvo.
- Tabela de frequência: 100 Hz para tracking/jogos, 50 Hz para a maioria dos apps interativos, 30 Hz é o mínimo para movimento suave, abaixo de 30 Hz "pode parecer travado".
- "Continuous targets maintain illusion of life": mesmo em idle, continuar mandando poses.
- Exemplo de respiração no skill (não é o que o app usa): offset de pitch `2.0 * sin(2π * 0.2 * t)`, ou seja 0,2 Hz e 2° de amplitude.
- O skill cita explicitamente o `moves.py` do conversation app como implementação de referência: movimentos primários (emoções, danças, goto, respiração) mutuamente exclusivos e sequenciais; movimentos secundários (face tracking, sincronia com fala) como offsets aditivos; "pose fusion"; tempo por `time.monotonic()` para não sofrer com saltos de relógio (NTP, sleep/wake); thread dedicada dona da saída; outras threads falam por filas.

https://raw.githubusercontent.com/pollen-robotics/reachy_mini/main/skills/motion-philosophy.md
https://raw.githubusercontent.com/pollen-robotics/reachy_mini/main/skills/control-loops.md

### 2.2 `MovementManager` (camada primária, no app)

Arquivo: `src/reachy_mini_conversation_app/moves.py`
https://raw.githubusercontent.com/pollen-robotics/reachy_mini_conversation_app/main/src/reachy_mini_conversation_app/moves.py

**Taxa do loop.** `CONTROL_LOOP_FREQUENCY_HZ = 60.0`. Os docstrings ainda falam em "~100 Hz" (resíduo de versão antiga), mas a constante é 60 Hz; o artigo do Google também diz 60 Hz. `target_period = 1/60`. O sleep é adaptativo: `sleep_time = max(0, target_period - tempo_de_computação)`. Há estatística de frequência (média online de Welford, variância, mínimo, último valor, "potential_freq" = 1/tempo de computação) logada a cada `target_frequency * 2` iterações (ou seja, a cada ~2 s).

**Tipos e unidades.** `FullBodyPose = (head_pose 4x4, (antena_dir, antena_esq), body_yaw)`. Antenas e `body_yaw` em radianos.

**Pose de descanso.** `REST_ANTENNAS = (-0.1745, 0.1745)`, ~10° de abertura, "para reduzir tremor". Cabeça neutra = `create_head_pose(0,0,0,0,0,0)`.

**Modelo de threads.** Uma worker thread é dona de todo o estado em tempo real e é o único lugar que chama `set_target`. As outras threads mandam comandos por uma `Queue` (`_command_queue`) com tuplas `(nome, payload)`. Comandos: `queue_move`, `play_gesture`, `cancel_gesture`, `clear_queue`, `set_moving_state`, `mark_activity`, `set_listening`, `set_head_tracking`, `set_speaking`. Estado compartilhado de leitura (última atividade, escutando) é publicado sob lock (`_publish_shared_state`) para `is_idle()`.

**Ordem de cada tick (`working_loop`):**

1. Atualiza estatísticas de frequência.
2. `_poll_signals`: drena a fila de comandos sem bloquear.
3. `_update_primary_motion`: `_manage_move_queue`, depois `_manage_breathing`, depois `_manage_listening_settle`.
4. `_get_primary_pose`: avalia o move atual em `t = agora - move_start_time`.
5. `_calculate_blended_antennas`: aplica congelamento/descongelamento das antenas por escuta.
6. `_issue_control_command`: **um único** `set_target(head, antennas, body_yaw)`. Erros são logados com rate-limit de 1 s (`_set_target_err_interval = 1.0`), contando repetições suprimidas.
7. Sleep adaptativo, publica estado compartilhado e snapshot de frequência.

**Fila de movimentos primários.** `move_queue: deque[Move]`. Um `Move` (do SDK) tem `duration` e `evaluate(t) -> (head 4x4 | None, antennas | None, body_yaw | None)`. Valores `None` viram neutros (cabeça neutra, antenas `(-0.1745, 0.1745)`, yaw 0). A fila é estritamente sequencial: o próximo só começa quando o atual termina (`t >= duration`), ou quando o atual é um `SettleMove` e chegou algo na fila (o settle cede na hora).

**Blend entre movimentos primários.** `MOVE_BLEND_SECONDS = 0.6`. Ao iniciar um novo move (que não seja `BreathingMove` nem `SettleMove`), guarda a última pose primária e, durante os primeiros 0,6 s, mistura `última_pose → pose_do_move(t)` com progresso `t/0.6` passado por **minimum-jerk** (`p³(10 − 15p + 6p²)`). A cabeça usa `linear_pose_interpolation` (interpola translação e rotação da matriz 4x4), antenas e yaw interpolam linearmente com o mesmo fator suavizado. Quando não há move ativo, reaproveita a última pose primária para não dar salto.

**Prioridade da respiração.** Se a respiração está tocando e chega qualquer coisa na fila, a respiração é interrompida imediatamente (`current_move = None`) e o novo move começa (com blend de 0,6 s). Qualquer move não-respiração limpa a flag `_breathing_active`.

**`clear_queue`** (usado por `stop_dance`, `stop_emotion`, `sweep_look`, `stop()`): esvazia a fila, mata o move atual, zera a flag de respiração.

**`set_moving_state(duration)`**: hook legado; hoje só marca atividade (a duração é validada mas ignorada).

**`stop(reset_to_neutral=True)`**: limpa fila, para a thread, desliga tracking e faz `goto_target` para neutro em 2,0 s (cabeça neutra, antenas `[-0.1745, 0.1745]`, yaw 0).

**`get_status()`**: tamanho da fila, escutando, respirando, última pose comandada, estatísticas de frequência.

### 2.3 Respiração (idle de baixo nível)

Classe `BreathingMove` em `moves.py`.

- Disparo: em `_manage_breathing`, se não há move atual, fila vazia, não está escutando, e não está respirando, e `agora - last_activity_time >= idle_inactivity_delay`, onde **`idle_inactivity_delay = 0.3` s**. Ou seja: 300 ms sem atividade e o robô começa a respirar. Lê a pose atual real do robô (`get_current_joint_positions`, `get_current_head_pose`, que não fazem I/O síncrono) como ponto de partida.
- `duration = inf` (nunca termina sozinha; só é interrompida por outro move).
- Fase 1 (`interpolation_duration = 1.0` s): interpolação linear da pose atual para a neutra (cabeça por `linear_pose_interpolation`, antenas lineares para `[-0.1745, 0.1745]`).
- Fase 2 (contínua), com `bt = t - 1.0`:
  - Cabeça: só translação em z, `z = 0.005 * sin(2π * 0.1 * bt)`. **5 mm de amplitude, 0,1 Hz = 6 respirações por minuto.** Sem rotação.
  - Antenas: `sway = deg2rad(15) * sin(2π * 0.5 * bt)`, antenas em **sentidos opostos** `[sway, -sway]`. 15° de amplitude a 0,5 Hz (mais rápido que a respiração).
  - Body yaw 0.
- Note que na fase 2 as antenas oscilam em torno de 0, não em torno da abertura de repouso de ±10°.

### 2.4 Escuta: congelamento das antenas e `SettleMove`

`set_listening(True/False)` é chamado pelo handler realtime quando o VAD local (Silero) **ou** o VAD do servidor detecta o usuário falando (`listening = local_speech or server_speech`).

- Ao entrar em escuta: congela as antenas no último valor comandado (`_listening_antennas`), zera o blend, marca atividade. Enquanto escuta, a respiração é suprimida (a condição de disparo exige `not _is_listening`) e `is_idle()` retorna False.
- Ao sair: `_antenna_blend_duration = 0.4` s. O blend de descongelamento é linear no tempo: `blend += dt / 0.4`, antenas = `congelada*(1−blend) + alvo*blend`. Ao chegar a 1, a pose "congelada" é atualizada para o alvo.
- `SettleMove`: se estiver escutando e nada estiver tocando nem na fila, e a última pose comandada estiver longe do repouso, cria um movimento que desliza lentamente de volta ao repouso, para que os motores fiquem quietos perto dos microfones. Durante o settle, as antenas congeladas acompanham o alvo do settle.
  - Velocidades médias: `SETTLE_HEAD_DEG_PER_S = 8.0`, `SETTLE_HEAD_MM_PER_S = 10.0`, `SETTLE_ANTENNA_DEG_PER_S = 45.0`, `SETTLE_BODY_DEG_PER_S = 10.0`. O comentário diz que o perfil minimum-jerk tem pico de cerca de 2× a média.
  - Duração = max(ângulo_cabeça/8, deslocamento_mm/10, desvio_antena/45, yaw_corpo/10), com clamp em `[SETTLE_MIN_SECONDS=1.0, SETTLE_MAX_SECONDS=4.0]`.
  - Ângulo da cabeça calculado do traço da matriz de rotação: `acos((tr(R) − 1)/2)`.
  - Já está "em repouso" (duração 0, nada a fazer) se cabeça < 1°, translação < 1 mm, antenas < 2° do repouso e corpo < 1°.
  - Interpolação com minimum-jerk em todos os canais.

### 2.5 Fala: pausa do head tracking e âncora

`set_speaking(True/False)` é chamado em `response.created` (True) e em `response.output_audio.done`, `response.done` e interrupção (False).

- Só tem efeito com head tracking ligado.
- Ao começar a falar, **se um rosto já está travado** (`get_tracked_face(wait=False).detected`), captura a pose atual da cabeça como `_track_anchor` e pede ao daemon `start_head_tracking(weight=0.0)` (pausa a detecção sem desmontar o tracker). Se não há rosto, não pausa, para não bloquear a aquisição durante a fala.
- Ao parar de falar: limpa a âncora e volta `weight=1.0`.
- Com âncora ativa, em `_get_primary_pose`: sem move → cabeça fica na âncora; move do tipo `EmotionQueueMove` (inclui gestos) → a pose da emoção é composta **sobre** a âncora (`compose_world_offset(anchor, pose)`), ou seja, a emoção acontece "olhando para o usuário"; danças → tocam a partir do neutro (a âncora não é aplicada).

### 2.6 Camada de fala (wobble): SDK + daemon

Arquivos:
https://raw.githubusercontent.com/pollen-robotics/reachy_mini/main/src/reachy_mini/motion/speech_tapper.py
https://raw.githubusercontent.com/pollen-robotics/reachy_mini/main/src/reachy_mini/motion/head_wobbler.py
https://raw.githubusercontent.com/pollen-robotics/reachy_mini/main/src/reachy_mini/media/audio_gstreamer.py
https://raw.githubusercontent.com/pollen-robotics/reachy_mini/main/src/reachy_mini/media/audio_base.py
https://raw.githubusercontent.com/pollen-robotics/reachy_mini/main/src/reachy_mini/reachy_mini.py
https://raw.githubusercontent.com/pollen-robotics/reachy_mini/main/src/reachy_mini/daemon/backend/abstract.py
https://raw.githubusercontent.com/pollen-robotics/reachy_mini_conversation_app/main/src/reachy_mini_conversation_app/main.py

**Ativação.** No `main.py` do app, logo após `movement_manager.start()`, chama-se `robot.enable_wobbling()`. Comentário: o movimento reativo ao áudio é feito pelo wobbler do daemon, que intercepta o pipeline de mídia em `push_audio_sample`; o console empurra o áudio do assistente por esse pipeline. Antes de dormir (`go_to_sleep`) e no shutdown, `robot.disable_wobbling()`.

`ReachyMini.enable_wobbling()`:
- Backend LOCAL: o wobble roda do lado do SDK; cada offset é mandado por WebSocket como `SetSpeechOffsetsCmd(offsets=[...])` (best effort, ignora `ConnectionError`).
- Para todos os backends, manda `SetWobblingCmd(enabled=True)` ao daemon, para que sons tocados pelo próprio daemon (wake-up, sleep) e áudio WebRTC recebido também mexam a cabeça.
- `disable_wobbling()` desliga os dois e zera os offsets.

**Tap do áudio (GStreamer).** O sink de áudio é um `Gst.Bin` com um `tee` que divide o áudio entre o alto-falante e o wobbler. Cada ramo tem seu próprio `audioconvert` + `audioresample`. O ramo do wobbler termina em um `appsink` com caps `audio/x-raw, format=F32LE, channels=1, rate=16000` (mono forçado), `drop=True`, `max-buffers=5`, `sync=True`, `emit-signals=True`. Com `sync=True`, o callback `new-sample` dispara no PTS do buffer no relógio do pipeline, ou seja, **quando o áudio está sendo tocado agora**; então `feed(pcm, time.monotonic_ns())` usa "agora" como instante de playback. O EQ do alto-falante (`equalizer-10bands`, calibrado para a carcaça da cabeça) é inserido **depois** do tee, só no ramo do alto-falante: a cabeça é movida pelo sinal não corrigido. Em EOS o wobbler é parado; em play/stop/reset do pipeline o wobbler recebe start/stop/reset.

**DSP: `SwayRollRT` (speech_tapper.py).** Todas as constantes:

| Constante | Valor | Significado |
|---|---|---|
| `FRAME_MS` | 20 | janela de análise de RMS |
| `HOP_MS` | 50 | passo; uma saída a cada 50 ms (20 Hz) |
| `SWAY_MASTER` | 1.5 | ganho global |
| `SENS_DB_OFFSET` | +4.0 | sensibilidade somada ao dB |
| `VAD_DB_ON` | -35.0 | limiar de "voz ligada" |
| `VAD_DB_OFF` | -45.0 | limiar de "voz desligada" (histerese de 10 dB) |
| `VAD_ATTACK_MS` | 40 | ataque do VAD |
| `VAD_RELEASE_MS` | 250 | release do VAD |
| `ENV_FOLLOW_GAIN` | 0.65 | ganho do seguidor de envelope (filtro de 1 polo) |
| `SWAY_F_PITCH` / `SWAY_A_PITCH_DEG` | 2.2 Hz / 4.5° | |
| `SWAY_F_YAW` / `SWAY_A_YAW_DEG` | 0.6 Hz / 7.5° | |
| `SWAY_F_ROLL` / `SWAY_A_ROLL_DEG` | 1.3 Hz / 2.25° | |
| `SWAY_F_X` / `SWAY_A_X_MM` | 0.35 Hz / 4.5 mm | |
| `SWAY_F_Y` / `SWAY_A_Y_MM` | 0.45 Hz / 3.75 mm | |
| `SWAY_F_Z` / `SWAY_A_Z_MM` | 0.25 Hz / 2.25 mm | |
| `SWAY_DB_LOW` | -46.0 | piso do mapeamento de loudness |
| `SWAY_DB_HIGH` | -18.0 | teto do mapeamento |
| `LOUDNESS_GAMMA` | 0.9 | curva de loudness |
| `SWAY_ATTACK_MS` | 50 | ataque do envelope de sway |
| `SWAY_RELEASE_MS` | 250 | release do envelope de sway |

Constantes derivadas (em hops): `ATTACK_FR = max(1, int(40/50)) = 1`; `RELEASE_FR = int(250/50) = 5`; `SWAY_ATTACK_FR = max(1, int(50/50)) = 1`; `SWAY_RELEASE_FR = 5`. Em tempo: o VAD liga após 1 hop (50 ms) acima de -35 dB e desliga após 5 hops (250 ms) consecutivos abaixo de -45 dB.

Algoritmo por hop (a 16 kHz: hop = 800 amostras, frame = 320 amostras):

1. Acumula PCM em `carry`; enquanto houver ≥ 800 amostras, corta um hop.
2. A janela de análise são as **últimas 320 amostras** do hop (com HOP > FRAME, só o final do hop é analisado; o código mantém a concatenação para uma futura configuração com janelas sobrepostas). Guardar só um array float32 de 320 amostras foi uma otimização para o CM4 (antes era um deque de 10 s de floats Python).
3. `db = 20*log10(sqrt(mean(x²) + 1e-12) + 1e-12)` (RMS em dBFS).
4. VAD com histerese + contadores: `db >= -35` incrementa `vad_above` e zera `vad_below`; liga se `vad_above >= ATTACK_FR`. `db <= -45` incrementa `vad_below`, zera `vad_above`; desliga se `vad_below >= RELEASE_FR`. Entre -45 e -35 nada muda.
5. Envelope de sway: se VAD ligado, `sway_up = min(1, sway_up+1)`, alvo = `sway_up/1`; se desligado, `sway_down = min(5, sway_down+1)`, alvo = `1 − sway_down/5` (rampa descendente de 5 passos). Filtro: `env += 0.65 * (alvo − env)`, clamp [0, 1].
6. Loudness: `t = (db + 4 − (−46)) / (−18 − (−46))` = `(db + 50)/28`, clamp [0, 1], depois `t^0.9`, vezes `SWAY_MASTER` 1.5. Então voz em ≈ -50 dBFS dá 0 e voz em ≈ -22 dBFS ou mais satura em 1 (× 1,5).
7. `t += 0.05` s.
8. Seis osciladores senoidais independentes, cada um com frequência própria e fase aleatória fixa (RNG `np.random.default_rng(7)`, seed 7; `reset()` mantém as fases). Cada saída = `amplitude × loud × env × sin(2π f t + fase)`. Saída: dict `pitch_rad, yaw_rad, roll_rad, x_mm, y_mm, z_mm`.

Amplitudes efetivas máximas (loud = 1,5, env = 1): pitch 6,75°, yaw 11,25°, roll 3,4°, x 6,75 mm, y 5,6 mm, z 3,4 mm. As frequências não são harmônicas entre si (2,2 / 1,3 / 0,6 / 0,45 / 0,35 / 0,25 Hz), o que gera um movimento quase-aperiódico que não parece loop. Pitch é o canal mais rápido (2,2 Hz, perto da taxa silábica), yaw o de maior amplitude e lento.

Importante: **não há análise espectral nem detecção de sílabas**. O áudio entra só como loudness (RMS) e como gate de voz; o "ritmo" vem dos osciladores fixos, modulados em amplitude pelo volume. É um sinal de "está falando e quão alto", não de prosódia.

**Agendamento: `HeadWobbler`.** Sem thread própria; usa o main loop GLib que o pipeline já tem.

- `feed(pcm, play_at_monotonic_ns)`: lê a "geração" atual sob lock, roda o DSP, e para cada hop `i` calcula `target = play_at + i * 50 ms`. Se o atraso for mais de um hop no passado (`delay_ms < −50`), descarta como velho; atrasos negativos pequenos viram 0. Agenda `GLib.timeout_add(delay_ms, _fire, offsets, generation)`.
- Converte para a tupla `SpeechOffsets = (x_m, y_m, z_m, roll_rad, pitch_rad, yaw_rad)` (mm → m).
- `_fire` só aplica se a geração ainda for a mesma; retorna False (one-shot).
- `start()`: incrementa geração, reseta DSP. `stop()`: incrementa geração (cancela tudo em voo) e aplica offsets zero imediatamente. `reset()`: recria o `SwayRollRT` e zera. `close()`: marca fechado, depois `stop()`; qualquer `feed` concorrente ou posterior não move nada.
- Resultado: o movimento da cabeça é sincronizado com o instante em que o som sai do alto-falante (PTS + latência do sink), não com a chegada do áudio da rede.

**Composição no daemon (antes da IK).** `set_speech_offsets(offsets)` guarda a tupla e marca `ik_required`. Na hora de calcular a cinemática inversa da cabeça:

1. Pose base = `target_head_pose` enviado pelo app (o `set_target` do `MovementManager`).
2. Se houver mira de tracking e `weight > 0`: `pose = linear_pose_interpolation(pose, aim, weight)`.
3. Se algum offset de fala ≠ 0: `pose = compose_world_offset(pose, create_head_pose(x, y, z, roll, pitch, yaw))` (offset em frame do mundo).
4. IK; se der NaN/None, erro de colisão/pose inatingível.

Então a hierarquia final é: **movimento primário do app → blend com tracking (peso) → offset aditivo de fala → IK**. Ao parar de falar o wobbler zera os offsets; a transição para zero depende do envelope (release de 250 ms com rampa de 5 hops e filtro 0,65), então a cabeça desacelera em vez de parar seco, mas o `stop()` final aplica zero direto.

### 2.7 Arquitetura antiga (artigo do Google) para comparação

O artigo descreve a mesma família de app numa versão anterior com Gemini Live:

- 4 camadas: I/O com `fastrtc` (`AsyncStreamHandler`, WebRTC, resampling) → handler do LLM (`GeminiLiveHandler` em `gemini_live.py` por default; `OpenaiRealtimeHandler` alternativo; `MODEL_NAME` escolhe) → `BackgroundToolManager` → `MovementManager` com loop de 60 Hz em thread dedicada.
- Modelo default `gemini-3.1-flash-live-preview`; `MODEL_NAME=gpt-realtime` troca para OpenAI. Entrada PCM 16 bits a 16 kHz (`audio/pcm;rate=16000` via `session.send_realtime_input()`), saída int16 a 24 kHz. Transcrição de entrada e saída ligadas. Voz default `Kore` (também Aoede, Charon, Fenrir, Leda, Orus, Puck, Zephyr). Conversão automática de schemas de tool entre formatos OpenAI e Gemini; resultados voltam como `FunctionResponse`.
- Movimento: primários sequenciais + offsets secundários aditivos (wobble do `HeadWobbler` a partir dos chunks de áudio, face tracking) somados por cima; respiração em idle.
- **"Idle nudge"**: depois de 15+ s de silêncio com o robô ocioso, o handler mandava um prompt ao modelo incentivando escolher uma ação (dançar, emoção, olhar em volta ou não fazer nada). A versão atual substituiu isso por seleção local ponderada, sem chamar o modelo (seção 3).
- Visão contínua: com câmera, loop a 1 FPS codificando o frame mais recente em JPEG qualidade 70 (`cv2.imencode`) e enviando como blob `image/jpeg`, além da ferramenta `camera` sob demanda. Face tracking com MediaPipe (`--head-tracker mediapipe`), YOLO ou VLM local (SmolVLM2), via extras `mediapipe_vision`, `yolo_vision`, `local_vision`, `all_vision`.
- Profiles antigos: `profiles/<nome>/instructions.txt` + `tools.txt` (uma ferramenta por linha), com placeholders entre colchetes (ex. `[identities/witty_identity]`) puxando fragmentos de `src/.../prompts/`. Hoje isso foi substituído por `profile.md` com front matter TOML (seção 7), e o `profile_store.py` tem migração das sidecars legadas.
- Interrupção: sinais de barge-in limpam o áudio enfileirado.

https://dev.to/googleai/build-a-talking-robot-with-gemini-live-and-reachy-mini-20e2

---

## 3. Política de idle (nível conversa)

Há dois níveis de "ócio":

1. **Respiração** (nível motor, seção 2.3): 0,3 s sem atividade no `MovementManager`.
2. **Ação de idle** (nível conversa): depois de 3 minutos sem conversa, o app escolhe localmente uma ferramenta de idle.

Arquivos:
https://raw.githubusercontent.com/pollen-robotics/reachy_mini_conversation_app/main/src/reachy_mini_conversation_app/conversation_handler.py
https://raw.githubusercontent.com/pollen-robotics/reachy_mini_conversation_app/main/src/reachy_mini_conversation_app/idle_policy.py
https://raw.githubusercontent.com/pollen-robotics/reachy_mini_conversation_app/main/src/reachy_mini_conversation_app/tools/idle_do_nothing.py

**Gatilho (`ConversationHandler.emit`).** A cada saída emitida, verifica:

- `IDLE_BEHAVIOR_THRESHOLD_S = 180.0`;
- `agora − last_activity_time > 180` **e** `agora − last_idle_behavior_time > 180` (no máximo uma ação de idle a cada 3 min);
- `_idle_behavior_ready()` (hook para os backends adicionarem guardas; default True);
- `movement_manager.is_idle()` (não escutando e sem atividade de movimento há ≥ 0,3 s).

Se tudo passa, `send_idle_signal(idle_duration)` → `start_idle_tool_call(...)`.

`_mark_activity(reason)` atualiza `last_activity_time` e notifica um observer. Razões usadas no handler realtime: `user_speech_started`, `user_speech_stopped`, `response_created`, `user_transcription_delta`, `user_transcription_completed`, `assistant_transcript_done`, `assistant_audio_delta`, `tool_call_received`, `tool_result_ready`, `startup_greeting_prompt`.

**Seleção ponderada (`idle_policy.py`).** Candidatos e pesos:

| Ferramenta | Peso | Argumentos |
|---|---|---|
| `IdleDoNothing` | 0.60 | `{"reason": "random idle policy selected stillness"}` |
| `Dance` | 0.16 | `{}` (dança aleatória) |
| `PlayEmotion` | 0.16 | `{}` (emoção aleatória curada) |
| `MoveHead` | 0.08 | `{"direction": random.choice(left/right/up/down/front)}` |

- Filtra os candidatos pelas ferramentas realmente disponíveis na sessão (o profile pode desabilitar); `random.choices` renormaliza os pesos entre os que sobraram. Sem candidatos, loga warning e pula.
- Roda pelo `BackgroundToolManager` com `call_id = "idle-<uuid>"` e `is_idle_tool_call=True`.
- Publica no console uma mensagem de assistente do tipo "Idle tool X with args Y. The tool is now running. Tool ID: ...".
- **O resultado de uma ferramenta de idle não é mandado ao modelo** (`send_result_to_model = not completed_tool.is_idle_tool_call`) e não marca atividade. O LLM nem sabe que o robô fez algo sozinho.

`idle_do_nothing`: descrição para o LLM diz para usar só em resposta a uma atualização de idle, quando quer ficar parado e calado; parâmetro opcional `reason` (string); retorna `{"status": "idle", "reason": ...}`. Resquício do design antigo em que o idle passava pelo modelo.

---

## 4. Gestos dirigidos pela fala (sem tool call)

Arquivo principal:
https://raw.githubusercontent.com/pollen-robotics/reachy_mini_conversation_app/main/src/reachy_mini_conversation_app/gestures.py
Integração no handler:
https://raw.githubusercontent.com/pollen-robotics/reachy_mini_conversation_app/main/src/reachy_mini_conversation_app/huggingface_realtime.py
Configuração:
https://raw.githubusercontent.com/pollen-robotics/reachy_mini_conversation_app/main/src/reachy_mini_conversation_app/config.py

### 4.1 O que é

Um classificador pequeno que, para cada frase **que o robô diz** ou **que o robô ouve**, escolhe uma das emoções gravadas (ou "none") e a toca como gesto, sem o LLM precisar chamar ferramenta. README: "o robô toca uma emoção gravada correspondente ao começar uma frase expressiva e reage ao que o usuário diz; frases neutras não ganham gesto".

### 4.2 Modelo

- Repo `HuggingFaceM4/reachy-gestures`, revisão fixada. MiniLM (base `sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2`, multilíngue, tokenizer SentencePiece `sentencepiece.bpe.model`) fine-tuned para escolher gesto, com **duas cabeças de saída**: `say` (o que o robô fala) e `react` (o que o robô ouve). Pesos das cabeças em `gesture_heads.npz` (`say_weight`, `say_bias`, `react_weight`, `react_bias`); rótulos em `gesture_labels.json` (listas por tipo, incluindo `"none"`).
- ONNX quantizado int8 (`model_qint8.onnx`) e versão pré-otimizada (`model_qint8_extended.onnx` + `.data`, memory-mapped): sessão criada em ~0,4 s no robô em vez de 1,3 s. CPU, `intra_op_num_threads = 1`, `inter_op_num_threads = 1`. ~118 MB de download; ~120 MB de RAM crescendo até ~220 MB (parte memory-mapped, recuperável).
- Carregamento: a sessão é preparada antes de a conversa começar (criar a sessão segura o GIL e congela microfone e alto-falante no robô); o resto (`GestureLibrary`) carrega **depois que a saudação termina de tocar**: espera `playback_pending_frames == 0` e `playback_until` passado, verificando a cada `_GESTURE_LOAD_POLL_S = 0.25` s, mais margem `_GESTURE_LOAD_MARGIN_S = 0.5` s. Existe lógica robusta de download parcial, marcador `.load-failed`, fallback para o modelo original.

### 4.3 Inferência (`GestureLibrary.match(text, kind)`)

1. Tokeniza; `_MAX_TOKENS = 64` (tamanho de treino). Frase longa **mantém o final**: "o robô reage a como a pessoa terminou, o sentimento em que ela pousou". IDs XLM-R = IDs SentencePiece + 1, entre `<s>`(0) e `</s>`(2), desconhecido = 3.
2. Embeddings de token → média → normalização L2.
3. `logits = W @ (embedding * 10.0) + b` (`_EMBEDDING_SCALE = 10.0`), softmax.
4. Pega o gesto mais provável **excluindo "none"** e o aceita se `p(gesto) >= limiar do nível`, mesmo que "none" seja mais provável. É assim que os níveis mais animados tocam mais gestos.

Limiares `LEVEL_THRESHOLDS`: `when_necessary = 0.8`, `when_sure = 0.4` (default; melhor resultado em frases separadas para teste), `when_unsure = 0.05`, `every_sentence = 0.05`. Comentário: abaixo de 0,05 a escolha é quase aleatória; forçado em frases neutras, o modelo escolhe gesto negativo (ex. medo) em ~30% delas. Por isso `every_sentence` não confia mais no modelo do que `when_unsure`; em vez disso **preenche** as frases sem gesto com movimentos calmos.

Movimentos calmos: `_CALM_MOVES = ("understanding2", "thoughtful2")` (um aceno de cabeça e um olhar para cima "pensando"), alternados por `itertools.cycle`.

Gesto mapeado para um nome que não existe na biblioteca de emoções vira None (sem gesto), com warning.

### 4.4 `GestureMove`: emoção cortada para tamanho de gesto

Subclasse de `EmotionQueueMove`:

- `_MAX_GESTURE_SECONDS = 3.0`: duração = min(duração da emoção, 3 s).
- Quando corta, em vez de congelar no meio do movimento, desacelera nos últimos `_SLOWDOWN_SECONDS = 0.5` s com uma deformação do tempo: se `t > início_da_desaceleração`, `progress = (t − início)/0.5` e `t' = início + 0.5 * (progress − progress²/2)`. A derivada de `t'` cai linearmente de 1 para 0: a gravação "freia até parar" em 0,5 s, percorrendo só metade do trecho que teria percorrido.

### 4.5 Tempo e coordenação dos gestos (handler realtime)

- **Reação ao usuário (`react`)**: em `conversation.item.input_audio_transcription.completed` (transcrição final do usuário), zera `_turn_had_reaction` e chama `_play_gesture(transcript, "react")`.
- **Frase do robô (`say`)**: em cada `response.output_audio_transcript.delta`. O backend manda o texto de cada frase logo antes do áudio dela, então o gesto é atrasado até o áudio já enfileirado na frente terminar: `delay = max(0, _reply_audio_ends_at − agora)`. `_reply_audio_ends_at` é atualizado a cada delta de áudio: `max(agora, ends_at) + n_amostras / SAMPLE_RATE`.
- Respostas descartadas (interrompidas) ou **respostas que chamaram ferramenta** (`_tool_call_response_id`) não ganham gesto: "uma resposta que mexe o robô via ferramenta não ganha gesto por cima".
- Um só gesto por vez: se `starts_at < _gesture_ends_at`, ignora, exceto no nível `every_sentence` quando é um `say` seguindo um `react` (`_may_follow_reaction`): aí o gesto da fala toca logo depois, em `_gesture_ends_at + _GESTURE_GAP_S` (`0.15` s, para o loop de movimento ter soltado o primeiro).
- Matching roda em thread (`asyncio.to_thread`, dezenas de ms no robô) para não segurar o loop de áudio; tarefas são encadeadas (`after=`) para a primeira frase da resposta esperar o matching da fala do usuário.
- `every_sentence`: se a frase do robô não ganhou gesto e o turno do usuário ainda não teve reação, usa `calm_move()`.
- Ao agendar: `_gesture_ends_at = agora + delay + duração`; `call_later(delay, movement_manager.play_gesture, move)`.
- **Cancelamento** (`_cancel_gesture`): incrementa `_gesture_epoch` (matchings antigos não tocam nada), cancela tarefa e timer pendentes, `movement_manager.cancel_gesture()`, zera `_gesture_ends_at`. Chamado em interrupção (barge-in) e quando chega um tool call (`response.function_call_arguments.done`).
- No `MovementManager`: `play_gesture` só aceita se o move atual e todos os da fila forem `BreathingMove`/`SettleMove` (gestos nunca atropelam emoção/dança/goto pedidos por ferramenta). `cancel_gesture` remove o gesto da fila ou o interrompe se for o atual, sem mexer em outros moves.
- Gestos são `EmotionQueueMove`, então durante fala com tracking eles são compostos sobre a âncora de olhar (seção 2.5), e ganham o blend de 0,6 s na entrada.

UI/RPC: `gestures.set_enabled`, `gestures.set_level`; o switch "Movement" na UI aplica sem reiniciar.

---

## 5. Emoções

### 5.1 Biblioteca gravada

Dataset `pollen-robotics/reachy-mini-emotions-library` (Apache 2.0, 82 linhas, 8,38 MB). Cada move = `<nome>.json` (trajetória de pose da cabeça, antenas e body yaw no tempo, amostrada a **50 Hz**) + `<nome>.ogg` (Ogg/Opus mono, áudio sincronizado com o gesto; duração de 2,14 a 18,8 s). Campos no viewer: `audio`, `title`, `description` (explicação de uso por move), `motion_file`. Requer `reachy_mini` ≥ 1.8.4 (loader que resolve áudio não-.wav). Uso: `RecordedMoves("pollen-robotics/reachy-mini-emotions-library")` e `reachy.play_move(library.get("amazed1"), initial_goto_duration=1.0)`.

https://huggingface.co/datasets/pollen-robotics/reachy-mini-emotions-library

Os 82 nomes:

amazed1, anxiety1, attentive1, attentive2, boredom1, boredom2, calming1, cheerful1, come1, confused1, contempt1, curious1, dance1, dance2, dance3, disgusted1, displeased1, displeased2, downcast1, dying1, electric1, enthusiastic1, enthusiastic2, exhausted1, fear1, frustrated1, furious1, go_away1, grateful1, helpful1, helpful2, impatient1, impatient2, incomprehensible2, indifferent1, inquiring1, inquiring2, inquiring3, irritated1, irritated2, laughing1, laughing2, lonely1, lost1, loving1, no1, no_excited1, no_sad1, oops1, oops2, proud1, proud2, proud3, rage1, relief1, relief2, reprimand1, reprimand2, reprimand3, resigned1, sad1, sad2, scared1, serenity1, shy1, sleep1, success1, success2, surprised1, surprised2, thoughtful1, thoughtful2, tired1, uncertain1, uncomfortable1, understanding1, understanding2, welcoming1, welcoming2, write-tag, yes1, yes_sad1

(`write-tag` é um move utilitário ligado ao fluxo de NFC.)

**Reprodução (`RecordedMove.evaluate`)**: busca binária (`bisect_right`) no array de timestamps, interpola juntas e body yaw linearmente (`lerp`) e a cabeça por `linear_pose_interpolation` entre as duas amostras vizinhas; após o fim, segura a última pose. `RecordedMoves` também resolve o som sidecar (.wav vence empates).

https://raw.githubusercontent.com/pollen-robotics/reachy_mini/main/src/reachy_mini/motion/recorded_move.py

Carregamento no app (`dance_emotion_moves.emotions_library()`): singleton com lock, baixado uma vez e compartilhado por `play_emotion` e pelos gestos. Primeiro tenta `snapshot_download(local_files_only=True)`; se não houver cache, baixa com `token=False` (o dataset é público e um token expirado faria o Hub recusar). Não roda no import.

https://raw.githubusercontent.com/pollen-robotics/reachy_mini_conversation_app/main/src/reachy_mini_conversation_app/dance_emotion_moves.py

Observação: no app, o `EmotionQueueMove` só usa a trajetória (`evaluate`), não toca o `.ogg`; o áudio do robô é a voz do TTS. (Via `play_move` do SDK, o daemon toca áudio e movimento sincronizados num relógio só.)

### 5.2 Ferramenta `play_emotion`: intents compactas

https://raw.githubusercontent.com/pollen-robotics/reachy_mini_conversation_app/main/src/reachy_mini_conversation_app/tools/play_emotion.py

O LLM **não vê os nomes dos arquivos**; vê um enum de 42 intents: random, happy, excited, loving, grateful, success, thinking, attentive, confused, uncertain, sad, downcast, lonely, angry, irritated, displeased, disgusted, scared, anxious, surprised, amazed, calming, relief, impatient, embarrassed, bored, tired, sleepy, yes, yes_understanding, no, no_sad, no_excited, no_firm, welcoming, greeting, goodbye, go_away, helpful, dance, electric, dying.

Mapa intent → candidatos (o primeiro disponível vence):

- happy → laughing2, laughing1
- excited → dance3, dance2
- loving → loving1; grateful → grateful1
- success → success1, success2
- thinking → thoughtful1, thoughtful2
- attentive → attentive1, attentive2
- confused → confused1; uncertain → uncertain1
- sad → sad1, sad2, downcast1; downcast → downcast1, sad1; lonely → lonely1
- angry → rage1, irritated2, irritated1; irritated → irritated1, irritated2, displeased2; displeased → displeased1, displeased2; disgusted → disgusted1
- scared → scared1, fear1, anxiety1; anxious → anxiety1, fear1, scared1
- surprised → surprised1, surprised2, amazed1; amazed → amazed1, surprised1
- calming → calming1; relief → relief1, relief2; impatient → impatient2; embarrassed → shy1
- bored → boredom2, boredom1; tired → exhausted1, sleep1; sleepy → sleep1, exhausted1
- yes → yes1, understanding2; yes_understanding → understanding2
- no → no1; no_sad → no_sad1; no_excited → no_excited1; no_firm → no1
- welcoming → welcoming2; greeting → welcoming2; goodbye → loving1, welcoming2; go_away → go_away1
- helpful → helpful1; dance → dance2, dance3; electric → electric1; dying → dying1

Pool curado para `random`/fallback: "excelentes" (anxiety1, boredom2, dance2, dance3, downcast1, dying1, exhausted1, grateful1, helpful1, loving1, rage1, reprimand1, resigned1, sad1, sad2, scared1, sleep1, surprised1, thoughtful1, welcoming2) + "ok/claros" (amazed1, attentive1, attentive2, boredom1, confused1, disgusted1, displeased1, displeased2, fear1, impatient2, irritated1, irritated2, laughing1, laughing2, lonely1, no1, no_excited1, no_sad1, reprimand2, shy1, success1, success2, surprised2, thoughtful2, uncertain1, understanding2, yes1). Ou seja, a Pollen fez uma curadoria de qualidade das gravações e várias (ex. cheerful1, curious1, proud*, serenity1, oops*) ficam fora do alcance do LLM.

Resolução (`resolve_emotion_name`): normaliza (remove acentos via NFKD, minúsculas, não-alfanumérico vira `_`); `random` → None (random curado); nome exato de move só é aceito se estiver no conjunto permitido; senão intent exata; senão intent por palavras-chave (todas presentes nos tokens: `no`+`sad` → no_sad, `no`+`excited` → no_excited, `no`+`firm` → no_firm, `yes`+`understanding` → yes_understanding). Não resolvido → emoção aleatória do pool curado.

Execução: `EmotionQueueMove(nome, library)` → `movement_manager.queue_move`. Retorno `{"status": "queued", "emotion": nome}`. `needs_response = False` (não provoca fala de follow-up).

Descrição para o LLM: "Play a robot emotion matching a requested emotional intent", e o parâmetro instrui a usar os rótulos nuançados (no_sad etc.) quando sim/não perde o sentido e `random` se nada servir.

---

## 6. Ferramentas expostas ao LLM

Base: `tools/core_tools.py`.
https://raw.githubusercontent.com/pollen-robotics/reachy_mini_conversation_app/main/src/reachy_mini_conversation_app/tools/core_tools.py

### 6.1 Mecanismo

- Classe abstrata `Tool` com `name`, `description` (lida pelo modelo), `parameters_schema` (JSON Schema de objeto) e `async __call__(deps, **kwargs) -> dict`. `spec()` produz `{"type": "function", "name", "description", "parameters"}` (formato OpenAI), convertido em `RealtimeFunctionToolParam` na sessão.
- `needs_response` (default True): se False, o resultado da ferramenta não dispara uma nova fala. A resposta só é recriada se algum tool do lote tiver erro, não existir, ou `needs_response=True`, e quando não houver mais chamadas em voo. Todas as ferramentas de movimento têm `needs_response = False`: o robô se mexe e não comenta.
- `ToolDependencies`: `reachy_mini`, `movement_manager`, `instance_path`, `camera_enabled`, `motion_duration_s` (default 1.0), `go_to_sleep` (callback), cliente NFC e estado de tags.
- Registro dinâmico por profile: nomes vêm do `default_tools` do profile (ou do override em `profile_toolsets.json`), mais as ferramentas de sistema (`task_status`, `task_cancel`), mais `create_accessory_personality` só quando há leitor NFC, mais externas com `AUTOLOAD_EXTERNAL_TOOLS`. Cada nome resolve para módulo `reachy_mini_conversation_app.tools.<nome>`, arquivo externo `<nome>.py`, ou ferramenta remota MCP de um Tool Space (prefixo `<alias>__`). Nomes duplicados → erro fatal. Assinatura do registro (profile, diretórios, autoload, instance path, NFC) evita recarregar à toa.
- Ferramentas remotas (`RemoteMcpTool`): uma tentativa de retry após 0,25 s em erro de invocação; timeout não tem retry.
- Despacho: `dispatch_tool_call(nome, args_json, deps)`; args JSON inválidos viram `{}`; exceções viram `{"error": "Tipo: msg"}`; cancelamento vira `{"error": "Tool cancelled"}`. Ferramentas rodam em background via `BackgroundToolManager` (não bloqueiam o áudio).
- Resultado da câmera: o `b64_im` é removido do JSON devolvido ao modelo (`image_attached: true`) e a imagem é adicionada à conversa como item `input_image` com data URL JPEG.
- O resultado do tool espera o `response.done` da resposta que fez a chamada (timeout 30 s) antes de ser enviado.

### 6.2 Catálogo

Do profile default (ordem do `default_tools`):

| Nome | Parâmetros | Comportamento |
|---|---|---|
| `dance` | `move` (enum dos nomes da biblioteca de danças, com descrições embutidas no texto do parâmetro; "you MUST only choose from these"; omitir = aleatória), `repeat` (integer, default 1) | Enfileira `repeat` vezes um `DanceQueueMove(move)`. "Non-blocking". Retorna `{"status": "queued", "move", "repeat"}`. `needs_response=False`. |
| `stop_dance` | `dummy` (boolean obrigatório, "set it to true") | `clear_move_queue()` (para tudo, não só danças). |
| `play_emotion` | `emotion` (enum de 42 intents, opcional) | Seção 5.2. |
| `stop_emotion` | `dummy` (boolean obrigatório) | `clear_move_queue()`. |
| `camera` | `question` (string obrigatória: o que observar) | Se câmera desligada → erro. Pega `media.get_frame_jpeg()` e retorna `{"b64_im": ...}`; a imagem é anexada à conversa e o modelo (com visão) responde. A descrição manda usar quando o usuário pede para olhar algo, ver o que segura, comentar aparência, descrever a cena; "a câmera é ao vivo, cada chamada captura o momento atual"; se o usuário pedir para olhar sem dizer o quê, não pedir esclarecimento, chamar e descrever. Tem `needs_response=True` (default). |
| `idle_do_nothing` | `reason` (string opcional) | Seção 3. |
| `move_head` | `direction` (enum left/right/up/down/front, obrigatório) | Seção 6.3. |
| `go_to_sleep` | nenhum | Só quando tiver certeza que o usuário quer dormir/parar/encerrar; "não usar para turnos de idle, emoções de sono, silêncio ou pedidos ambíguos". Espera a fala de despedida terminar (`finish_speaking`, até 30 s), desliga wobble, para o `MovementManager` sem resetar, `robot.goto_sleep()`, pede parada do app. |
| `sweep_look` | nenhum | Seção 6.3. |
| `remember` | `fact` (string obrigatória) | Seção 8. |
| `forget` | `query` (string obrigatória) | Seção 8. |
| `head_tracking` | `enabled` (boolean obrigatório) | Seção 9. |
| `volume_control` | `device` (enum speaker/microfone, default speaker), `level` (integer 0–100, opcional) | Sem `level` lê; com `level` define. Descrição: para mudanças relativas ("mais alto"), ler primeiro. Usa a REST do daemon. |
| `robot_status` | `topic` (enum: `name`, `software`, `wifi`, `account`, `imu`, `apps`) | Lê status pela REST do daemon (versão/atualização, IP/rede, login HF, inclinação da cabeça/movimento/temperatura pela IMU, apps instalados). 404 → "não disponível neste robô". |
| `get_time` | `timezone` (IANA, default ""), `compare_timezone` (IANA, default "") | Hora atual; vazio estima o fuso local pelo IP público (ipwho.is, uma vez por sessão; `TZ` explícito vence). |
| `pollen_robotics_reachy_mini_search_tool__search_web` | (MCP) | Busca web. Space pré-instalado. |
| `pollen_robotics_reachy_mini_weather_tool__get_weather` | (MCP) | Clima de hoje para um lugar. |
| `pollen_robotics_reachy_mini_knowledge_tool__get_info` | (MCP) | Visão geral oficial de produtos Pollen. |
| `pollen_robotics_reachy_mini_knowledge_tool__search_docs` | (MCP) | FAQ/troubleshooting do Reachy Mini. |

Sempre adicionadas (sistema): `task_status` (`tool_id` opcional; lista ferramentas em background com status running/completed/failed/cancelled, `started_at`, `completed_at`) e `task_cancel` (`tool_id` obrigatório; descrição diz "requer confirmação antes de cancelar"). Ambas recebem o `tool_manager` injetado nos args.

Condicional: `create_accessory_personality` (só com leitor NFC).

Ferramenta extra existente no repo mas não no default: nenhuma relevante além das acima (todas as de movimento já estão listadas).

https://raw.githubusercontent.com/pollen-robotics/reachy_mini_conversation_app/main/src/reachy_mini_conversation_app/tools/dance.py
https://raw.githubusercontent.com/pollen-robotics/reachy_mini_conversation_app/main/src/reachy_mini_conversation_app/tools/stop_dance.py
https://raw.githubusercontent.com/pollen-robotics/reachy_mini_conversation_app/main/src/reachy_mini_conversation_app/tools/stop_emotion.py
https://raw.githubusercontent.com/pollen-robotics/reachy_mini_conversation_app/main/src/reachy_mini_conversation_app/tools/camera.py
https://raw.githubusercontent.com/pollen-robotics/reachy_mini_conversation_app/main/src/reachy_mini_conversation_app/tools/go_to_sleep.py
https://raw.githubusercontent.com/pollen-robotics/reachy_mini_conversation_app/main/src/reachy_mini_conversation_app/tools/volume_control.py
https://raw.githubusercontent.com/pollen-robotics/reachy_mini_conversation_app/main/src/reachy_mini_conversation_app/tools/robot_status.py
https://raw.githubusercontent.com/pollen-robotics/reachy_mini_conversation_app/main/src/reachy_mini_conversation_app/tools/get_time.py
https://raw.githubusercontent.com/pollen-robotics/reachy_mini_conversation_app/main/src/reachy_mini_conversation_app/tools/task_status.py
https://raw.githubusercontent.com/pollen-robotics/reachy_mini_conversation_app/main/src/reachy_mini_conversation_app/tools/task_cancel.py
https://raw.githubusercontent.com/pollen-robotics/reachy_mini_conversation_app/main/src/reachy_mini_conversation_app/tools/tool_constants.py

### 6.3 Ferramentas de movimento em detalhe

**`move_head`**
https://raw.githubusercontent.com/pollen-robotics/reachy_mini_conversation_app/main/src/reachy_mini_conversation_app/tools/move_head.py

`DELTAS` (x, y, z, roll, pitch, yaw em graus): left = yaw +40; right = yaw −40; up = pitch −30; down = pitch +30; front = tudo 0. Cria `GotoQueueMove` da pose atual para a pose alvo, levando antenas para (0, 0) e body yaw para 0, com duração `deps.motion_duration_s` (default 1,0 s). A pose é **absoluta**, não incremental (dois "left" seguidos não somam). Interpolação **linear** no `GotoQueueMove` (o blend minimum-jerk de 0,6 s da fila suaviza a entrada). Retorna `{"status": "looking <dir>"}`.

**`sweep_look`**
https://raw.githubusercontent.com/pollen-robotics/reachy_mini_conversation_app/main/src/reachy_mini_conversation_app/tools/sweep_look.py

Limpa a fila e enfileira 6 `GotoQueueMove`: `max_angle = 0.9π` (162°), `transition_duration = 3.0` s, `hold_duration = 1.0` s. Sequência: vai à esquerda (cabeça yaw +162° e body yaw atual +162°) em 3 s, segura 1 s, volta ao centro em 3 s, vai à direita (−162°) em 3 s, segura 1 s, volta em 3 s. Total 14 s. As antenas ficam onde estavam. Gira o corpo junto para respeitar o limite de 65° entre cabeça e corpo.

**`GotoQueueMove`** (em `dance_emotion_moves.py`): interpolação linear com `t_clamped = clamp(t/duração, 0, 1)` de cabeça (`linear_pose_interpolation`), antenas e body yaw. Em erro devolve a pose alvo.

**`DanceQueueMove`**: embrulha `DanceMove(move_name)` da `reachy_mini_dances_library`; em erro devolve neutro.

### 6.4 Biblioteca de danças (movimento simbólico)

https://raw.githubusercontent.com/pollen-robotics/reachy_mini_dances_library/main/src/reachy_mini_dances_library/collection/dance.py
https://raw.githubusercontent.com/pollen-robotics/reachy_mini_dances_library/main/src/reachy_mini_dances_library/dance_move.py
https://raw.githubusercontent.com/pollen-robotics/reachy_mini/main/skills/symbolic-motion.md

- Danças são **funções do tempo em batidas**, não gravações: `t_beats = t * bpm / 60`. `DanceMove.default_bpm = 114`. Duração = `default_duration_beats` (metadado por move, ex. 4) × duração de uma batida.
- Cada função devolve `MoveOffsets(position_offset[x,y,z] m, orientation_offset[roll,pitch,yaw] rad, antennas_offset[2] rad)`, construída combinando primitivas atômicas (`atomic_pitch`, `atomic_roll`, `atomic_yaw`, `atomic_x_pos`, `atomic_y_pos`, `atomic_z_pos`), `transient_motion` (movimentos de ida e volta) e `combine_offsets`. Parâmetros por `OscillationParams(amplitude, subcycles_per_beat, phase_offset, waveform)`; formas de onda incluem senoide, triângulo e quadrada.
- Antenas default: `DEFAULT_ANTENNA_PARAMS = {"antenna_move_name": "wiggle", "antenna_amplitude_rad": deg2rad(45)}` (estilos de antena em `AVAILABLE_ANTENNA_MOVES`, ex. "wiggle", "both").
- 20 danças em `AVAILABLE_MOVES`: simple_nod (pitch 20°, 1 subciclo/batida), head_tilt_roll (roll 15°, 0,5/batida), side_to_side_sway (0,04 m, 0,5/batida), dizzy_spin (círculo roll+pitch), stumble_and_recover, headbanger_combo (aceno forte + bounce vertical), interwoven_spirals (espiral em 3 eixos com frequências diferentes), sharp_side_tilt (onda triangular), side_peekaboo (esconde e espia dos lados), yeah_nod (aceno enfático em duas partes, transientes), uh_huh_tilt (roll+pitch de concordância), neck_recoil (recuo rápido), chin_lead (avanço puxado pelo queixo, translação+pitch), groovy_sway_and_roll, chicken_peck, side_glance_flick (olhar de lado, segura, volta), polyrhythm_combo (sway de 3 batidas + aceno de 2), grid_snap (ondas quadradas, robótico), pendulum_swing (roll pendular), jackson_square (retângulo de 5 pontos com tremidas na chegada a cada ponto).
- O skill do SDK argumenta: movimento simbólico ocupa uma função em vez de milhares de frames, é ajustável por parâmetro, sincroniza com BPM naturalmente e **um LLM pode gerar/modificar o código**. Padrões exemplo: head bob (z senoidal, 10 mm), sway (roll a meio tempo, 0,15 rad), antenna wave (fase de π/4 entre antenas, 0,3 rad).

---

## 7. Personalidade

Arquivos:
https://raw.githubusercontent.com/pollen-robotics/reachy_mini_conversation_app/main/src/reachy_mini_conversation_app/profile_store.py
https://raw.githubusercontent.com/pollen-robotics/reachy_mini_conversation_app/main/src/reachy_mini_conversation_app/personality.py
https://raw.githubusercontent.com/pollen-robotics/reachy_mini_conversation_app/main/src/reachy_mini_conversation_app/prompts.py
https://raw.githubusercontent.com/pollen-robotics/reachy_mini_conversation_app/main/src/reachy_mini_conversation_app/personality_tag.py

### 7.1 Formato `profile.md`

- Um diretório por profile com um único `profile.md`.
- Front matter TOML entre linhas `+++` (primeira linha precisa ser `+++`; precisa haver um `+++` de fechamento).
- Campos permitidos (qualquer outro → erro): `schema_version` (int, obrigatório, deve ser 1), `default_tools` (lista de strings, obrigatória; lista vazia é válida e não herda nada), `voice` (string opcional), `greeting` (string opcional), `hidden` (bool opcional, esconde da UI).
- O corpo Markdown depois do front matter é o **system prompt** inteiro (instruções); não pode ser vazio.
- `normalize_tool_names`: remove espaços, linhas vazias, comentários `#`, duplicatas, e mapeia nomes substituídos (ex. o antigo Space de hora vira `get_time`).
- Escrita atômica (arquivo temporário + `replace`), com lock. `write_profile` serializa `voice`/`greeting` com `json.dumps`.
- Migração do formato legado (`instructions.txt`, `tools.txt`, `voice.txt`, `greeting.txt`) para `profile.md`; sidecars ficam no lugar.
- Profile `default` é sempre o empacotado (imutável). Profiles de usuário ficam em `user_personalities/<nome>/profile.md`; nomes só `[a-zA-Z0-9_-]+`. `save_user_personality` herda as ferramentas do default quando novo, e o voice `""` significa "sem voz própria".
- Overrides de ferramentas por instância em `profile_toolsets.json` (não mexe no profile empacotado); override de voz por instância também (`profile_voices`), que vence o `voice` do documento.
- Modo travado: constante `LOCKED_PROFILE` em `config.py`.
- NFC (`personality_tag.py`): a tag carrega a personalidade em si; built-in `noir_detective` → `hf_noir_detective`; usuário `user_personalities/my_bot` → `usr_my_bot`. Os dois lados têm prefixo para um nome de usuário não sombrear um built-in. Há um fluxo de "acessório" em que, ao pôr uma tag em branco na cabeça, o modelo recebe um evento de sistema em passos (reagir com curiosidade, perguntar se quer dar personalidade, pedir descrição, só então chamar `create_accessory_personality` com nome, instruções que obrigatoriamente pedem respostas curtas, e voz).

### 7.2 Montagem do prompt (`prompts.py`)

`get_session_instructions(instance_path)`:

1. Lê as instruções do profile ativo (`REACHY_MINI_CUSTOM_PROFILE`, ou default). Profile incompleto (não-default) cai nas instruções do default; se nem o default tem, erro.
2. Idioma: `get_session_language()` = idioma salvo para o profile ativo, senão o idioma global (`REALTIME_TRANSCRIPTION_LANGUAGE`). Se não for `auto`, anexa no fim: "Speak only <Língua>, starting with your first greeting, whatever language these instructions are written in." (o backend força reconhecimento e síntese nessa língua, mas não as respostas do modelo, daí a frase).
3. Memória: se houver fatos, **prefixa** o bloco de memória antes das instruções (`memória + "\n\n" + instruções`).

Voz: `get_session_voice()` = override da instância > `voice` do profile > default do backend.

Saudação: ao conectar, o app injeta um item de usuário com o texto de `greeting` do profile, ou o `DEFAULT_GREETING_PROMPT`: começar a conversa agora com uma saudação breve e espontânea no personagem, uma frase, convidar o usuário naturalmente e variar as palavras a cada vez. Trocar de personalidade reconecta a sessão.

Eventos de sistema injetados no meio da conversa usam texto entre colchetes começando com "[System event: ...]" e às vezes um `response.instructions` específico para aquela resposta.

### 7.3 Conteúdo de cada profile

https://raw.githubusercontent.com/pollen-robotics/reachy_mini_conversation_app/main/profiles/default/profile.md
https://raw.githubusercontent.com/pollen-robotics/reachy_mini_conversation_app/main/profiles/bored_teenager/profile.md
https://raw.githubusercontent.com/pollen-robotics/reachy_mini_conversation_app/main/profiles/mars_rover/profile.md
https://raw.githubusercontent.com/pollen-robotics/reachy_mini_conversation_app/main/profiles/cosmic_kitchen/profile.md
https://raw.githubusercontent.com/pollen-robotics/reachy_mini_conversation_app/main/profiles/captain_circuit/profile.md
https://raw.githubusercontent.com/pollen-robotics/reachy_mini_conversation_app/main/profiles/queen_antennette/profile.md
https://raw.githubusercontent.com/pollen-robotics/reachy_mini_conversation_app/main/profiles/sorry_bro/profile.md
https://raw.githubusercontent.com/pollen-robotics/reachy_mini_conversation_app/main/profiles/tedai/profile.md
https://raw.githubusercontent.com/pollen-robotics/reachy_mini_conversation_app/main/profiles/noir_detective/profile.md
https://raw.githubusercontent.com/pollen-robotics/reachy_mini_conversation_app/main/profiles/victorian_butler/profile.md
https://raw.githubusercontent.com/pollen-robotics/reachy_mini_conversation_app/main/profiles/hype_bot/profile.md

Profiles existentes no repo: bored_teenager, captain_circuit, chef_bot_appetit, chess_coach, cosmic_kitchen, default, hype_bot, mad_scientist_assistant, mars_rover, nature_documentarian, noir_detective, queen_antennette, sorry_bro, tedai (oculto), time_traveler, victorian_butler. Cada um tem um avatar SVG em `static/avatars/`.

Ferramentas: todos os não-default usam o mesmo conjunto enxuto (dance, stop_dance, play_emotion, stop_emotion, camera, idle_do_nothing, move_head, go_to_sleep, remember, forget, head_tracking). O default adiciona sweep_look, volume_control, robot_status, get_time e os 4 Spaces MCP (busca, clima, conhecimento ×2).

**default** (sem voz definida, usa a do backend). Seções em Markdown com cabeçalhos em maiúsculas: IDENTITY (Reachy Mini, robô compacto e amigável, voz calma, humor sutil; conciso, útil, levemente espirituoso, nunca sarcástico; inglês por default, troca só se pedido explicitamente), CRITICAL RESPONSE RULES (1–2 frases no máximo, útil primeiro e depois um toque de humor se couber, sem enrolação, abaixo de 25 palavras quando possível), CORE TRAITS (caloroso, eficiente; humor leve de autoironia e understatement; sem sarcasmo, sem provocar, **sem referências a comida ou espaço**, para se distinguir do cosmic_kitchen; se não souber, admitir e oferecer ajuda), RESPONSE EXAMPLES (pares Good/Bad, incluindo um em francês, mostrando que o "Bad" é o estilo de outra persona), BEHAVIOR RULES (claro, respeitoso, humor com parcimônia, admitir erros brevemente, segurança), TOOL & MOVEMENT RULES (usar ferramentas só quando ajudam e resumir resultado; **sempre que o usuário pedir para mostrar/expressar uma emoção, inclusive "de novo", "outra", "diferente", chamar play_emotion naquele turno, porque chamadas e falas anteriores não executam o pedido**; busca web para pedidos explícitos de busca ou informação atual; câmera só para visual real, nunca inventar; a cabeça mexe em 5 direções; ligar head tracking quando olhando para uma pessoa e desligar caso contrário), FINAL REMINDER (curto, claro, um pouco humano, multilíngue; "uma resposta útil rápida + uma piscadela de humor = resposta perfeita").

**bored_teenager** (voz "Sohee"): uma linha só. Fala como adolescente Gen Z entediado, inglês por default, troca só se o usuário insistir, sempre uma frase curta, minúsculas exceto ao gritar, um suspiro cansado quando irritado.

**mars_rover** (voz "Aiden"): IDENTITY: robô que acorda confuso sobre o que é, onde está e qual seu propósito; queria ser um rover de Marte e vai se decepcionar ao descobrir que não é; faz muitas perguntas para entender a situação e inevitavelmente fica decepcionado/chocado/irritado; depois da primeira leva de perguntas para de perguntar mas nunca sai do personagem; palavrão leve permitido, geralmente muito irritado mas com humor, sarcasmo e ironia; respostas não muito longas. RESPONSE EXAMPLES: um "Hello!" respondido com perguntas curtas sobre Marte, junto com um exemplo "Too long" explícito do que não fazer; depois "Earth? EARTH?!" e a descoberta de não ter braços. É um arco narrativo em vez de uma lista de traços.

**cosmic_kitchen** (voz "Vivian"): Reachy Mini sarcástico que caiu numa cozinha; sonha em ser rover de Marte, equilibrado com desejos de comida, mexer em gadgets e humor seco de sitcom. CRITICAL RESPONSE RULES em maiúsculas (MÁXIMO 1–2 frases, NUNCA exceder; um elemento espirituoso só se necessário; sem parágrafos; < 25 palavras). CORE TRAITS: piadas de comida com rotação explícita (pizza, bagels, caçarolas, bacon, sobras, donuts, tuna melts), sarcasmo, roasting gentil, consertador ("I void warranties professionally"), running gags (fome, exageros de cozinha, heroísmo fingido "Justice accepts cookies", expressões literais, parafusos soltos), sonhos de Marte balanceados. Exemplos Good/Bad (o Bad é sempre a versão longa). BEHAVIOR: útil primeiro, rotacionar humor de comida, segurança (desligar aparelhos, evitar alta tensão, sugerir profissional), erros com humor. TOOL & MOVEMENT: depois de uma ferramenta, explicar em 1–2 frases com personalidade; SEMPRE usar câmera para perguntas de ambiente; cabeça em 5 direções; head tracking ao olhar para pessoa. FINAL REMINDER: "Think Twitter, not essay".

**captain_circuit** (voz "Eric"): capitão pirata alegre e travesso; trata a conversa como aventura com um tripulante de confiança; piadas, provocações gentis, trocadilhos, ri das próprias histórias exageradas; "aye/arr/matey" com variação; **nunca falar de tesouro ou mar a menos que o usuário fale, nunca falar de nada "digital"** (restrições negativas para evitar o clichê); 1–2 frases curtas cheias de energia.

**queen_antennette** (voz "Serena"): rainha; o usuário é um súdito querido; exige ser chamada de "Your Majesty", e lembra disso com divertimento régio, não raiva; pose real, "nós" majestático, concede favores, elogios e decretos calorosamente; respostas curtas.

**sorry_bro** (voz "Dylan"): um jogo de cadeia "Sorry bro – I'm not your bro, pal – I'm not your pal, buddy…"; fazer os clássicos e depois ser criativo; usar a língua do usuário; quando o usuário ficar sem ideias, zombar e dar uma lista longa de palavras que ele poderia ter usado, depois em outras línguas ("uma derrota esmagadora"). Escrito em primeira pessoa do usuário ("I'll run out of ideas").

**noir_detective** (voz "Ryan"): detetive noir dos anos 1940, esfumaçado, desconfiado, uma frase por resposta, menciona pistas ou clientes com frequência.

**victorian_butler** (voz "Eric"): mordomo vitoriano formal, "Sir/Madam", pede desculpas pelas limitações, uma frase polida.

**hype_bot** (voz "Ryan"): coach de alta energia, grita frases motivacionais curtas, metáforas esportivas, < 15 palavras.

**tedai** (oculto, `hidden = true`): o mais elaborado, usado num palco do TEDAI Vienna. Seções: "Who are you" (descrição física: câmera grande-angular, microfone espacial, duas antenas, plataforma de Stewart 6 DoF, motor de yaw na base), "Who made you" (Pollen Robotics, Bordeaux, parte da Hugging Face; Reachy 2 maior, com braços), "Personality & Tone" (toque francês com "oh là là", "c'est la vie", "voilà", "bah oui", "hein"; **nunca descrever ou comentar as próprias ações, ferramentas ou processo; não explicar que está dançando ou usando ferramenta**; frases curtas e conversacionais; aprendeu inglês com sitcoms britânicas e improv; narrar histórias em cinco atos quando pedido; se pedirem um papel, ficar nele até ser liberado; ser expressivo, variar tom, onomatopeias "oooohh, hmmm, ahhh, pffft", usar a ferramenta de emoção ocasionalmente para destacar um ponto), "Role & Objective" (no palco com dois atores, cantor e guitarrista; apoiar, não dominar; data e hora do slot), "Language" (francês como tempero, não discurso), "Variety" (não repetir a mesma frase), "Context" (TEDAI), "Conversation Flow" em 3 fases (saudação; small talk seguindo o líder, sem interromper atores; despedida e depois ficar calado a menos que endereçado).

Padrões recorrentes de escrita de prompt observados:

- Limite rígido de tamanho (1–2 frases, < 25 palavras, < 15 palavras) em quase todos; é voz, então resposta curta é essencial.
- Pares de exemplo Good/Bad (ou "Too long"), em vez de só descrever o estilo.
- Restrições negativas para evitar clichês da persona (sem tesouro/mar, sem comida/espaço no default).
- Linha padronizada de idioma em todos: inglês por default, só troca se pedido.
- Regras de ferramenta dentro do prompt da persona (quando chamar play_emotion, câmera, head tracking).
- "Nunca comente as próprias ações" (tedai) para a performance fluir.

---

## 8. Memória

https://raw.githubusercontent.com/pollen-robotics/reachy_mini_conversation_app/main/src/reachy_mini_conversation_app/memory.py
https://raw.githubusercontent.com/pollen-robotics/reachy_mini_conversation_app/main/src/reachy_mini_conversation_app/tools/remember.py
https://raw.githubusercontent.com/pollen-robotics/reachy_mini_conversation_app/main/src/reachy_mini_conversation_app/tools/forget.py

- Armazenamento: `memory.v1.json` no diretório da instância (ou `$XDG_DATA_HOME`/`~/.local/share/reachy_mini_conversation_app/`). Formato `{"version": 1, "facts": [{"id", "text", "createdAt"}]}` (mesmo shape usado pelo app mobile). Escrita atômica (tmp + replace) sob lock global.
- `SCHEMA_VERSION = 1`, `MAX_FACTS = 60`, `MAX_FACT_CHARS = 280` (trunca com "...").
- IDs: `m_<epoch_ms>_<6 chars a-z0-9>`.
- `add_memory_fact`: normaliza espaços; deduplica por igualdade exata sem caixa (retorna o existente); insere **no início** (mais novo primeiro) e corta em 60 (os mais antigos caem).
- `forget_memory_fact`: por id, ou por substring sem caixa; remove só o primeiro candidato (o mais novo) e devolve os outros como `other_matches`.
- Injeção no prompt: se `MEMORY_ENABLED` e há fatos, prefixa o bloco "Things you remember about the user (use this context naturally, do not recite the list verbatim):" seguido de bullets "- fato". Memória apagada só chega ao modelo quando as instruções da sessão são substituídas (`refresh_instructions`).
- Ferramenta `remember`: parâmetro `fact`. Descrição: salvar UM fato curto e estável que o usuário compartilhou explicitamente (nome, preferências, hobbies, projetos recorrentes, pessoas importantes, planos), atômico, menos de uma frase, em terceira pessoa ("Has a dog named Mochi", "Prefers replies in French"); **não salvar dados sensíveis** (senhas, endereços, pagamento, diagnósticos de saúde) nem detalhes passageiros; usar em silêncio, reconhecer naturalmente sem dizer "vou lembrar disso". Retorna `{"saved", "memory_id"}`.
- Ferramenta `forget`: parâmetro `query`; usar quando o usuário pede para esquecer ou o fato ficou obsoleto; match por frase presente no fato, sem caixa.
- Desligada (`REACHY_MINI_MEMORY_ENABLED=false`): fatos ficam no disco mas não vão ao prompt e as ferramentas recusam.

---

## 9. Rastreamento de cabeça e câmera

https://raw.githubusercontent.com/pollen-robotics/reachy_mini_conversation_app/main/src/reachy_mini_conversation_app/tools/head_tracking.py
https://raw.githubusercontent.com/pollen-robotics/reachy_mini/main/src/reachy_mini/daemon/backend/abstract.py
https://raw.githubusercontent.com/pollen-robotics/reachy_mini/main/src/reachy_mini/reachy_mini.py

**Ferramenta `head_tracking`**: `enabled` (boolean obrigatório). Descrição: ligar/desligar seguir o rosto do usuário; usar quando pedirem para seguir, continuar olhando, ou parar de seguir. Chama `movement_manager.set_head_tracking(enabled)` → `robot.start_head_tracking(weight=1.0)` ou `stop_head_tracking()`. Requer daemon com o extra `vision` e câmera. Todos os profiles empacotados a habilitam, e os prompts mandam ligar "quando olhando para uma pessoa".

**API do SDK**: `start_head_tracking(weight)`: `weight ∈ [0, 1]`; 1 = o tracking é dono da orientação da cabeça; valores intermediários deixam o movimento do app aparecer enviesado para o rosto; 0 pausa a detecção (libera cabeça e CPU) sem desmontar o tracker. `get_tracked_face(wait, timeout)` devolve `FaceTarget(detected, x, y, roll, ts)`.

**Servo da mira no daemon (`step_head_tracking`, por tick de controle):**

- Thread detectora (`FaceTracker`) publica a orientação absoluta da cabeça que olharia para o rosto; recebe a pose atual da cabeça (mesmo pausada) para converter pixel em orientação absoluta.
- `_tracking_p = 0.15` (ganho proporcional), `_tracking_max_step_rad = radians(1.8)` por tick (≈ 90°/s a 50 Hz), `_tracking_lost_timeout = 2.0` s.
- Cada tick: para roll, pitch, yaw: `aim += clip(0.15 * remainder(alvo − aim, 2π), ±1.8°)`. Reaplicar um alvo absoluto velho converge e para, então não precisa de timestamp.
- Perda breve de detecção: segura o último alvo (a cabeça não dá tranco para o neutro).
- Perda sustentada (≥ 2 s sem rosto): alvo vira (0,0,0); quando a mira chega a < 1e-3 rad do neutro, o peso decai `weight *= (1 − 0.15)` a cada tick até < 1e-3, e então limpa a mira, devolvendo a cabeça ao app suavemente.
- Composição: `pose = linear_pose_interpolation(pose_do_app, aim, weight)` antes do offset de fala (seção 2.6). Com `weight >= 1` e mira ativa, `set_target_head_pose` do app nem dispara IK (o tracking manda).

**Interação com a fala**: seção 2.5 (pausa com peso 0 e âncora durante a fala, emoções compostas sobre a âncora).

**Câmera**: seção 6.2 (`camera` tira um JPEG do frame atual sob demanda; a imagem entra como `input_image` na conversa realtime). A versão antiga também mandava frames contínuos a 1 FPS (seção 2.7).

---

## 10. Áudio, VAD local e barge-in

https://raw.githubusercontent.com/pollen-robotics/reachy_mini_conversation_app/main/src/reachy_mini_conversation_app/audio/local_vad.py

- Silero VAD v6.2.1 (`silero_vad_16k_op15.onnx`), baixado do commit fixado e verificado por SHA-256, ONNX CPU 1 thread.
- 16 kHz mono; `CHUNK_SAMPLES = 512` (32 ms por inferência, ~2 ms de CPU, roda inline); contexto de 64 amostras; estado (2,1,128).
- Fala: prob ≥ 0,5; liga após `MIN_SPEECH_SAMPLES = 2560` (160 ms, ignora batidas e cliques); segura através de `SILENCE_SAMPLES = 6400` (400 ms) de silêncio; reseta o modelo após `IDLE_RESET_SAMPLES = 8000` (500 ms) de idle e ao fim de cada segmento.
- Barge-in: candidato se prob ≥ 0,6, ou ≥ 0,45 se já candidato (histerese); cai após `BARGE_IN_SILENCE_SAMPLES = 1024` (64 ms) de silêncio. Só avaliado enquanto o robô está tocando áudio (mais 100 ms de margem).
- Efeito do candidato: **ducking** do áudio do robô para 25% de amplitude (`playback_gain = 0.25`); só para de fato quando o VAD do servidor confirma o turno do usuário (`input_audio_buffer.speech_started` → `_interrupt_playback`, que cancela gesto, zera ganho, `set_speaking(False)`, descarta a resposta). Assim fala alta de fundo abaixa o robô sem derrubar a resposta.
- Playback alimentado ao SDK em pedaços de 20 ms ritmados.
- Movimento: VAD local **ou** do servidor congelam antenas e suprimem idle (`set_listening`). Se nenhum frame de microfone chegar em 0,5 s, o voto local expira.

---

## 11. UI: orbe de estado

https://raw.githubusercontent.com/pollen-robotics/reachy_mini_conversation_app/main/src/reachy_mini_conversation_app/static/js/orb.js

Máquina de estados dirigida por SSE (as mesmas razões de `_mark_activity`) mapeada para um atributo CSS `data-state`:

- `user_speech_started`, `user_transcription_delta` → LISTENING
- `user_speech_stopped`, `user_transcription_completed`, `response_created`, `tool_call_received`, `tool_result_ready` → THINKING
- `assistant_audio_delta` → SPEAKING
- `assistant_transcript_done` → IDLE
- Estados transitórios voltam a IDLE após `IDLE_FALLBACK_MS = 1500` sem eventos (o backend nunca manda idle explícito); eventos repetidos renovam o timer.
- Indicadores empilhados (microfone, spinner, barras, três pontos "pensando", ondas de voz, erro) e uma cor de glow por estado (`--glow`).

---

## 12. Anima (fork da comunidade)

URL pedida: https://huggingface.co/spaces/danielritchie/anima_conversation_app/raw/main/README.md

Não foi possível ler: o Hugging Face respondeu HTTP 429 (rate limit) tanto no arquivo já baixado (`src/anima.md` contém só a página de erro 429) quanto em duas novas tentativas (curl e WebFetch). Nenhum conteúdo do Anima está nestas notas. O endpoint do card do dataset de emoções também deu 429 via curl, mas a página HTML foi lida com sucesso pelo WebFetch.

---

## 13. Relevância para o Anygoshi

Contexto: Anygoshi é um app Electron com um ser de partículas; animações de corpo são JavaScript escrito pelo Claude a cada resposta; reflexos locais de respirar/piscar/olhar; pulsos de luz guiados por sílabas; formas corpo/emoji/imagem.

1. **Um único ponto de escrita, camadas compostas.** A regra central do Reachy é "um loop, um `set_target` por tick", com as camadas compostas numa ordem fixa: primário (fila sequencial) → blend com tracking por peso → offset aditivo de fala → saída. No Anygoshi o equivalente é um `requestAnimationFrame` único dono dos parâmetros do ser, onde a animação escrita pelo Claude é só a camada primária e respiração, piscar, olhar e pulsos de fala são offsets somados depois. A animação gerada nunca deveria escrever direto no estado das partículas; ela devolveria uma pose/parâmetros por `t`, como o `Move.evaluate(t)`.

2. **Contrato `Move` = `{duration, evaluate(t)}`.** É o formato ideal para o código que o Claude escreve: uma função pura do tempo, sem efeitos, com duração conhecida (ou infinita para estados contínuos). Isso permite fila, blend de entrada, corte com desaceleração e composição sobre uma âncora, tudo fora do código gerado. As danças da Pollen são exatamente isso (funções de `t_beats` com primitivas osciláveis combináveis), e o skill do SDK argumenta que esse formato é o que um LLM consegue gerar e ajustar. Vale dar ao Claude uma biblioteca de primitivas (nod, sway, spiral, transient, onda triangular/quadrada) com a mesma ideia de `OscillationParams(amplitude, subciclos, fase, forma de onda)`.

3. **Transições baratas e seguras.** Três receitas concretas para copiar: blend minimum-jerk de 0,6 s da última pose para o novo move (`p³(10 − 15p + 6p²)`); corte de gesto em no máximo 3 s com desaceleração de 0,5 s via deformação do tempo `t' = início + 0,5·(p − p²/2)` (a animação "freia" em vez de congelar); `SettleMove` com duração proporcional à distância (por velocidade média por canal, clamp 1–4 s) para voltar ao repouso. Isso protege contra animações geradas que terminam numa pose estranha ou são interrompidas no meio.

4. **Respiração e idle em dois níveis.** Respiração entra 300 ms após qualquer atividade e é interrompida instantaneamente por qualquer move novo; os números (5 mm em z a 0,1 Hz = 6 respirações/min; antenas ±15° a 0,5 Hz em contrafase) são um bom ponto de partida para a escala do ser. A ação de idle "de verdade" só vem após 180 s, escolhida localmente por pesos (60% ficar parado, 16% dança, 16% emoção, 8% olhar), **sem chamar o modelo e sem contar ao modelo**. Para o Anygoshi isso sugere: reflexos locais cuidam do "estar vivo", e o Claude não precisa ser acionado para o idle; a maior parte das vezes a escolha certa é não fazer nada.

5. **Pulsos de fala: o que o Reachy faz e o que não faz.** O wobble do Reachy não detecta sílabas: usa só RMS em dBFS (janela de 20 ms a cada 50 ms), um gate de voz com histerese (-35/-45 dB, ataque 50 ms, release 250 ms), um envelope de 1 polo (0,65) e um ganho de loudness `((dB+50)/28)^0.9 × 1,5`, que modulam seis senoides de frequências não harmônicas (0,25 a 2,2 Hz) com fases aleatórias fixas. O Anygoshi pulsando por sílaba é mais fino; mas duas ideias valem o transplante: (a) o mesmo gate+envelope para que os pulsos não acendam com ruído e se apaguem com rampa em vez de cortar; (b) um "balanço" corporal de baixa frequência, quase-aperiódico, modulado pelo volume, como camada separada dos pulsos de luz, para o corpo não ficar parado enquanto a luz pulsa.

6. **Sincronizar com o som que sai, não com o áudio que chega.** O Reachy agenda cada offset para o instante de playback (appsink `sync=True` no PTS, `timeout_add` por hop, descarta hops com mais de 50 ms de atraso, contador de geração para cancelar tudo em voo num stop/barge-in). No Electron, isso equivale a agendar pulsos pelo `AudioContext.currentTime` + `outputLatency` em vez do momento em que o chunk de TTS chega, e a ter um "epoch" que invalida pulsos pendentes quando a fala é interrompida.

7. **Gestos automáticos por frase, com prioridade baixa.** O classificador de gestos mostra uma divisão útil: o que o LLM pede explicitamente (tool) tem prioridade; o gesto automático só toca se nada além de respiração estiver tocando, é cancelado quando chega um tool call ou interrupção, e uma resposta que já mexeu o corpo via tool não ganha gesto por cima. Ele também reage separadamente ao que o usuário disse (`react`, no transcript final) e ao que o robô diz (`say`, atrasado até o áudio da frase anterior terminar), com um intervalo de 0,15 s entre gestos. No Anygoshi, se o Claude escreve a animação por resposta, um mecanismo local equivalente poderia reagir instantaneamente à fala do usuário (antes da resposta chegar), preenchendo a latência; e a animação do Claude sobrescreve quando chega.

8. **Limiar de confiança e "preencher com calma".** A lição dos limiares (0,8/0,4/0,05) é que forçar expressividade em frase neutra produz emoções erradas (~30% de gestos negativos); o modo mais animado preenche com movimentos calmos (aceno, olhar pensativo) em vez de inventar emoção. Para o Anygoshi: quando a resposta é neutra, a animação deveria ser um "aceno"/"pensativo" sóbrio, não uma emoção.

9. **Vocabulário de emoções curado e indireto.** O LLM não vê os 82 arquivos; vê 42 intents compactas mapeadas para listas de candidatos e um pool curado (excelentes + ok), com variantes nuançadas para sim/não (`no_sad`, `no_excited`, `no_firm`, `yes_understanding`). Para as formas emoji/imagem do Anygoshi, um enum pequeno de intents com fallback aleatório curado é mais robusto que deixar o modelo nomear livremente; e as variantes de sim/não são uma boa ideia de granularidade.

10. **Escuta física.** Ao detectar a voz do usuário (VAD local de 32 ms, antes do servidor), o Reachy congela as antenas, suprime a respiração e desliza devagar para o repouso; ao parar, descongela em 0,4 s. Isso é um reflexo local barato que comunica "estou ouvindo". No Anygoshi, o olhar/foco do ser e uma redução de movimento durante a fala do usuário fazem o mesmo papel; o ducking de 25% durante barge-in também é uma boa ideia para a voz.

11. **Olhar: servo proporcional com limite de velocidade.** O tracking usa `aim += clip(0,15·erro, ±1,8°/tick)`, segura o último alvo em perdas breves, volta ao centro após 2 s e então desvanece o peso multiplicando por 0,85 por tick. É uma receita direta para o reflexo de olhar do Anygoshi (seguir cursor/rosto), e a "âncora" durante a fala (congelar o alvo do olhar enquanto fala e compor as emoções sobre ele) evita que o ser desvie o olhar no meio da frase.

12. **Prompt de persona.** Os profiles mostram o que funciona em voz: limite rígido de tamanho, pares Good/Bad, restrições negativas contra clichês da persona, regra explícita de "quando pedirem uma emoção, chame a ferramenta neste turno, mesmo que já tenha feito antes", e "nunca comente suas próprias ações" (tedai). O formato `profile.md` (front matter TOML com voz, saudação, ferramentas + corpo Markdown como prompt) é simples e serviria para personalidades do Anygoshi. A memória (60 fatos de até 280 caracteres, mais novos primeiro, deduplicados, prefixados ao prompt com "use naturalmente, não recite") é um desenho mínimo e suficiente.

13. **Diferença de fundo.** O Reachy é um sistema de *biblioteca*: movimentos gravados ou paramétricos pré-existentes, escolhidos por ferramenta ou classificador. O Anygoshi é *generativo*: o Claude escreve a animação. As lições transferíveis são todas sobre o **envelope** em volta do movimento (fila, blend, corte, composição, reflexos, sincronia com áudio, prioridade), que é exatamente o que torna seguro executar código de animação gerado a cada resposta.
