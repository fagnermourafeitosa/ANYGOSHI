// The microphone button: record until a pause, ask the native helper for a
// transcript and a reply, show the reply on the display, then speak it.
import type { VoiceReply, VoiceTurn } from '../voice';
import type { Display } from './display';
import { listenUntilPause } from './recording';

const expressionFor: Record<VoiceReply['humor'], string> = {
  alegre: 'alegria',
  curioso: 'curiosidade',
  calmo: 'neutro',
  acolhedor: 'neutro',
};

async function applyTurn(display: Display, { transcript, reply }: VoiceTurn): Promise<void> {
  if (!reply) {
    // No model available: at least show what was heard.
    if (transcript) display.showText(transcript);
    return;
  }
  const expression = expressionFor[reply.humor];
  if (reply.forma === 'lua') display.showMoon();
  else if (reply.forma === 'retrato' && !display.hasPortrait) await display.showPortrait(expression);
  else display.setExpression(expression);
}

export function bindVoiceControl(display: Display): void {
  const button = document.querySelector<HTMLButtonElement>('#voice-button')!;
  const status = document.querySelector<HTMLElement>('#voice-status')!;
  let hideStatus: number | undefined;

  function announce(text: string): void {
    window.clearTimeout(hideStatus);
    status.textContent = text;
    status.hidden = !text;
  }

  function notify(text: string): void {
    announce(text);
    hideStatus = window.setTimeout(() => announce(''), 5_000);
  }

  function state(id: string, label: string): void {
    button.dataset.state = id;
    button.setAttribute('aria-label', label);
    button.title = label;
  }

  button.addEventListener('click', async () => {
    button.disabled = true;
    state('opening', 'Abrindo microfone');
    announce('');
    try {
      if (!await window.anygoshi.requestMicrophone()) {
        notify('Permita o microfone nos Ajustes do Mac.');
        return;
      }
      const recording = await listenUntilPause(() => {
        state('listening', 'Ouvindo');
        announce('Ouvindo…');
      });
      if (!recording) {
        notify('Não ouvi fala. Clique para tentar de novo.');
        return;
      }

      state('thinking', 'Processando fala');
      announce('Processando…');
      const turn = await window.anygoshi.transcribe(recording.wav, recording.elapsed);
      await applyTurn(display, turn);
      if (turn.notice) notify(turn.notice);
      else announce('');
      if (turn.reply) {
        state('speaking', 'Respondendo');
        await window.anygoshi.speak(turn.reply);
      }
    } catch (error) {
      const permissionDenied = error instanceof DOMException && error.name === 'NotAllowedError';
      notify(permissionDenied ? 'Permita o microfone nos Ajustes do Mac.' : 'Não foi possível processar a fala.');
      console.warn('Falha no turno de voz.', error);
    } finally {
      state('idle', 'Começar a ouvir');
      button.disabled = false;
    }
  });
}
