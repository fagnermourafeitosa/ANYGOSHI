import { build } from 'esbuild';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';

const dir = mkdtempSync(join(tmpdir(), 'anygoshi-test-'));
const out = 'dist/check-voice.cjs';
try {
  await build({ stdin: { contents: "export * from './src/renderer/recording'; export * from './src/native-voice'; export * from './src/usage'; export * from './src/vad';", resolveDir: process.cwd() }, bundle: true, platform: 'node', packages: 'external', outfile: out });
  const { VoiceListener, transcribe, configureMeter, whisperAvailable, hasSpeech } = createRequire(import.meta.url)('../' + out);
  assert.equal(await hasSpeech(new ArrayBuffer(32044)), false);
  for (const phrase of ['Sim', 'Não', 'Oi', 'Tá bom', 'Anygoshi, coloca um timer de quinze minutos', 'Começar um pomodoro', 'Me lembra amanhã às dez e meia']) {
    const file = join(dir,'voice.wav');
    execFileSync('say',['-v','Luciana','-r','180','-o',file,'--file-format=WAVE','--data-format=LEI16@16000',phrase]);
    const bytes = readFileSync(file);
    const start = bytes.indexOf('data') + 8;
    const samples = new Float32Array(8192 + (bytes.length-start)/2 + 48000);
    for(let i=start; i+1<bytes.length; i+=2) samples[8192+(i-start)/2] = bytes.readInt16LE(i)/32768;
    let audio;
    const listener = new VoiceListener({ onSpeechStart(){}, onLevel(){}, onDiscard(){}, onUtterance(wav){ audio=wav; } });
    for(let i=0; i+1024<samples.length; i+=1024) listener.add(samples.slice(i,i+1024));
    assert.ok(audio, phrase);
    console.log(phrase);
    for (const recognition of whisperAvailable() ? ['apple','whisper'] : ['apple']) {
      configureMeter({ value: () => ({recognition}) });
      const start = performance.now();
      const text = await transcribe(audio, new AbortController().signal);
      console.log(recognition, Math.round(performance.now()-start), text);
    }
  }
} finally {
  rmSync(dir,{recursive:true,force:true});
  rmSync(out,{force:true});
}
