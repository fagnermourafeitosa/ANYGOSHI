// Bringing memory into a conversation. At the start, everything Anygoshi keeps
// about the owner, the two of them and itself, plus the latest conversations
// and the animations it made. On each turn, older conversations that the
// owner's words bring back, once each.
import type { Episode, FactKind, Memory } from './store';

// How much of each layer comes along; facts are short, so this stays small.
const factLimits: Record<FactKind, number> = { owner: 40, bond: 25, self: 25 };
const recentCount = 3;
const reminderCount = 2;
const repertoireCount = 30;

const day = 86_400_000;
const date = new Intl.DateTimeFormat('en-US', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

/** When something happened, in words relative to now. */
export function ago(at: number, now = Date.now()): string {
  const startOfToday = new Date(now).setHours(0, 0, 0, 0);
  if (at >= startOfToday) {
    const minutes = Math.round((now - at) / 60_000);
    return minutes < 2 ? 'just now' : minutes < 90 ? `${minutes} minutes ago today` : 'earlier today';
  }
  if (at >= startOfToday - day) return 'yesterday';
  const days = Math.ceil((startOfToday - at) / day);
  return days < 14 ? `${days} days ago` : `on ${date.format(new Date(at))}`;
}

function episodeLine(episode: Episode, now: number): string {
  return `- ${ago(episode.started, now)}: ${episode.summary}${episode.feeling ? ` (it left you ${episode.feeling})` : ''}`;
}

export function createRecall(memory: Memory) {
  return {
    /** What Anygoshi remembers, for the first turn of a conversation. */
    opening(now = Date.now()): string {
      const { count, first, last } = memory.history();
      const facts = (kind: FactKind) => memory.facts(kind).slice(0, factLimits[kind]).map(fact => `- ${fact.text}`);
      const owner = facts('owner');
      const bond = facts('bond');
      const self = facts('self');
      const recent = memory.recentEpisodes(recentCount);
      const repertoire = memory.animations(repertoireCount).map(animation => animation.name);

      if (!count && !owner.length && !bond.length && !self.length) {
        return '[your long memory: empty; as far as you remember, this is the first time you talk with your owner]';
      }
      const parts = ['[your long memory, from earlier conversations; let it shape how you talk, bring it up only when it fits, never recite it]'];
      if (owner.length) parts.push('About the owner:', ...owner);
      if (bond.length) parts.push('Between the two of you:', ...bond);
      if (self.length) parts.push('About yourself:', ...self);
      if (count && first !== undefined && last !== undefined) {
        parts.push(`You have talked ${count} ${count === 1 ? 'time' : 'times'}, since ${date.format(new Date(first))}; the last time ended ${ago(last, now)}.`);
      }
      if (recent.length) parts.push('Your latest conversations:', ...recent.map(episode => episodeLine(episode, now)));
      if (repertoire.length) parts.push(`Animations you made before and can reuse by name, with empty point and body: ${repertoire.join(', ')}.`);
      return parts.join('\n');
    },

    /**
     * Older conversations the owner's words bring back, leaving out the ones in
     * `already`, which it fills in. Undefined when nothing comes back.
     */
    remind(words: string, already: Set<number>): string | undefined {
      const exclude = [...already, ...memory.recentEpisodes(recentCount).map(episode => episode.id)];
      const found = memory.searchEpisodes(words, reminderCount, exclude);
      if (!found.length) return undefined;
      for (const episode of found) already.add(episode.id);
      return ['[this brings back earlier conversations]', ...found.map(episode => episodeLine(episode, Date.now()))].join('\n');
    },
  };
}

export type Recall = ReturnType<typeof createRecall>;
