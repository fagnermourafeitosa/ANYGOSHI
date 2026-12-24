import { build } from 'esbuild';
import { rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';

const out = 'dist/check-voice.cjs';
try {
  await build({ stdin: { contents: "export * from './src/renderer/recording'; export * from './src/transcribe'; export * from './src/kokoro'; export * from './src/vad';", resolveDir: process.cwd() }, bundle: true, platform: 'node', packages: 'external', outfile: out });
  const { VoiceListener, transcribe, kokoro, hasSpeech } = createRequire(import.meta.url)('../' + out);
  assert.equal(await hasSpeech(new ArrayBuffer(32044)), false);
  for (const phrase of ['Sim', 'Não', 'Oi', 'Tá bom', 'Anygoshi, coloca um timer de quinze minutos', 'Começar um pomodoro', 'Me lembra amanhã às dez e meia']) {
    // Kokoro speaks at 24 kHz and the microphone records at 16: two samples for every three.
    const spoken = (await kokoro(phrase, 'dora', new AbortController().signal)).subarray(44);
    const length = Math.floor(spoken.length / 2 / 1.5) - 1;
    const samples = new Float32Array(8192 + length + 48000);
    for (let i = 0; i < length; i++) {
      const at = Math.floor(i * 1.5), part = i * 1.5 - at;
      samples[8192 + i] = (spoken.readInt16LE(2 * at) * (1 - part) + spoken.readInt16LE(2 * at + 2) * part) / 32768;
    }
    let audio;
    const listener = new VoiceListener({ onSpeechStart(){}, onLevel(){}, onDiscard(){}, onUtterance(wav){ audio=wav; } });
    for(let i=0; i+1024<samples.length; i+=1024) listener.add(samples.slice(i,i+1024));
    assert.ok(audio, phrase);
    const start = performance.now();
    const text = await transcribe(audio, new AbortController().signal);
    console.log(phrase, '→', text, Math.round(performance.now() - start), 'ms');
    assert.ok(text, phrase);
  }
} finally {
  rmSync(out,{force:true});
}
