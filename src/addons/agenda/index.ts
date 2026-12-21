// The agenda: the owner's own calendar, the Mac's Calendar app, so it shows on
// every device of theirs. Anygoshi adds, moves and deletes events there when
// asked. Understanding the request ("move the dentist to Friday at ten") is
// Claude's part, through a field of its reply; the rest is local, by
// AppleScript. A new event goes to the first calendar that can be written to,
// or to the one named in ANYGOSHI_CALENDAR. An event to move or delete is found
// by its title: on the day it was, when known, or else the next one from now.
import { execFile } from 'node:child_process';
import { z } from 'zod';
import type { Addon, AddonModule } from '../addon';
import addEvent from './add-event.applescript';
import changeEvent from './change-event.applescript';

const event = z.object({
  // A plain string, not an enum: the reply's grammar has a size limit.
  action: z.string().describe('"add" a new event, "change" the time of one already there, or "remove" one.'),
  title: z.string().describe('add: what it is, short, in Brazilian Portuguese, as the owner would write it. change and remove: a word or two of the existing event\'s title, enough to find it.'),
  previous_start: z.string().describe('change and remove: when the event is now, YYYY-MM-DDTHH:MM, when you know it; empty otherwise.'),
  start: z.string().describe('add and change: the (new) local date and time, YYYY-MM-DDTHH:MM. Empty for remove.'),
  minutes: z.number().int().describe('add: how long it lasts, 60 when the owner did not say. change: the new length, 0 to keep it. remove: 0.'),
  notes: z.string().describe('add: any detail the owner gave beyond the title. Empty otherwise.'),
});
type CalendarEvent = Omit<z.infer<typeof event>, 'action'> & { action: 'add' | 'change' | 'remove' };

function run(script: string, args: string[]): Promise<string> {
  return new Promise((resolve, reject) => {
    const child = execFile('/usr/bin/osascript', ['-', ...args], { timeout: 30_000 }, (error, stdout, stderr) => {
      if (error) reject(new Error(stderr.trim() || error.message));
      else resolve(stdout.trim());
    });
    child.stdin?.end(script);
  });
}

/** Year, month, day, hour and minute of YYYY-MM-DDTHH:MM, or five empty strings. */
function parts(when: string): string[] | undefined {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(when.trim());
  return match ? match.slice(1, 6) : undefined;
}

/** Applies one event; resolves with the calendar it touched. */
async function apply(item: CalendarEvent): Promise<string> {
  const title = item.title.trim();
  if (!title) throw new Error('Evento sem título.');
  const start = parts(item.start);
  if (item.action === 'add') {
    if (!start) throw new Error(`Data inválida: ${item.start}`);
    const minutes = Math.max(5, Math.min(24 * 60, Math.round(item.minutes) || 60));
    return run(addEvent, [title, ...start, String(minutes), item.notes.trim(), process.env.ANYGOSHI_CALENDAR ?? '']);
  }
  const previous = parts(item.previous_start) ?? ['', '', '', '', ''];
  if (item.action === 'remove') return run(changeEvent, ['remove', title, ...previous, '', '', '', '', '', '0']);
  if (!start) throw new Error(`Data inválida: ${item.start}`);
  const minutes = Math.max(0, Math.min(24 * 60, Math.round(item.minutes) || 0));
  return run(changeEvent, ['change', title, ...previous, ...start, String(minutes)]);
}

const done: Record<CalendarEvent['action'], string> = { add: 'Na agenda', change: 'Mudado na agenda', remove: 'Apagado da agenda' };
const failed: Record<CalendarEvent['action'], string> = {
  add: 'Não consegui pôr na sua agenda.',
  change: 'Não consegui mudar na sua agenda.',
  remove: 'Não consegui apagar da sua agenda.',
};

export const agenda: AddonModule = {
  name: 'agenda',
  reply: {
    field: z.array(event),
    instructions: 'Changes the owner asks for in their calendar: add a new event, change the time of one already there (one entry, never a new event plus the old one), or remove one. Only when they ask for it in this turn. Being reminded or told at some time is the reminders ability, not an event. Work the dates out from the clock line of the turn and from what was said before. Empty in every other case. Say in your speech what you did.',
  },
  create(): Addon {
    return {
      async onReply(value: unknown): Promise<string | undefined> {
        const parsed = z.array(event).safeParse(value);
        if (!parsed.success || !parsed.data.length) return undefined;
        const items = { data: parsed.data as CalendarEvent[] };
        for (const item of items.data) {
          if (!['add', 'change', 'remove'].includes(item.action)) continue;
          try {
            const calendar = await apply(item);
            console.info(`${done[item.action]} (${calendar}): ${item.title} ${item.start}`);
          } catch (error) {
            console.warn('Não foi possível mexer na agenda.', error);
            const missing = String(error).includes('não encontrado');
            return missing ? `Não achei "${item.title}" na sua agenda.` : `${failed[item.action]} Veja se o Calendário deixou eu mexer nele.`;
          }
        }
        return undefined;
      },
    };
  },
};
