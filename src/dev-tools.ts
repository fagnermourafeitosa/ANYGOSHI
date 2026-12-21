// The local tools of dev mode, run by the app when Claude calls them: glob,
// grep and read, shaped like a coding harness's, over Anygoshi's own code and research, keep a draft of an idea, and
// write a proposal as a spec. Nothing else. Reading is confined to the folders
// below; writing only creates specs and creates or appends to drafts in
// specs/drafts/, never deletes or touches code. implement_spec hands a spec to
// a background Claude Code session on a branch of its own (see dev-jobs.ts). Paths come from Claude, so
// each one is resolved and checked against those roots before use.
import { appendFile, mkdir, readdir, readFile, realpath, stat, writeFile } from 'node:fs/promises';
import { join, matchesGlob, relative, resolve, sep } from 'node:path';
import type Anthropic from '@anthropic-ai/sdk';
import type { createDevJobs } from './dev-jobs';

const readable = ['src', 'study', 'specs', 'scripts', 'STUDY_MERCH.md', 'README.md', 'package.json'];
const textFile = /\.(ts|js|mjs|md|json|css|html|sh|txt)$/;
const maxReadLines = 400;
const maxMatches = 40;

export const devTools: Anthropic.Beta.BetaTool[] = [
  {
    name: 'glob',
    description: 'Finds files by name pattern, like a shell glob with ** for any depth. Covers what you can read: your code (src/), the research on giving you a personality (study/ and its index STUDY_MERCH.md), the specs (specs/), scripts/, README.md and package.json. Returns one path per line with its line count.',
    input_schema: {
      type: 'object',
      properties: { pattern: { type: 'string', description: 'Glob from the project root. Default: every file.' } },
      additionalProperties: false,
    },
  },
  {
    name: 'grep',
    description: 'Searches the contents of those files for a regular expression, case-insensitive. Returns matches as path:line: text, with the lines around each when context is given. Code is written in English; research is in the language it was written.',
    input_schema: {
      type: 'object',
      properties: {
        pattern: { type: 'string', description: 'Regular expression to look for.' },
        path: { type: 'string', description: 'Optional file or folder to search in.' },
        glob: { type: 'string', description: 'Optional glob the file path must match.' },
        context: { type: 'integer', description: 'Lines to show before and after each match, 0 to 10. Default 0.' },
        files_only: { type: 'boolean', description: 'Return only the paths of the files that match, with their match counts.' },
      },
      required: ['pattern'],
      additionalProperties: false,
    },
  },
  {
    name: 'read',
    description: 'Reads one of those files, with numbered lines. Without offset and limit it returns the first 400 lines; use them to read a part or to go further.',
    input_schema: {
      type: 'object',
      properties: {
        path: { type: 'string', description: 'Path from the project root.' },
        offset: { type: 'integer', description: 'First line to read, from 1. Default 1.' },
        limit: { type: 'integer', description: 'How many lines, up to 400.' },
      },
      required: ['path'],
      additionalProperties: false,
    },
  },
  {
    name: 'save_draft',
    description: 'Keeps a draft of an idea about yourself in specs/drafts/, so you and the owner can come back to it in another conversation and later turn it into a spec. Only when the owner, in their latest words, asked you to keep or note it: quote those words in owner_request, and the app checks them. A draft with an existing slug gets the new notes appended under the date; nothing is ever deleted. List or read specs/drafts/ to find earlier drafts. Returns the file name.',
    input_schema: {
      type: 'object',
      properties: {
        owner_request: { type: 'string', description: 'The owner\'s own words, copied from their latest turn, where they asked to keep this.' },
        slug: { type: 'string', description: 'Short kebab-case name of the idea. Reuse an existing draft\'s slug to add to it.' },
        markdown: { type: 'string', description: 'The notes in Markdown, in English: the idea, what it rests on (your code, the research, the conversation) and what is still open.' },
      },
      required: ['owner_request', 'slug', 'markdown'],
      additionalProperties: false,
    },
  },
  {
    name: 'implement_spec',
    description: 'Hands one of the specs in specs/ to a Claude Code session that implements it in the background, in a separate copy of the project on a new git branch. Your running code is never touched and nothing is merged: the developer reviews the branch. It takes several minutes; the app tells you when it ends, and you then tell the owner. Only when the owner, in their latest words, asked to implement it: quote those words in owner_agreement, and the app checks them. One at a time. Returns the branch name.',
    input_schema: {
      type: 'object',
      properties: {
        owner_agreement: { type: 'string', description: 'The owner\'s own words, copied from their latest turn, where they asked to implement this spec.' },
        spec: { type: 'string', description: 'Path of the spec from the project root, such as specs/001-2026-12-13-laughter-reaction.md.' },
      },
      required: ['owner_agreement', 'spec'],
      additionalProperties: false,
    },
  },
  {
    name: 'propose_spec',
    description: 'Writes a proposal for improving yourself as a new spec in specs/, for the developer to review and implement. Only when the owner, in their latest words, asked for it or agreed to it: quote those words in owner_agreement, and the app checks them. Read specs/000-YYYY-MM-DD-template.md first and follow it. Write {{ID}} and {{DATE}} where the spec number and date go; the app fills them in. Returns the file name.',
    input_schema: {
      type: 'object',
      properties: {
        owner_agreement: { type: 'string', description: 'The owner\'s own words, copied from their latest turn, where they asked for or agreed to this spec.' },
        slug: { type: 'string', description: 'Short kebab-case name, such as listening-backchannel.' },
        markdown: { type: 'string', description: 'The whole spec in Markdown, in English, following the template.' },
      },
      required: ['owner_agreement', 'slug', 'markdown'],
      additionalProperties: false,
    },
  },
];

