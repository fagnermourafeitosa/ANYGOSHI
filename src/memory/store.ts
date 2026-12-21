// Anygoshi's long memory, in one SQLite file in the app's data folder. Three layers:
// - who the owner is: short facts, always in mind (kind 'owner');
// - what they lived together: one summary per conversation (episodes), found
//   again by recency, importance and words in common (full-text search);
// - who Anygoshi is: its own tastes and the things between them, also facts
//   (kinds 'self' and 'bond'), its resting mood, and the animations it made.
// Every turn is written as it happens, so nothing is lost if the app closes
// before a conversation is summed up; the next start sums it up.
import { DatabaseSync } from 'node:sqlite';
import type { Mood } from '../mood';

export type FactKind = 'owner' | 'bond' | 'self';
export const factKinds: readonly FactKind[] = ['owner', 'bond', 'self'];

export interface Fact {
  id: number;
  kind: FactKind;
  text: string;
  created: number;
  updated: number;
}

export interface Episode {
  id: number;
  started: number;
  ended: number;
  summary: string;
  feeling: string;
  importance: number;
}

export interface Turn {
  at: number;
  heard: string;
  said: string;
}

export interface SavedAnimation {
  name: string;
  point: string;
  body: string;
  uses: number;
}

const schema = `
  create table if not exists facts (
    id integer primary key,
    kind text not null,
    text text not null,
    created integer not null,
    updated integer not null
  );
  create table if not exists episodes (
    id integer primary key,
    started integer not null,
    ended integer,
    summary text,
    feeling text,
    importance integer,
    summed integer not null default 0
  );
  create virtual table if not exists episode_words using fts5(summary, content='episodes', content_rowid='id');
  create table if not exists turns (
    id integer primary key,
    episode integer not null references episodes(id),
    at integer not null,
    heard text not null,
    said text not null
  );
  create table if not exists self (
    key text primary key,
    value text not null
  );
  create table if not exists animations (
    name text primary key,
    point text not null,
    body text not null,
    created integer not null,
    uses integer not null default 1,
    last_used integer not null
  );
`;

