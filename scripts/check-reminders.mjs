// Reminders, where Anygoshi is and the weather, with no network, microphone or Claude.
import { build } from 'esbuild';
import { createRequire } from 'node:module';
import { rmSync } from 'node:fs';
import assert from 'node:assert/strict';
const out = 'dist/check-reminders.cjs';
const hour = 3_600_000;
try {
  await build({ stdin: { contents: "export * from './src/addons'; export * from './src/addons/when'; export * from './src/addons/weather'; export { words } from './src/addons/words'; export * from './src/location';", resolveDir: process.cwd() }, bundle: true, platform: 'node', packages: 'external', loader: { '.applescript': 'text' }, outfile: out });
  const { createAddons, findWhen, sayWhen, askedWeather, tellWeather, words, createLocator } = createRequire(import.meta.url)('../' + out);

  // Monday, 21 December 2026, 19:30.
  const now = new Date(2026, 11, 21, 19, 30);
  const when = (text, bare) => { const found = findWhen(text, now, bare); return found && sayWhen(found.at, now); };
  for (const [text, said] of [
    ['daqui a 15 minutos', 'às 7 e 45 da noite'], ['em meia hora', 'às 8 da noite'], ['em uma hora e meia', 'às 9 da noite'],
    ['daqui a duas horas e dez minutos', 'às 9 e 40 da noite'], ['daqui a 2 dias', 'quarta-feira às 7 e 30 da noite'],
    ['amanhã às 10', 'amanhã às 10 da manhã'], ['amanhã às três', 'amanhã às 3 da tarde'], ['amanhã às 3 da manhã', 'amanhã às 3 da madrugada'],
    ['sexta às 10 e meia', 'sexta-feira às 10 e 30 da manhã'], ['na sexta-feira à noite', 'sexta-feira às 8 da noite'],
    ['às 8', 'às 8 da noite'], ['às 8 da manhã', 'amanhã às 8 da manhã'], ['às 7', 'amanhã às 7 da manhã'], ['hoje às 22h15', 'às 10 e 15 da noite'],
    ['20:45', 'às 8 e 45 da noite'], ['dia 25 ao meio-dia', 'sexta-feira ao meio-dia'], ['dia 3 de janeiro às 9', 'dia 3 de janeiro às 9 da manhã'],
    ['depois de amanhã de manhã', 'quarta-feira às 9 da manhã'], ['segunda às 9', 'dia 28 de dezembro às 9 da manhã'], ['segunda às 9 da noite', 'às 9 da noite'],
    ['meia-noite', 'amanhã à meia-noite'], ['amanhã à uma da tarde', 'amanhã à uma da tarde'], ['25/12 às 14h', 'sexta-feira às duas da tarde'],
  ]) assert.equal(when(text), said, text);
  assert.ok(findWhen('hoje às 8 da manhã', now).at < now.getTime());
  for (const text of ['comprar as 3 caixas', 'gosto da segunda vez', 'bom dia', 'às 45']) assert.equal(when(text), undefined, text);

  const make = (store = {}, present = () => true) => {
    const said = [];
    const addons = createAddons({ say: text => said.push(text), show() {}, load: key => store[key], save: (key, value) => { store[key] = value; }, present, locate: async () => undefined, online: () => true, folder: () => '/tmp' });
    return { said, store, addons, items: () => store['addon:reminders:items'] ?? [], hear: text => addons.hear(text)?.say };
  };
  const messages = [
    ['Me lembra amanhã às 10 de ligar pro banco', 'ligar pro banco'], ['Me avisa em 15 minutos para tirar o bolo', 'tirar o bolo'],
    ['Me lembra de pagar a luz na sexta às 3 da tarde', 'pagar a luz'], ['Anygoshi, me lembre daqui a 20 minutos que a reunião começa.', 'a reunião começa'],
    ['Lembrete para amanhã às 9: levar o lixo', 'levar o lixo'], ['Coloca um timer de cinco minutos', ''], ['Me avisa daqui a 1 hora', ''],
    ['Cria um lembrete de buscar as 3 caixas amanhã às 8 da manhã', 'buscar as 3 caixas'], ['Me lembra, por favor, de ligar para minha mãe às 8 da noite', 'ligar para minha mãe'],
    ['Amanhã às 10 me lembra de regar as plantas', 'regar as plantas'], ['Me acorda amanhã às 7', ''], ['me avisa em quinta às três da tarde para ligar pra Dona Célia', 'ligar pra Dona Célia'],
  ];
  const many = make();
  for (const [text, message] of messages) {
    const before = many.items().length;
    assert.match(many.hear(text) ?? '', /^Combinado/, text);
    assert.equal(many.items().length, before + 1, text);
    assert.ok(many.items().some(item => item.message === message), `${text} → ${JSON.stringify(many.items().map(item => item.message))}`);
  }
  assert.match(many.hear('O que você tem para me lembrar?'), /^São 12: .*; e mais 7\.$/);
  assert.match(many.addons.notes(), /tirar o bolo/);
  // Which one: by what it says, by the hour, or asked.
  assert.equal(many.hear('Cancela o lembrete do banco'), 'Cancelado: ligar pro banco.');
  assert.equal(many.hear('Cancela o lembrete da minha mãe'), 'Cancelado: ligar para sua mãe.');
  assert.equal(many.hear('Esquece o lembrete do dentista'), 'Não achei esse lembrete.');
  assert.match(many.hear('Cancela o lembrete'), /^Qual deles\?/);
  assert.equal(many.hear('O do lixo'), 'Cancelado: levar o lixo.');
  assert.equal(many.hear('Cancela todos os lembretes'), 'Cancelei os 9.');
  assert.equal(many.hear('Quais são os meus lembretes?'), 'Não tem nada marcado.');
  // With no moment it asks, and the answer completes it.
  assert.equal(many.hear('Me lembra de comprar pão'), 'Quando?');
  assert.match(many.hear('Amanhã às 9'), /^Combinado, amanhã às 9 da manhã: comprar pão\.$/);
  // Talk about remembering, and what it cannot do.
  for (const text of ['Me lembra quem foi Santos Dumont', 'Você lembra da minha viagem?', 'Eu te avisei às 10', 'Lembrei de você ontem', 'Que horas são os jogos amanhã?', 'Amanhã às 9']) assert.equal(many.addons.hear(text), undefined, text);
  assert.match(many.hear('Me lembra todo dia às 8 de beber água'), /repetir/);
  assert.equal(many.hear('Me lembra hoje às 0h10 de dormir'), 'Esse horário já passou.');

  // Kept across runs; what went by meanwhile is said once someone is there.
  let there = false;
  const store = { 'addon:reminders:items': [{ at: Date.now() - 3 * 24 * hour, message: 'ligar para meu banco' }, { at: Date.now() + 1_000, message: 'tirar o bolo', totalMs: 60_000 }, { at: 'x' }] };
  const later = make(store, () => there);
  await new Promise(resolve => setTimeout(resolve, 3_500));
  assert.deepEqual(later.said, []);
  assert.equal(later.items().length || store['addon:reminders:items'].length, 3);
  there = true;
  await new Promise(resolve => setTimeout(resolve, 3_500));
  assert.match(later.said[0], /^Era para eu te lembrar .*: ligar para seu banco\.$/);
  assert.equal(later.said[1], 'Ó, deu o tempo: tirar o bolo.');
  assert.deepEqual(later.items(), []);

  // The weather: what is asked, and what is let through.
  const ask = text => askedWeather(words(text).plain, now);
  assert.deepEqual(ask('Vai chover?'), { about: 'rain' });
  assert.deepEqual(ask('Mostre o clima agora.'), { about: 'weather' });
  assert.deepEqual(ask('Será que vai chover amanhã à tarde?'), { about: 'rain', ahead: 1, part: 'tarde' });
  assert.deepEqual(ask('Como vai estar o tempo na sexta?'), { about: 'weather', ahead: 4 });
  assert.deepEqual(ask('Vai chover no fim de semana?'), { about: 'rain', ahead: 5, days: 2 });
  assert.deepEqual(ask('Vai chover hoje à noite?'), { about: 'rain', part: 'noite' });
  for (const text of ['Qual a previsão do tempo?', 'Como está o clima?', 'Quantos graus está fazendo?', 'Tá frio lá fora?', 'Preciso levar guarda-chuva?', 'Está chovendo?', 'Previsão do tempo para amanhã', 'Quero saber se vai chover']) assert.ok(ask(text), text);
  assert.deepEqual(ask('Vai chover em São Paulo amanhã?'), { about: 'rain', ahead: 1, town: { before: 'em', name: 'sao paulo' } });
  assert.deepEqual(ask('Como está o tempo lá no Rio de Janeiro?'), { about: 'weather', town: { before: 'no', name: 'rio de janeiro' } });
  for (const text of ['Ontem choveu muito', 'Quanto tempo falta?', 'O clima aqui em casa está pesado', 'Estou com frio', 'Para o tempo', 'Mostra o sol']) assert.equal(ask(text), undefined, text);

  const day = (date, make) => Array.from({ length: 24 }, (_, index) => ({ at: `${date}T${String(index).padStart(2, '0')}`, celsius: 24, chance: 5, code: 1, ...make?.(index) }));
  const forecast = { now: { at: '2026-12-21T19', celsius: 27.6, code: 0, day: false }, hours: [...day('2026-12-21'), ...day('2026-12-22', index => index === 15 ? { chance: 80, code: 63, celsius: 30 } : {})] };
  assert.deepEqual(tellWeather({ about: 'rain' }, forecast), { say: 'Acho que não chove mais hoje. Só 5 por cento de chance.', sky: 'moon' });
  assert.deepEqual(tellWeather({ about: 'rain', ahead: 1 }, forecast), { say: 'Amanhã deve chover: 80 por cento de chance, por volta das 3 da tarde.', sky: 'rain' });
  assert.equal(tellWeather({ about: 'weather' }, forecast).say, 'Agora faz 28 graus, com céu limpo.');
  assert.equal(tellWeather({ about: 'weather', ahead: 1 }, forecast).say, 'Amanhã: chuva, de 24 a 30 graus. Deve chover: 80 por cento de chance, por volta das 3 da tarde.');
  assert.equal(tellWeather({ about: 'rain', ahead: 5 }, forecast).say, 'Não tenho a previsão desse dia.');
  const lost = await many.addons.hear('Vai chover?').later;
  assert.match(lost.say, /localização/);

  // Where it is: the screen first, then the Mac, and never more exact than a kilometer.
  const recife = { latitude: -8.05428, longitude: -34.8813 };
  const mac = async () => ({ latitude: 1, longitude: 1 });
  let locator = createLocator({ askScreen: () => { setTimeout(() => locator.answer(recife), 5); return true; }, mac });
  assert.deepEqual(await locator.locate(), { latitude: -8.05, longitude: -34.88 });
  locator = createLocator({ askScreen: () => { setTimeout(() => locator.answer('unavailable'), 5); return true; }, mac });
  assert.deepEqual(await locator.locate(), { latitude: 1, longitude: 1 });
  locator = createLocator({ askScreen: () => true, screenMs: 20, mac });
  assert.deepEqual(await locator.locate(), { latitude: 1, longitude: 1 });
  // The owner takes long to allow it: this question goes unanswered, the next one is served.
  locator = createLocator({ askScreen: () => { setTimeout(() => locator.answer('asking'), 5); return true; }, screenMs: 20, patienceMs: 60, mac });
  assert.equal(await locator.locate(), undefined);
  locator.answer(recife);
  assert.deepEqual(await locator.locate(), { latitude: -8.05, longitude: -34.88 });
  assert.throws(() => locator.answer({ latitude: 200, longitude: 0 }));
  console.log('Reminder, place and weather checks passed.');
} finally {
  rmSync(out, { force: true });
}
process.exit(process.exitCode);