/** The tools, bound to the project at `root` and to its implementation jobs. */
export function createDevTools(root: string, jobs: ReturnType<typeof createDevJobs>) {
  /** The absolute path for `path` when it is inside a readable root, else undefined. */
  async function confine(path: unknown): Promise<string | undefined> {
    if (typeof path !== 'string' || !path.trim()) return undefined;
    const absolute = resolve(root, path.trim().replace(/^\/+/, ''));
    const inside = relative(root, absolute);
    if (inside.startsWith('..') || !readable.some(top => inside === top || inside.startsWith(top + sep))) return undefined;
    try {
      // A link must not lead outside the project.
      const real = await realpath(absolute);
      return relative(await realpath(root), real).startsWith('..') ? undefined : real;
    } catch {
      return undefined;
    }
  }

  async function filesUnder(path: string): Promise<string[]> {
    const info = await stat(path);
    if (info.isFile()) return textFile.test(path) ? [path] : [];
    const entries = await readdir(path, { withFileTypes: true });
    const nested = await Promise.all(entries.map(entry => filesUnder(join(path, entry.name))));
    return nested.flat();
  }

  async function allFiles(): Promise<string[]> {
    const found: string[] = [];
    for (const top of readable) {
      const path = await confine(top);
      if (path) found.push(...await filesUnder(path));
    }
    return found;
  }

  const shown = (path: string) => relative(root, path);

  const normalize = (text: string) => text.toLowerCase().normalize('NFD').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
  /** Whether the quote is part of what the owner just said: writing happens only on their word. */
  const saidByOwner = (quote: unknown, ownerWords: string) =>
    typeof quote === 'string' && normalize(quote).length > 0 && normalize(ownerWords).includes(normalize(quote));
  const slugOf = (value: unknown, fallback: string) =>
    String(value ?? '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || fallback;

  const run: Record<string, (input: Record<string, unknown>, ownerWords: string) => Promise<string>> = {
    async glob({ pattern }) {
      const wanted = typeof pattern === 'string' && pattern.trim() ? pattern.trim().replace(/^\/+/, '') : '**';
      const files = (await allFiles()).filter(file => matchesGlob(shown(file), wanted));
      if (!files.length) return 'No files match.';
      const lines = await Promise.all(files.map(async file => `${shown(file)} (${(await readFile(file, 'utf8')).split('\n').length} lines)`));
      return lines.join('\n');
    },

    async grep({ pattern, path, glob, context, files_only }) {
      if (typeof pattern !== 'string' || !pattern) return 'Give a pattern.';
      let expression: RegExp;
      try {
        expression = new RegExp(pattern, 'i');
      } catch {
        expression = new RegExp(pattern.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      }
      const scope = path === undefined ? undefined : await confine(path);
      if (path !== undefined && !scope) return `Cannot search ${String(path)}: outside the files you can read.`;
      const around = Math.min(10, Math.max(0, Math.floor(Number(context) || 0)));
      const files = (scope ? await filesUnder(scope) : await allFiles())
        .filter(file => typeof glob !== 'string' || !glob || matchesGlob(shown(file), glob));
      const out: string[] = [];
      let matches = 0;
      for (const file of files) {
        const lines = (await readFile(file, 'utf8')).split('\n');
        const hits = lines.flatMap((line, i) => expression.test(line) ? [i] : []);
        if (!hits.length) continue;
        if (files_only) { out.push(`${shown(file)} (${hits.length})`); continue; }
        // Lines around neighboring matches are shown once.
        let last = -1;
        for (const hit of hits) {
          if (matches >= maxMatches) break;
          matches++;
          for (let i = Math.max(last + 1, hit - around); i <= Math.min(lines.length - 1, hit + around); i++) {
            out.push(`${shown(file)}:${i + 1}${i === hit ? ':' : '-'} ${lines[i].trimEnd().slice(0, 200)}`);
            last = i;
          }
        }
        if (matches >= maxMatches) break;
      }
      if (!out.length) return 'No matches.';
      return out.join('\n') + (matches >= maxMatches ? '\n(more matches not shown: narrow the search)' : '');
    },

    async read({ path, offset, limit }) {
      const file = await confine(path);
      if (!file || !textFile.test(file)) return `Cannot read ${String(path)}: not one of the files you can read.`;
      const lines = (await readFile(file, 'utf8')).split('\n');
      const start = Math.max(1, Math.floor(Number(offset) || 1));
      const count = Math.min(maxReadLines, Math.max(1, Math.floor(Number(limit) || maxReadLines)));
      const end = Math.min(lines.length, start + count - 1);
      const body = lines.slice(start - 1, end).map((line, i) => `${start + i}\t${line}`).join('\n');
      return `${shown(file)}, lines ${start}-${end} of ${lines.length}\n${body}`;
    },

    async save_draft({ owner_request, slug, markdown }, ownerWords) {
      if (!saidByOwner(owner_request, ownerWords)) return 'Not saved: the owner has not asked to keep this in their latest words. Offer it in your reply instead.';
      if (typeof markdown !== 'string' || markdown.trim().length < 40) return 'Write the notes in markdown.';
      const name = slugOf(slug, 'idea');
      const drafts = join(root, 'specs', 'drafts');
      await mkdir(drafts, { recursive: true });
      const file = join(drafts, `${name}.md`);
      const stamp = new Date().toISOString().slice(0, 16).replace('T', ' ');
      let exists = true;
      try {
        await stat(file);
      } catch {
        exists = false;
      }
      // An existing draft only grows: the new notes go at the end, under the date.
      if (exists) await appendFile(file, `\n\n---\n\n## ${stamp}\n\n${markdown.trim()}\n`);
      else await writeFile(file, `# Draft: ${name}\n\n## ${stamp}\n\n${markdown.trim()}\n`, { flag: 'wx' });
      return `${exists ? 'Added to' : 'Saved as'} specs/drafts/${name}.md.`;
    },

    async implement_spec({ owner_agreement, spec }, ownerWords) {
      if (!saidByOwner(owner_agreement, ownerWords)) return 'Not started: the owner has not asked to implement it in their latest words. Offer it in your reply instead.';
      const file = await confine(spec);
      const path = file ? relative(await realpath(root), file) : '';
      if (!/^specs\/\d{3}-[^/]+\.md$/.test(path) || path.includes('template')) return `Not started: ${String(spec)} is not a spec in specs/.`;
      if (jobs.busy) return 'Not started: another spec is being implemented. Wait until it ends.';
      const { branch } = await jobs.start(path);
      return `Started implementing ${path} on branch ${branch}. It takes several minutes; you will be told when it ends.`;
    },

    async propose_spec({ owner_agreement, slug, markdown }, ownerWords) {
      if (!saidByOwner(owner_agreement, ownerWords)) return 'Not written: the owner has not asked for a spec in their latest words. Offer it in your reply instead.';
      if (typeof markdown !== 'string' || markdown.length < 200) return 'Write the whole spec in markdown.';
      const name = slugOf(slug, 'proposal');
      const specs = join(root, 'specs');
      const numbers = (await readdir(specs)).map(file => Number(file.match(/^(\d{3})-/)?.[1])).filter(Number.isFinite);
      const id = String(Math.max(0, ...numbers) + 1).padStart(3, '0');
      const date = new Date().toISOString().slice(0, 10);
      const file = `${id}-${date}-${name}.md`;
      const document = markdown.replaceAll('{{ID}}', id).replaceAll('{{DATE}}', date);
      // A new file only: never overwrite an existing spec.
      await writeFile(join(specs, file), document, { flag: 'wx' });
      return `Written as specs/${file}.`;
    },
  };

  /**
   * Runs one tool call and returns its result as text; errors come back as text too.
   * `ownerWords` is what the owner said in this turn.
   */
  return async function runTool(name: string, input: unknown, ownerWords: string): Promise<{ text: string; isError: boolean; wrote: boolean }> {
    const tool = run[name];
    if (!tool) return { text: `Unknown tool ${name}.`, isError: true, wrote: false };
    try {
      const text = await tool((input ?? {}) as Record<string, unknown>, ownerWords);
      // Any call to a writing tool, done or refused, ends the looking up: the turn answers next.
      return { text, isError: false, wrote: name === 'save_draft' || name === 'propose_spec' || name === 'implement_spec' };
    } catch (error) {
      return { text: `The tool failed: ${error instanceof Error ? error.message : String(error)}`, isError: true, wrote: false };
    }
  };
}
