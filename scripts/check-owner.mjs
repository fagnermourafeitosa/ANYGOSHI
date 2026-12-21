// Checks how the owner is met and recognized, with made-up faces and a throwaway database.
import { build } from 'esbuild';
import { createRequire } from 'node:module';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import assert from 'node:assert/strict';
const out = 'dist/check-owner.cjs';
await build({
  stdin: { contents: ['company/owner','company/who','face','face-finder','memory/store','memory/life','renderer/company/identity','renderer/company/opening','renderer/face-crop','renderer/reactions'].map(m => `export * from './src/${m}';`).join('\n'), resolveDir: process.cwd() },
  bundle: true, platform: 'node', packages: 'external', loader: { '.md': 'text', '.applescript': 'text' }, outfile: out,
});
try {
  const { asksToLook, createLife, createOwner, nameFrom, createFaceReader, createFaceFinder, unit, similarity, openMemory, Identity, Opening, alignment, reactions } = createRequire(import.meta.url)('../' + out);

  for (const [text, bare, name] of [
    ['Meu nome é Marina.', false, 'Marina'], ['Eu me chamo João Pedro, e você?', false, 'João Pedro'], ['Oi, eu sou a Lia.', false, 'Lia'],
    ['Pode me chamar de Téo', false, 'Téo'], ['Sou Ana de Souza e gosto de café', false, 'Ana de Souza'], ['Marina.', true, 'Marina'], ['Oi, Marina!', true, 'Marina'],
    ['É o Caio', true, 'Caio'], ['Rui é meu nome', true, 'Rui'], ['Marina', false, undefined], ['Sou eu', true, undefined], ['Eu sou seu dono', true, undefined],
    ['Que horas são?', true, undefined], ['Timer', true, undefined], ['Sim', true, undefined], ['Hoje choveu muito', true, undefined], ['Ana Souza', true, 'Ana Souza'],
  ]) assert.equal(nameFrom(text, bare), name, text);

  // Made-up signatures: the same person varies a little, another points elsewhere.
  const person = seed => unit(Array.from({ length: 128 }, (_, i) => Math.sin(seed * 97.3 + i * (seed + 1.7))));
  const look = (face, n) => unit(face.map((v, i) => v + 0.02 * Math.sin(n * 13 + i * 7)));
  const marina = person(1), other = person(5);
  assert.ok(similarity(marina, other) < 0.2 && similarity(marina, look(marina, 2)) > 0.8);
  const looks = face => [0, 1, 2, 3, 4].map(n => look(face, n));

  const db = openMemory(':memory:');
  const names = [];
  const make = () => createOwner({ load: () => db.value('o'), save: v => db.setValue('o', v), keepName: (n, b) => names.push([n, b]) });
  const never = () => false;
  let owner = make();
  assert.equal(owner.hear('Marina', never), undefined);
  assert.ok(make().hear('Oi, meu nome é Marina', never).meet);
  // A misheard name kept without a face is corrected whether or not it is asking.
  for (const asked of [true, false]) {
    let kept = { name: 'Karina', since: 0, faces: [], days: 0, lastDay: '' };
    const renamed = [];
    const misheard = createOwner({ load: () => kept, save: v => { kept = v; }, keepName: (n, b) => renamed.push([n, b]) });
    if (asked) misheard.greeting('introduce');
    assert.ok(misheard.hear('Meu nome é Marina', never).meet);
    misheard.remember(looks(marina));
    assert.deepEqual([kept.name, kept.faces.length, renamed], ['Marina', 1, [['Marina', 'Karina']]]);
  }
  assert.deepEqual(owner.known(true), { name: undefined, face: false, available: true });
  assert.match(owner.greeting('introduce'), /se chama/);
  assert.ok(owner.asking);
  assert.equal(owner.hear('timer de dez minutos', () => true), undefined);
  assert.equal(owner.hear('hoje eu preciso muito terminar aquele trabalho antigo', never), undefined);
  assert.match(owner.hear('que horas são', never).say, /escapou/);
  const met = owner.hear('Meu nome é Mariana', never);
  assert.ok(met.meet && /Mariana/.test(met.say) && !owner.asking);
  // One look at somebody else does not spoil it.
  assert.match(owner.remember([...looks(marina), other]), /conheço os seus olhos/);
  assert.equal(owner.hear('Não, é Marina', never).say, 'Marina! Ai, que vergonha. Agora não esqueço mais.');
  assert.deepEqual(names, [['Mariana', undefined], ['Marina', 'Mariana']]);
  owner = make();
  assert.deepEqual(owner.known(true), { name: 'Marina', face: true, available: true });
  assert.ok(owner.score(look(marina, 9)) > 0.8 && owner.score(other) < 0.2);

  for (const longing of [0, 0.2, 0.5, 0.9]) assert.match(owner.greeting('owner', longing), /Marina/);
  assert.match(owner.greeting('owner', 0.9), /falta|saudade/);
  assert.equal(owner.asking, false);
  assert.match(owner.greeting('nobody'), /Marina/);
  assert.equal(owner.note(), undefined);
  owner.see('owner', Date.now() + 86_400_000);
  assert.equal(owner.owner().days, 2);
  assert.match(owner.note(), /recognize.*Marina.*2 days/);
  assert.equal(owner.note(), undefined);
  owner.see('stranger');
  assert.match(owner.greeting('stranger'), /Marina/);
  assert.match(owner.note(), /not your owner/);
  assert.match(owner.note(), /not your owner/);
  assert.equal(owner.hear('Meu nome é Rui', never), undefined);
  assert.equal(owner.owner().name, 'Marina');
  // Claiming to be the owner with another face does not work; with a similar one it does.
  owner.greeting('stranger');
  assert.ok(owner.hear('Sou eu, Marina', never).meet);
  assert.match(owner.remember(looks(other)), /não são os olhos/);
  assert.equal(owner.owner().faces.length, 1);
  for (let i = 0; i < 4; i++) {
    owner.greeting('unsure');
    assert.ok(owner.hear('Sim', never).meet);
    owner.remember(looks(look(marina, 20 + i)));
  }
  assert.equal(owner.owner().faces.length, 3);
  owner.greeting('stranger');
  assert.equal(owner.hear('Não, não sou eu', never), undefined);
  owner.forget();
  assert.equal(owner.owner(), undefined);
  // Without a face, the name stays and it asks again.
  owner.greeting('introduce');
  owner.hear('Lia', never);
  assert.match(owner.remember([]), /não consegui te ver/);
  assert.match(owner.greeting('introduce'), /Lia/);
  assert.match(owner.hear('não', never).say, /chama/);
  assert.match(owner.hear('agora não', never).say, /Tudo bem/);
  // Taken for a stranger, they can still say who they are, and then they are the owner.
  let kept = { name: 'Marina', since: 0, faces: [marina], days: 1, lastDay: '' };
  const taken = createOwner({ load: () => kept, save: v => { kept = v; }, keepName() {} });
  taken.see('stranger');
  assert.equal(taken.hear('Eu quero água', never), undefined);
  assert.ok(taken.withStranger && taken.hear('Sou eu, Marina', never).meet);
  taken.remember(looks(marina));
  assert.equal(taken.withStranger, false);
  assert.match(taken.hear('Meu nome é Mariana', never).say, /^Mariana!/);
  assert.equal(kept.name, 'Mariana');
  // A name one letter off from the one memory knows is taken as that one.
  const file = join(mkdtempSync(join(tmpdir(), 'anygoshi-')), 'memory.sqlite');
  const facts = openMemory(file);
  facts.addFact('owner', 'Marina likes tea.');
  facts.close();
  const life = createLife(file, () => {});
  life.keepName('Karina');
  assert.deepEqual(['Karina', 'Marina', 'Rui', 'Sabrina'].map(life.spellName), ['Marina', 'Marina', 'Rui', 'Sabrina']);
  for (const [text, asks] of [['Olha pra mim', true], ['Você está me vendo?', true], ['Me reconhece?', true], ['Liga a câmera', true], ['Não olha pra mim', false], ['Olha que dia bonito', false], ['Olha para mim e me conta tudo sobre a história de Roma', false]]) {
    assert.equal(asksToLook(text), asks, text);
  }
  db.close();

  // Faces across frames: the owner is chosen even when someone else is bigger.
  const identity = new Identity();
  const run = (from, to, faces, scoreOf) => {
    let last; const news = [];
    for (let i = from; i < to; i++) {
      const now = i * 0.15, frame = faces.map(face => ({ ...face }));
      last = identity.update(frame, now);
      for (const { id, face } of identity.due(frame, now)) identity.score(id, scoreOf(face));
      const sight = identity.news(now); if (sight) news.push(sight);
    }
    return { ...last, news };
  };
  const big = { x: 0.7, y: 0.5, size: 0.4 }, small = { x: 0.2, y: 0.5, size: 0.2 };
  const both = run(0, 40, [big, small], face => face.x < 0.5 ? 0.7 : 0.1);
  assert.ok(both.who === 'owner' && both.face.x === 0.2);
  assert.deepEqual(both.news, ['owner']);
  assert.deepEqual(run(60, 100, [big], () => 0.1).news, ['stranger']);
  assert.deepEqual(run(100, 160, [], () => 0).news, ['nobody']);
  assert.equal(run(200, 260, [big], () => 0.33).who, undefined);
  // Looking away most of the time, but once straight at the camera: not a stranger.
  let looked = 0;
  assert.notEqual(run(300, 340, [big], () => looked++ % 5 ? 0.1 : 0.6).who, 'stranger');

  const open = (known, face, who, seconds) => {
    const opening = new Opening(known);
    for (let t = 0; t < seconds; t += 0.15) { const arrival = opening.sample(face, who, t); if (arrival) return arrival; }
  };
  const knows = { name: 'Marina', face: true, available: true };
  assert.equal(open(knows, true, 'owner', 1), 'owner');
  assert.equal(open(knows, true, 'stranger', 1), 'stranger');
  assert.equal(open(knows, false, undefined, 7), undefined);
  assert.equal(open(knows, false, undefined, 9), 'nobody');
  assert.equal(open(knows, true, undefined, 12), 'unsure');
  assert.equal(open({ face: false, available: true }, true, undefined, 20), undefined);
  assert.equal(open({ name: 'Marina', face: false, available: false }, true, undefined, 5), 'someone');
  const late = new Opening(knows);
  late.done('nobody');
  assert.equal(late.sample(true, 'owner', 0), 'owner');
  late.done('owner');
  assert.equal(late.sample(true, 'stranger', 1), undefined);

  // The crop puts a tilted, bigger face on the trained places.
  const turn = (x, y) => ({ x: 200 + 2 * (x * Math.cos(0.3) - y * Math.sin(0.3)), y: 90 + 2 * (x * Math.sin(0.3) + y * Math.cos(0.3)) });
  const m = alignment([{ type: 'mouth', locations: [turn(56.14, 92.28)] }, { type: 'eye', locations: [turn(73.53, 51.5)] }, { type: 'eye', locations: [turn(38.29, 51.7)] }]);
  const eye = turn(38.29, 51.7);
  assert.ok(Math.hypot(m[0] * eye.x + m[2] * eye.y + m[4] - 38.29, m[1] * eye.x + m[3] * eye.y + m[5] - 51.7) < 0.01);
  assert.equal(alignment([]), undefined);
  for (const trigger of ['stranger_seen', 'nobody_here']) assert.ok(reactions.some(reaction => reaction.trigger === trigger));

  const reader = createFaceReader('vendor/sface/sface.onnx');
  if (reader.available()) {
    const face = await reader.read(new Uint8ClampedArray(112 * 112 * 4).fill(120));
    assert.ok(face.length === 128 && Math.abs(Math.hypot(...face) - 1) < 1e-6);
    await assert.rejects(reader.read(new Uint8ClampedArray(10)));
  }
  const finder = createFaceFinder('vendor/yunet/yunet.onnx');
  if (finder.available()) {
    assert.deepEqual(await finder.find(new Uint8ClampedArray(320 * 240 * 4).fill(120), 320), []);
    await assert.rejects(finder.find(new Uint8ClampedArray(10), 320));
    await assert.rejects(finder.find(new Uint8ClampedArray(640 * 480 * 4), 640));
  }
  console.log('Owner checks passed.');
} finally { rmSync(out, { force: true }); }