export function openMemory(file: string) {
  const db = new DatabaseSync(file);
  db.exec('pragma journal_mode = wal');
  db.exec(schema);
  // Words kept from before summing up deleted them.
  db.exec('delete from turns where episode in (select id from episodes where summed = 1)');

  const getSelf = (key: string): unknown => {
    const row = db.prepare('select value from self where key = ?').get(key) as { value: string } | undefined;
    return row ? JSON.parse(row.value) : undefined;
  };
  const setSelf = (key: string, value: unknown) =>
    db.prepare('insert into self (key, value) values (?, ?) on conflict(key) do update set value = excluded.value').run(key, JSON.stringify(value));

  return {
    // Episodes and turns.

    /** Starts a conversation and returns its id. */
    openEpisode(at = Date.now()): number {
      return Number(db.prepare('insert into episodes (started) values (?)').run(at).lastInsertRowid);
    },

    addTurn(episode: number, heard: string, said: string, at = Date.now()): void {
      db.prepare('insert into turns (episode, at, heard, said) values (?, ?, ?, ?)').run(episode, at, heard, said);
      db.prepare('update episodes set ended = ? where id = ?').run(at, episode);
    },

    turns(episode: number): Turn[] {
      return db.prepare('select at, heard, said from turns where episode = ? order by at').all(episode) as unknown as Turn[];
    },

    /** Conversations not summed up yet, oldest first, with their turns. */
    unsummed(): { id: number; started: number }[] {
      return db.prepare('select id, started from episodes where summed = 0 order by started').all() as unknown as { id: number; started: number }[];
    },

    /** Records a conversation's summary; one with no turns is dropped. */
    sumUp(episode: number, summary: string, feeling: string, importance: number): void {
      db.prepare('update episodes set summary = ?, feeling = ?, importance = ?, summed = 1 where id = ?')
        .run(summary, feeling, Math.max(1, Math.min(10, Math.round(importance))), episode);
      db.prepare('insert into episode_words (rowid, summary) values (?, ?)').run(episode, summary);
      // The summary is what stays: the words themselves are not kept.
      db.prepare('delete from turns where episode = ?').run(episode);
    },

    /** Keeps a memory of its own, not of a conversation: it has no end. */
    keepMoment(text: string, at = Date.now()): void {
      const id = this.openEpisode(at);
      this.sumUp(id, text, '', 4);
    },

    dropEpisode(episode: number): void {
      db.prepare('delete from turns where episode = ?').run(episode);
      db.prepare('delete from episodes where id = ?').run(episode);
    },

    /** The latest summed-up conversations, newest first. */
    recentEpisodes(limit: number): Episode[] {
      return db.prepare(`select id, started, ended, summary, feeling, importance from episodes
        where summed = 1 order by started desc limit ?`).all(limit) as unknown as Episode[];
    },

    /**
     * Older conversations that share words with `text`, scored by words in
     * common, importance and recency, best first.
     */
    searchEpisodes(text: string, limit: number, exclude: number[] = []): Episode[] {
      const words = [...new Set(text.toLowerCase().match(/[\p{L}\p{N}]{4,}/gu) ?? [])].slice(0, 12);
      if (!words.length) return [];
      const query = words.map(word => `"${word}"`).join(' OR ');
      const rows = db.prepare(`select e.id, e.started, e.ended, e.summary, e.feeling, e.importance, bm25(episode_words) as score
        from episode_words join episodes e on e.id = episode_words.rowid
        where episode_words match ? order by score limit 20`).all(query) as unknown as (Episode & { score: number })[];
      const now = Date.now();
      return rows
        .filter(row => !exclude.includes(row.id))
        .map(row => {
          const days = (now - row.started) / 86_400_000;
          // bm25 is lower for better matches; turn it into a positive relevance.
          const value = -row.score + 0.3 * row.importance + 2 * Math.exp(-days / 30);
          return { row, value };
        })
        .sort((a, b) => b.value - a.value)
        .slice(0, limit)
        .map(({ row }) => row);
    },

    /** How many conversations, and when the first one was. */
    history(): { count: number; first?: number; last?: number } {
      const row = db.prepare('select count(*) as count, min(started) as first, max(ended) as last from episodes where summed = 1 and ended is not null').get() as { count: number; first: number | null; last: number | null };
      return { count: row.count, first: row.first ?? undefined, last: row.last ?? undefined };
    },

    // Facts.

    facts(kind?: FactKind): Fact[] {
      return (kind
        ? db.prepare('select id, kind, text, created, updated from facts where kind = ? order by updated desc').all(kind)
        : db.prepare('select id, kind, text, created, updated from facts order by updated desc').all()) as unknown as Fact[];
    },

    addFact(kind: FactKind, text: string): void {
      const now = Date.now();
      db.prepare('insert into facts (kind, text, created, updated) values (?, ?, ?, ?)').run(kind, text, now, now);
    },

    updateFact(id: number, text: string): void {
      db.prepare('update facts set text = ?, updated = ? where id = ?').run(text, Date.now(), id);
    },

    forgetFact(id: number): void {
      db.prepare('delete from facts where id = ?').run(id);
    },

    // Who Anygoshi is.

    /** Its resting mood, where its feelings settle; undefined until it has one of its own. */
    baseline(): Mood | undefined {
      return getSelf('baseline') as Mood | undefined;
    },

    setBaseline(mood: Mood): void {
      setSelf('baseline', mood);
    },

    /** A small value kept across runs, by key. */
    value(key: string): unknown {
      return getSelf(`value:${key}`);
    },

    setValue(key: string, value: unknown): void {
      setSelf(`value:${key}`, value);
    },

    /** When it was last with the owner (seen or talking); undefined if never. */
    lastTogether(): number | undefined {
      const saved = getSelf('last_together') as number | undefined;
      if (saved !== undefined) return saved;
      const row = db.prepare('select max(coalesce(ended, started)) as at from episodes').get() as { at: number | null };
      return row.at ?? undefined;
    },

    setLastTogether(at: number): void {
      setSelf('last_together', at);
    },

    /** Animations it wrote, most used first. */
    animations(limit: number): SavedAnimation[] {
      return db.prepare('select name, point, body, uses from animations order by uses desc, last_used desc limit ?').all(limit) as unknown as SavedAnimation[];
    },

    /** Keeps an animation it wrote, or counts another use of one it already had. */
    useAnimation(name: string, point: string, body: string): void {
      const now = Date.now();
      if (point.trim() || body.trim()) {
        db.prepare(`insert into animations (name, point, body, created, last_used) values (?, ?, ?, ?, ?)
          on conflict(name) do update set point = excluded.point, body = excluded.body, uses = uses + 1, last_used = excluded.last_used`)
          .run(name, point, body, now, now);
      } else {
        db.prepare('update animations set uses = uses + 1, last_used = ? where name = ?').run(now, name);
      }
    },

    close(): void {
      db.close();
    },
  };
}

export type Memory = ReturnType<typeof openMemory>;
