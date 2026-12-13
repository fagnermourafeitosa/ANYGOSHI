// The example animations written in the prompt, parsed back out of it, so the
// prompt is the only place they are defined: what Claude reads is exactly what
// the body runs when Claude calls one by name.
import prompt from './prompt.md';

export interface AnimationCode {
  name: string;
  point: string;
  body: string;
}

export function exampleAnimations(): AnimationCode[] {
  const examples: AnimationCode[] = [];
  for (const [, name, text] of prompt.matchAll(/<animation name="([a-z_]+)">\n([\s\S]*?)<\/animation>/g)) {
    const point = /^point:\n([\s\S]*?)(?=^body:|$(?![\s\S]))/m.exec(text)?.[1] ?? '';
    const body = /^body:\n([\s\S]*)$/m.exec(text)?.[1] ?? '';
    examples.push({ name, point: point.trim(), body: body.trim() });
  }
  return examples;
}
