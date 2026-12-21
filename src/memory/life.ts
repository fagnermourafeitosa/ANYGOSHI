// The life between conversations: when one starts and ends, what is written
// down as it happens, and summing it up afterwards. A conversation ends when
// the owner starts a new one, after a long silence, or when the app closes;
// it is summed up in the background. What was not summed up (the app closed
// too fast) is summed up at the next start.
import { createWants, type Want } from '../company/wants';
import { createReunions } from '../company/reunion';
import { moodBaseline, type MoodState } from '../mood';
import type { VoiceReply } from '../voice';
import { outcomeIn, sumUpEpisode } from './consolidate';
import { createRecall } from './recall';
import { type FactKind, factKinds, openMemory, type SavedAnimation } from './store';

// After this long without talking, the next words start a new conversation.
const silenceEndsConversation = 30 * 60_000;
// Animations handed back to the body at start, to reuse by name.
const repertoireSize = 30;

export function createLife(file: string, log: (line: string) => void) {
  const memory = openMemory(file);
  const recall = createRecall(memory);
  let episode: number | undefined;
  let lastTurn = 0;
  let mentioned = new Set<number>();
  // Facts the owner changed by hand, told on the next turn. Resetting the
  // conversation instead would throw away what was just said.
  let edits: string[] = [];
  const summing = new Set<Promise<void>>();
  // Called when a conversation ends, so the next one starts fresh.
  let onConversationEnd: () => void = () => {};
  // The mood of the window that talks; its resting point is Anygoshi's own.
  let mood: MoodState | undefined;
  // Being apart and together again (see company/).
  const reunions = createReunions({
    last: () => memory.lastTogether(),
    save: at => memory.setLastTogether(at),
    closeness: () => (memory.baseline() ?? moodBaseline).close,
  });

  // What it wants from the owner, for days (see company/wants.ts).
  const wants = createWants({
    load: () => memory.value('company:want'),
    save: (want: Want | null) => memory.setValue('company:want', want),
    remember: text => memory.keepMoment(text),
    keep: text => memory.addFact('bond', text),
  });

  function sumUp(id: number): Promise<void> {
    const job = sumUpEpisode(memory, id, wants)
      .then(kept => {
        if (!kept) return;
        mood?.setBaseline(memory.baseline() ?? moodBaseline);
        log(`[memória] conversa ${id} guardada · ${memory.facts().length} fatos${wants.current() ? ` · quer ${wants.current()!.want}` : ''}`);
      })
      .catch(error => console.warn('Não foi possível guardar a conversa; tento de novo na próxima vez.', error))
      .finally(() => summing.delete(job));
    summing.add(job);
    return job;
  }

  /** Ends the conversation under way, if any, and sums it up in the background. */
  function close(): void {
    if (episode === undefined) return;
    const id = episode;
    episode = undefined;
    mentioned = new Set();
    void sumUp(id);
  }

  // A long silence ends the conversation by itself, so what came of it is ready
  // when they meet again.
  const silence = setInterval(() => {
    if (episode === undefined || Date.now() - lastTurn <= silenceEndsConversation) return;
    close();
    onConversationEnd();
  }, 60_000);
  silence.unref();

  return {
    wants,

    /** Sums up what an earlier run left behind. */
    async start(): Promise<void> {
      for (const { id } of memory.unsummed()) await sumUp(id);
    },

    /** Gives the window's mood its resting point, and keeps it up to date. */
    attach(state: MoodState): void {
      mood = state;
      state.setBaseline(memory.baseline() ?? moodBaseline);
      state.reset();
    },

    /** Called when a conversation ends, so the Claude conversation can start over. */
    onEnd(listener: () => void): void {
      onConversationEnd = listener;
    },

    /** The hooks for the conversation (see reply.ts). */
    remembering: {
      // The reunion that opens this conversation, if any, comes after the memory.
      opening: () => recall.opening(),
      // A reunion goes to the turn right after it.
      news: () => {
        const notes = [reunions.take(), ...edits].filter(Boolean).join('\n');
        edits = [];
        return notes || undefined;
      },
      remind: (words: string) => recall.remind(words, mentioned),
      wanting: (words: string) => wants.note(words),
    },

    /** Before a turn: after a long silence, the old conversation ends here. */
    beforeTurn(): void {
      if (episode !== undefined && Date.now() - lastTurn > silenceEndsConversation) {
        close();
        onConversationEnd();
      }
    },

    /** The owner talked: they are together. */
    heard(): void {
      reunions.heard();
    },

    /** The camera sees the owner. Returns how much it missed them when this is a reunion. */
    seen(): { longing: number } | undefined {
      return reunions.seen();
    },

    /** How much it misses the owner right now, 0 to 1. */
    longing(): number {
      return reunions.longing();
    },


    /** Writes a turn down as it happens, and keeps the animations Claude wrote. */
    record(heard: string, reply: VoiceReply): void {
      episode ??= memory.openEpisode();
      const first = wants.answered();
      memory.addTurn(episode, first ? `(before this, you spoke first, about something you want: "${first}") ${heard}` : heard, reply.speech);
      lastTurn = Date.now();
      // What the owner asked to keep is kept at once, not at the end of the conversation.
      for (const line of reply.remember ?? []) {
        const settled = outcomeIn(String(line));
        if (settled) {
          wants.settle(settled.outcome, settled.text);
          log(`[vontade] ${settled.outcome}: ${settled.text}`);
          continue;
        }
        const [, kind, text] = /^\s*(\w+)\s*:\s*(.+)$/.exec(String(line)) ?? [];
        if (factKinds.includes(kind as FactKind) && text?.trim()) memory.addFact(kind as FactKind, text.trim());
      }
      if (reply.remember?.length) log(`[memória] guardado na hora · ${reply.remember.length}`);
      for (const moment of reply.moments ?? []) {
        for (const animation of moment.animations ?? []) {
          const name = String(animation.name ?? '').slice(0, 60);
          if (name) memory.useAnimation(name, animation.point ?? '', animation.body ?? '');
        }
      }
    },

    /** The owner started a new conversation. */
    close,

    /** Ends the conversation and waits, up to `ms`, for every summary to be kept. */
    async flush(ms: number): Promise<void> {
      close();
      await Promise.race([Promise.allSettled([...summing]), new Promise(resolve => setTimeout(resolve, ms))]);
    },

    facts: () => memory.facts(),
    editFact(id: number, text: string | null): void {
      const fact = Number.isSafeInteger(id) ? memory.facts().find(f => f.id === id) : undefined;
      if (!fact) throw Error('Fato inválido.');
      if (text === null) {
        memory.forgetFact(id);
        edits.push(`[the owner asked you to forget something you kept: "${fact.text}". Do not bring it up again]`);
      } else if (typeof text === 'string' && text.trim() && text.length <= 500) {
        if (text.trim() === fact.text) return;
        memory.updateFact(id, text.trim());
        edits.push(`[the owner corrected something you kept: "${fact.text}" now reads "${text.trim()}"]`);
      } else throw Error('Texto inválido.');
    },

    /** A misheard name as memory already spells it, when one letter tells them apart. */
    spellName(name: string): string {
      const known = new Map<string, number>();
      for (const { text } of memory.facts()) {
        // The line below may itself hold the misheard name.
        if (/^The owner's name is [^.]+\.$/.test(text)) continue;
        for (const [word] of text.matchAll(/\p{Lu}\p{L}+/gu)) known.set(word, (known.get(word) ?? 0) + 1);
      }
      return name.split(' ').map(part => {
        if (part.length < 4 || known.has(part)) return part;
        const near = [...known].filter(([word]) => word.length === part.length
          && [...word.toLowerCase()].filter((letter, i) => letter !== part.toLowerCase()[i]).length === 1);
        return near.sort((a, b) => b[1] - a[1])[0]?.[0] ?? part;
      }).join(' ');
    },

    /** Keeps the owner's name as a fact, in place of the one before. */
    keepName(name: string, before?: string): void {
      const line = (who: string) => `The owner's name is ${who}.`;
      const old = before && memory.facts('owner').find(fact => fact.text === line(before));
      if (old) memory.updateFact(old.id, line(name));
      else if (!memory.facts('owner').some(fact => fact.text === line(name))) memory.addFact('owner', line(name));
    },

    /** A small value kept across runs (for the addons). */
    value: (key: string) => memory.value(key),
    setValue: (key: string, value: unknown) => memory.setValue(key, value),

    /** The animations it made, for the body to know them by name. */
    repertoire(): SavedAnimation[] {
      return memory.animations(repertoireSize);
    },
  };
}

export type Life = ReturnType<typeof createLife>;
