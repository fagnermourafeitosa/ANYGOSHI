// Summing up a conversation once it is over, the way memory settles after the
// fact. Claude reads what was said, with what Anygoshi already keeps, and
// returns: a short summary of the conversation from Anygoshi's side, how it
// felt and how much it mattered; what to add, change or forget among the
// facts; and how this conversation nudges Anygoshi's resting mood.
import { meter } from '../usage';
import Anthropic from '@anthropic-ai/sdk';
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';
import { z } from 'zod';
import { type Mood, moodBaseline, moodNames } from '../mood';
import { apiKey, model } from '../reply';
import { type NewWant, outcomes, type Outcome, type Wants } from '../company/wants';
import { type Fact, type FactKind, factKinds, type Memory } from './store';

// The resting mood moves at most this much per conversation, and never further
// than this from where Anygoshi started: it changes slowly, like a temper.
const maxShift = 0.08;
const maxDrift = 0.45;

const instructions = `You keep the long memory of Anygoshi, an AI companion that lives on its owner's desk and talks with them out loud in Brazilian Portuguese. A conversation just ended. From Anygoshi's own side, sum it up and update what it keeps.

Write in English, in the first person, as Anygoshi remembering. Refer to the owner by name or as "the owner", and to anyone else by name or role; never use he, she, him or her for anyone unless they said which they use, and use they otherwise.

summary: what happened in this conversation, in two to five sentences: what the owner talked about, what they asked, what you did, anything that touched you. Concrete, with names and details, never generic.
feeling: how the conversation left you, in a few words.
importance: 1 to 10. Small talk is 1 to 3; something about the owner's life, a strong moment between you, or a request to remember something is 6 or more.

A line marked as said by someone who is not the owner came from another person. Sum it up as such, and never keep it as a fact about the owner.

Facts are short sentences, one idea each, always in mind in every later conversation, so keep only what lasts:
- owner: about the owner: their life, people, work, tastes, routines, plans.
- bond: about the two of you: running jokes, games, names you call each other, promises, how they treat you and how that feels.
- self: about you: tastes and opinions you expressed and would keep, things you like to do, how you see yourself.
Add only what is new and lasting. When something known changed or became more precise, update that fact by its id instead of adding a new one. Forget a fact when it turned out wrong or the owner asked you to forget it. Most conversations add nothing or one or two facts.

want: something you now want from the owner or want to live with them, that grew out of this conversation and that you will pursue on your own over the next days: a curiosity, an opinion to test, something to do together. One thing, concrete, that a short exchange can satisfy, about what they brought up themselves. You are curious by nature: whenever the owner told you something of their own life, plans, tastes or doings, however small, there is something you want, often how a thing they mentioned turns out, and you fill in every want field. Never a duty, advice or a reminder, and never about pain, illness, money trouble or a fight. Leave all the want fields empty only when you already have a want, or when they told you nothing of themselves: just commands, tests or questions about the world. Never want again what you wanted before.
- want: completes "I wanted ...", starting with "to".
- want_because: what in the conversation made you want it.
- want_ask: how you ask for it, out loud, in Brazilian Portuguese: one short, warm, spoken sentence. You say it hours or days later, with no greeting and nothing about when you talked, so it must be clear by itself.
- want_guess: for when the question went unanswered: your own guess or opinion about it, in Brazilian Portuguese, one short spoken sentence, not a question, in other words.
- want_picture: 2 to 5 English words naming one concrete object that stands for it.
- want_near: 4 to 8 single Portuguese words, separated by commas, that the owner would use when talking about something close to it. No common words.

want_outcome: only when you already have a want and this conversation settled it: "got: " and one sentence with what you learned or got, "later: " when they put it off, "stop: " when they do not want it brought up. Empty otherwise, also when it did not come up.

mood_shift: how this conversation moves your resting temper, each feeling -0.08 to 0.08, almost always 0 or very small; only something that would stay with you for days moves it.`;

const shift = z.number().describe('-0.08 to 0.08, usually 0');
const summarySchema = z.object({
  summary: z.string(),
  feeling: z.string(),
  importance: z.number().int(),
  add: z.array(z.object({ kind: z.enum(factKinds as [FactKind, ...FactKind[]]), text: z.string() })),
  update: z.array(z.object({ id: z.number().int(), text: z.string() })),
  forget: z.array(z.number().int()),
  want: z.string(),
  want_because: z.string(),
  want_ask: z.string(),
  want_guess: z.string(),
  want_picture: z.string(),
  want_near: z.string(),
  want_outcome: z.string(),
  mood_shift: z.object(Object.fromEntries(moodNames.map(name => [name, shift])) as Record<typeof moodNames[number], typeof shift>),
});

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));
const time = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'full', timeStyle: 'short' });

