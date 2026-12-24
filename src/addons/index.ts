// The addons the owner asked for, and how the app talks to them. Words go to
// the addons first; whatever an addon understands is answered locally and never
// reaches Claude. While an addon holds the conversation, only addons are heard.
import { z } from 'zod';
import type { Addon, AddonHost, AddonModule, Heard } from './addon';
import { clock } from './clock';
import { gallery } from './gallery';
import { photo } from './photo';
import { pomodoro } from './pomodoro';
import { reminders } from './reminders';
import { weatherAddon } from './weather';
import { words } from './words';
import type { Place } from '../location';
import type { Sky } from '../voice';

/** Every addon, in the order they hear the owner. */
export const addonModules: readonly AddonModule[] = [pomodoro, clock, weatherAddon, reminders, gallery, photo];

const replying = addonModules.filter(module => module.reply);

/** The addons' fields of Claude's reply, as one object; undefined while no addon has one. */
export const addonReplyField = replying.length ? z.object(Object.fromEntries(
  replying.map(module => [module.name, module.reply!.field]),
)).describe('Fields for your addons; see the addons section. Empty arrays and strings when not used.') : undefined;

/** What Claude must know about the addons, for the system prompt. */
export const addonInstructions = replying
  .map(module => `- ${module.name}: ${module.reply!.instructions}`)
  .join('\n');

/** What the addons do and how to ask, for the system prompt. */
export const addonAbilities = addonModules
  .filter(module => module.can)
  .map(module => `- ${module.name}: ${module.can}`)
  .join('\n');

export interface AddonIO {
  say(text: string, sky?: Sky): void;
  present(): boolean;
  locate(): Promise<Place | undefined>;
  online(): boolean;
  /** Everything to show changed: `holding` and each addon's state by name. */
  show(view: { holding: boolean; addons: Record<string, unknown> }): void;
  load(key: string): unknown;
  save(key: string, value: unknown): void;
  /** The folder where an addon keeps its files. */
  folder(name: string): string;
}

export function createAddons(io: AddonIO) {
  const addons = new Map<string, Addon>();
  const holding = () => [...addons.values()].some(addon => addon.holding?.() ?? false);
  const view = () => ({
    holding: holding(),
    addons: Object.fromEntries([...addons].map(([name, addon]) => [name, addon.state?.()]).filter(([, state]) => state !== undefined)),
  });
  for (const module of addonModules) {
    const host: AddonHost = {
      say: text => io.say(text),
      present: io.present,
      locate: io.locate,
      online: io.online,
      changed: () => io.show(view()),
      load: <T>(key: string) => io.load(`addon:${module.name}:${key}`) as T | undefined,
      save: (key, value) => io.save(`addon:${module.name}:${key}`, value),
      folder: io.folder(module.name),
    };
    addons.set(module.name, module.create(host));
  }

  return {
    /** The owner's words: answered by an addon, or undefined for Claude to answer. */
    hear(text: string, mended?: true): Heard | undefined {
      const heard = { ...words(text), mended };
      const held = holding();
      for (const addon of addons.values()) {
        if (held && !addon.holding?.()) continue;
        const answer = addon.hear?.(heard);
        if (answer) return answer;
      }
      // Held: whatever no addon took goes unanswered.
      return held ? { say: '' } : undefined;
    },

    /**
     * Does what the owner asked in words the addons missed, as Claude worded it
     * again. The reply already says what is being done, so only a failure or the
     * answer itself is said; with `answered`, the reply already did what was asked, so
     * a failure here is no news. Returns what the body turns into, when that was the request.
     */
    run(command: string, answered = false): Pick<Heard, 'form' | 'clock'> {
      const answer = this.hear(command, true);
      if (answer?.later) void answer.later.then(found => io.say(found.say, found.sky));
      else if (answered && (!answer || answer.missed)) return {};
      else if (!answer || answer.look) io.say('Não consegui fazer isso.');
      else if (answer.missed || answer.tells) io.say(answer.say);
      return { form: answer?.form, clock: answer?.clock };
    },

    /** The addons' state in words, for Claude's turn. */
    notes: () => [...addons.values()].map(addon => addon.note?.()).filter(Boolean).join('\n'),

    /** True while an addon holds the conversation. */
    holding,

    /** Acts on the addons' fields of a reply; failures are said out loud. */
    async act(fields: Record<string, unknown> | undefined): Promise<void> {
      if (!fields) return;
      for (const [name, value] of Object.entries(fields)) {
        const failed = await addons.get(name)?.onReply?.(value);
        if (failed) io.say(failed);
      }
    },

    view,

    /** Hands an addon something from the screen. */
    receive(name: string, input: unknown): void {
      addons.get(name)?.receive?.(input);
    },
  };
}

export type Addons = ReturnType<typeof createAddons>;
