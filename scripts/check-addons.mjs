import { build } from 'esbuild';
import { createRequire } from 'node:module';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import assert from 'node:assert/strict';
const out = 'dist/check-addons.cjs';
const dir = mkdtempSync(join(tmpdir(), 'anygoshi-test-'));
try {
  await build({ stdin: { contents: "export * from './src/addons'; export { sayTime } from './src/addons/clock';", resolveDir: process.cwd() }, bundle: true, platform: 'node', packages: 'external', loader: { '.applescript': 'text' }, outfile: out });
  const { createAddons, sayTime } = createRequire(import.meta.url)('../' + out);
  mkdirSync(join(dir, 'gallery'));
  writeFileSync(join(dir, 'gallery/1.png'), 'x');
  const items = [{ name: 'Marta', plain: 'marta', file: '1.png', bounds: { x: 0, y: 0, width: 1, height: 1 }, aspectRatio: 1, at: 1 }];
  const said = [];
  let online = true;
  const addons = createAddons({ say: text => said.push(text), show() {}, load: key => key === 'addon:gallery:items' ? items : undefined, save() {}, present: () => true, locate: async () => undefined, online: () => online, folder: name => join(dir, name) });

  // Only asking for a photo takes one.
  for (const text of ['Tira uma foto minha', 'Faz uma selfie', 'Bate um retrato meu', 'Me fotografa']) assert.ok(addons.hear(text)?.look, text);
  for (const text of ['Como eu faço pra guardar uma foto?', 'Monstra a foto da Marta', 'Gostei dessa foto']) assert.equal(addons.hear(text), undefined, text);

  // What the timer is for is not stopping it.
  assert.match(addons.hear('Timer de cinco minutos para tirar o pão').say, /5 minutos/);
  assert.match(addons.notes(), /tirar o pão/);
  assert.equal(addons.hear('Para o timer').say, 'Cancelado: tirar o pão.');
  assert.equal(addons.hear('Para o timer').missed, true);

  // A name close to a kept one is that one misheard, a word goes to Claude, and so does another name, unless nothing may leave the Mac.
  for (const text of ['Mostra a Marca', 'Mostre a Marca pra mim']) {
    assert.equal(addons.hear(text).form.label, 'Marta', text);
    assert.equal(addons.hear(text).say, 'Achei: Marta.');
  }
  assert.equal(addons.hear('Mostra a marca'), undefined);
  assert.equal(addons.hear('Mostra a Paula, por favor'), undefined);
  online = false;
  assert.match(addons.hear('Mostra a Paula, por favor').say, /foto de Paula\./);
  online = true;

  // Claude's rewording: the picture comes back, and only failures are said.
  assert.equal(addons.run('mostra foto de Marta').form.label, 'Marta');
  assert.equal(addons.run('mostra foto de Marca').form.label, 'Marta');
  assert.deepEqual(said, []);
  // A person the reply already shows from the web is not called missing.
  assert.deepEqual(addons.run('mostra foto de Paula', true), {});
  assert.deepEqual(said, []);
  addons.run('cancela o timer');
  addons.run('faz um café');
  assert.deepEqual(said, ['Não tem nada marcado.', 'Não consegui fazer isso.']);

  const at = (hour, minute) => sayTime(new Date(2026, 0, 1, hour, minute));
  assert.deepEqual([at(18, 56), at(13, 0), at(0, 5), at(12, 30), at(14, 0)],
    ['São 6 e 56 da noite.', 'É uma da tarde.', 'É meia-noite e 5.', 'É meio-dia e 30.', 'São duas da tarde.']);
  assert.ok(addons.hear('Que horas são?').say);
  assert.ok(addons.hear('Que dia é hoje?').say);
  assert.equal(addons.hear('Que horas é o jogo do Brasil?'), undefined);

  // The clock by voice: a glance with the time, or kept until asked to leave.
  assert.equal(addons.hear('Que horas são?').clock, 'glance');
  assert.equal(addons.hear('Pode voltar'), undefined);
  for (const text of ['Mostre o Relógio.', 'Vira relógio', 'Vira um relógio', 'Mostra o Relógio pra mim', 'Quero ver o relógio', 'Fica no modo relógio', 'Relógio', 'Vira relojo']) assert.equal(addons.hear(text)?.clock, 'keep', text);
  assert.equal(addons.hear('Pode voltar').clock, 'leave');
  assert.equal(addons.hear('Pode voltar'), undefined);
  assert.equal(addons.hear('Tira o relógio').clock, 'leave');
  for (const text of ['Mostra um relógio de pulso', 'Comprei um relógio', 'Mostra a foto do relógio']) assert.equal(addons.hear(text)?.clock, undefined, text);
  assert.equal(addons.run('vira relógio').clock, 'keep');
  said.length = 0;
  assert.equal(addons.run('que horas são').clock, 'glance');
  assert.match(said[0], /^(?:São|É) /);
  // Asking about the pomodoro does not start one.
  for (const text of ['O que é um pomodoro?', 'Como eu uso o pomodoro?', 'Você sabe fazer pomodoro?']) assert.equal(addons.hear(text), undefined, text);
  assert.match(addons.hear("Abre o promo d'ouro").say, /Pomodoro aberto/);
  console.log('Addon checks passed.');
} finally {
  rmSync(dir, { recursive: true, force: true });
  rmSync(out, { force: true });
}
// A pomodoro left open would keep the process alive for its whole focus.
process.exit(process.exitCode);