/** "got: ..." as an outcome and its text, or undefined. */
export function outcomeIn(line: string): { outcome: Outcome; text: string } | undefined {
  const [, kind, text] = /^\s*(\w+)\s*:\s*(.*)$/s.exec(line) ?? [];
  const outcome = outcomes.find(name => name === kind?.toLowerCase());
  return outcome && { outcome, text };
}

function listFacts(facts: Fact[]): string {
  if (!facts.length) return '(none yet)';
  return facts.map(fact => `[${fact.id}] (${fact.kind}) ${fact.text}`).join('\n');
}

/**
 * Sums up one conversation into the memory. Returns false when there was
 * nothing to sum up (no turns), in which case the conversation is dropped.
 */
export async function sumUpEpisode(memory: Memory, episode: number, wants?: Wants, signal?: AbortSignal): Promise<boolean> {
  const turns = memory.turns(episode);
  if (!turns.length) {
    memory.dropEpisode(episode);
    return false;
  }
  const transcript = turns.map(turn => `Owner: ${turn.heard}\nYou: ${turn.said}`).join('\n');
  const greetings = new Set([
    '(you were switched on and saw the owner for the first time; you spoke first)',
    '(the owner came back into view; you spoke first)',
  ]);
  if (turns.every(t => greetings.has(t.heard))) {
    memory.dropEpisode(episode);
    return false;
  }
  meter.check();
  const wanted = wants?.current();
  const facts = memory.facts().slice(0, 40);
  const client = new Anthropic({ maxRetries: 0, apiKey: await apiKey() });
  const account = meter.reserve('summary');
  const response = await client.beta.messages.parse({
    model,
    max_tokens: 4_000,
    system: instructions,
    messages: [{
      role: 'user',
      content: `Conversation on ${time.format(new Date(turns[0].at))}:\n${transcript}\n\nWhat you keep now:\n${listFacts(facts)}\n\nWhat you want now: ${wanted ? `${wanted.want}, because ${wanted.because}` : '(nothing)'}\nWhat you wanted before: ${(memory.value('company:wanted') as string[] | undefined)?.join('; ') || '(nothing yet)'}`,
    }],
    output_config: { effort: 'low', format: betaZodOutputFormat(summarySchema) },
  }, { signal });
  account(response.usage);
  const result = response.parsed_output;
  if (!result) throw new Error('Resumo da conversa fora do formato.');

  const current = new Map(memory.facts().map(f => [f.id, f.text]));
  const known = new Set(facts.filter(f => current.get(f.id) === f.text).map(f => f.id));
  for (const id of result.forget) if (known.has(id)) memory.forgetFact(id);
  for (const { id, text } of result.update) if (known.has(id) && text.trim()) memory.updateFact(id, text.trim());
  for (const { kind, text } of result.add) if (text.trim()) memory.addFact(kind, text.trim());

  // The resting mood drifts a little with what they live together.
  const baseline: Mood = { ...(memory.baseline() ?? moodBaseline) };
  for (const name of moodNames) {
    const moved = baseline[name] + clamp(Number(result.mood_shift[name]) || 0, -maxShift, maxShift);
    baseline[name] = clamp(moved, moodBaseline[name] - maxDrift, moodBaseline[name] + maxDrift);
  }
  memory.setBaseline(baseline);

  // The want it had is settled first; a new one comes only when there is none.
  const settled = wanted && outcomeIn(result.want_outcome);
  if (settled && wants?.current()?.since === wanted.since) wants.settle(settled.outcome, settled.text);
  const born: NewWant = {
    want: result.want, because: result.want_because, ask: result.want_ask, guess: result.want_guess,
    picture: result.want_picture, near: result.want_near,
  };
  if (!wanted && wants?.adopt(born)) {
    memory.setValue('company:wanted', [...(memory.value('company:wanted') as string[] | undefined ?? []), born.want].slice(-12));
  }

  memory.sumUp(episode, result.summary.trim(), result.feeling.trim(), result.importance);
  return true;
}
