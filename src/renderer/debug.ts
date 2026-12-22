// The debug panel, shown only when the app starts with DEBUG=1: a few lines under
// the drawer with Anygoshi's mood as it fades, live, and the last turn's details.
import { type Mood, type MoodChange, moodNames } from '../mood';
import type { VoiceTurn } from '../voice';

const labels: Record<keyof Mood, string> = { happy: 'alegria', excited: 'animação', close: 'proximid', confident: 'confiança' };
const activities: Record<string, string> = { idle: 'parado', listening: 'ouvindo', thinking: 'pensando', asking: 'pensando com a IA', speaking: 'falando' };

const signed = (value: number) => `${value >= 0 ? '+' : '−'}${Math.abs(value).toFixed(2)}`;
const seconds = (ms: number) => `${(ms / 1000).toFixed(1)}s`;

interface Turn {
  change?: MoodChange;
  timing?: VoiceTurn['timing'];
  picture?: string;
  color?: string;
}

let panel: HTMLElement | undefined;
let last: Turn = {};

function line(text: string, className = ''): HTMLElement {
  const element = document.createElement('div');
  element.className = className;
  element.textContent = text;
  return element;
}

/** Shows the panel, refreshed a few times a second from `read`. */
export function startDebug(read: () => { mood: Mood; activity: string }): void {
  const device = document.querySelector<HTMLElement>('.device')!;
  device.dataset.debug = 'on';
  panel = document.createElement('div');
  panel.className = 'debug';
  device.querySelector('.drawer')!.append(panel);
  const render = () => {
    if (!panel) return;
    const { mood, activity } = read();
    const pairs = moodNames.map(name => `${labels[name].padEnd(10)}${signed(mood[name])}`);
    const change = last.change;
    const moved = change ? moodNames.filter(name => change[name]).map(name => `${labels[name].slice(0, 3)} ${signed(change[name])}`).join(' ') : '';
    const timing = last.timing ? `ouvi ${seconds(last.timing.hearMs)} · claude ${seconds(last.timing.thinkMs)}` : 'sem turno ainda';
    panel.replaceChildren(
      line(`${pairs[0]}  ${pairs[1]}`),
      line(`${pairs[2]}  ${pairs[3]}`),
      line(change ? `Δ ${moved || 'nada'}` : 'Δ —', 'change'),
      line(change?.why ? `  ${change.why}` : '', 'why'),
      line(`${timing} · ${activities[activity] ?? activity}`),
      line(`img ${last.picture ?? '—'} · cor ${last.color ?? 'original'}`),
    );
  };
  render();
  setInterval(render, 250);
}

/** Records what a turn brought; no-op without the panel. */
export function debugTurn(turn: Turn): void {
  if (!panel) return;
  last = { ...last, ...turn };
}
