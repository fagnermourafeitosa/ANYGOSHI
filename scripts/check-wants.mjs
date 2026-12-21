import { build } from 'esbuild';
import { createRequire } from 'node:module';
import { rmSync } from 'node:fs';
import assert from 'node:assert/strict';
const out = 'dist/check-wants.cjs';
try {
  await build({ stdin: { contents: "export * from './src/company/wants'; export { outcomeIn } from './src/memory/consolidate'; export { openMemory } from './src/memory/store'; export { createLife } from './src/memory/life';", resolveDir: process.cwd() }, bundle: true, platform: 'node', packages: 'external', loader: { '.md': 'text', '.applescript': 'text' }, outfile: out });
  const { createWants, outcomeIn, openMemory, createLife } = createRequire(import.meta.url)('../' + out);
  const hour = 3_600_000;
  const born = { want: 'to know which instrument they chose.', because: 'they spoke of learning one', ask: 'Já escolheu o instrumento?', guess: 'Eu acho que vai ser violino.', picture: 'acoustic guitar', near: 'violão, música, aulas' };
  const fresh = () => {
    const kept = { want: null, memories: [], facts: [] };
    const wants = createWants({ load: () => kept.want, save: want => { kept.want = want; }, remember: text => kept.memories.push(text), keep: text => kept.facts.push(text) });
    return { kept, wants };
  };

  // Ignored, it insists in another way, waiting longer each time, then only when they come near.
  let { kept, wants } = fresh();
  assert.ok(wants.adopt(born, 0));
  assert.ok(!wants.adopt({ ...born, want: 'to know another thing' }, 1));
  assert.ok(!wants.due(false, 0.5 * hour));
  assert.ok(wants.due(true, 0.5 * hour));
  assert.ok(wants.due(false, hour));
  assert.equal(wants.attempt(hour).say, born.ask);
  assert.ok(!wants.ignored(hour + 60_000));
  assert.ok(wants.ignored(hour + 4 * 60_000));
  assert.ok(!wants.ignored(hour + 5 * 60_000));
  assert.ok(!wants.due(false, 3 * hour));
  assert.equal(wants.attempt(4 * hour).say, born.guess);
  assert.ok(!wants.due(false, 21 * hour));
  assert.ok(!wants.due(true, 22 * hour));
  assert.deepEqual(wants.attempt(22 * hour), { way: 'show', say: '', picture: born.picture });
  assert.ok(!wants.due(false, 60 * hour));
  assert.equal(wants.note('Que horas são?', 60 * hour), undefined);
  assert.match(wants.note('Hoje ouvi umas músicas boas', 60 * hour), /come near/);
  wants.answered(60 * hour);
  assert.equal(kept.want.tries.at(-1).way, 'ride');
  assert.equal(wants.note('Hoje ouvi umas músicas boas', 61 * hour), undefined);
  assert.equal(wants.current(121 * hour), undefined);
  assert.match(kept.memories[0], /without my ever getting it/);

  // Answered right after it asked: Claude knows the question, and the record keeps it.
  ({ kept, wants } = fresh());
  wants.adopt(born, 0);
  wants.attempt(hour);
  assert.match(wants.note('Vai ser piano', hour + 30_000), /Já escolheu/);
  assert.equal(wants.answered(hour + 40_000), born.ask);
  wants.settle('got', 'They chose the piano.', hour + 40_000);
  assert.equal(kept.want, null);
  assert.match(kept.memories[0], /got it\. They chose the piano/);

  // Put off, it waits for another day; refused, it stops and remembers not to insist.
  ({ kept, wants } = fresh());
  wants.adopt(born, 0);
  wants.attempt(hour);
  wants.settle('later', '', hour);
  assert.ok(!wants.due(false, 20 * hour));
  assert.ok(wants.due(false, 22 * hour));
  wants.settle('stop', '', 22 * hour);
  assert.equal(wants.current(23 * hour), undefined);
  assert.match(kept.facts[0], /does not want this brought up/);

  assert.deepEqual(outcomeIn('got: They chose the piano.'), { outcome: 'got', text: 'They chose the piano.' });
  assert.equal(outcomeIn('owner: Likes tea.'), undefined);

  // A memory of a want does not count as a conversation.
  const memory = openMemory(':memory:');
  memory.keepMoment('I wanted to know which instrument they chose.');
  assert.equal(memory.history().count, 0);
  assert.equal(memory.recentEpisodes(3).length, 1);
  assert.equal(memory.unsummed().length, 0);
  memory.close();

  // Through the reply: the outcome settles the want and is not kept as a fact.
  const life = createLife(':memory:', () => {});
  life.wants.adopt(born);
  life.record('Vai ser piano', { speech: 'Que lindo!', remember: ['got: They chose the piano.', 'owner: Plays the piano.'] });
  assert.equal(life.wants.current(), undefined);
  assert.deepEqual(life.facts().map(fact => fact.text), ['Plays the piano.']);
  console.log('Want checks passed.');
} finally {
  rmSync(out, { force: true });
}
