// Web search for the normal conversation, through Tavily. A small, fast call
// decides whether the owner's words need a search (the reply's grammar has no room
// for tools or another field); the Mac runs it and Claude answers with the results.
// Tavily's free plan covers about a thousand searches a month, so a search costs
// one more round with Claude and nothing else. Without a key, nothing changes.
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import type Anthropic from '@anthropic-ai/sdk';
import { meter } from './usage';

/** Where the key is kept: `security add-generic-password -U -s anygoshi -a tavily -w`. */
const keychain = { service: 'anygoshi', account: 'tavily' };

let cachedKey: string | undefined;

/** The Tavily key from the environment or the Keychain, or undefined when there is none. */
export async function webSearchKey(): Promise<string | undefined> {
  if (process.env.TAVILY_API_KEY) return process.env.TAVILY_API_KEY;
  if (cachedKey) return cachedKey;
  if (process.platform !== 'darwin') return undefined;
  try {
    const { stdout } = await promisify(execFile)('/usr/bin/security', [
      'find-generic-password', '-s', keychain.service, '-a', keychain.account, '-w',
    ]);
    cachedKey = stdout.trim() || undefined;
  } catch {
    // Not stored: no web search.
  }
  return cachedKey;
}

interface TavilyResponse {
  answer?: string | null;
  results?: { title?: string; url?: string; content?: string; published_date?: string }[];
}

/** Searches the web; the result is short text for Claude, kept small because it stays in the history. */
export async function webSearch(query: string, signal: AbortSignal): Promise<string> {
  const key = await webSearchKey();
  if (!key) return 'Web search is not available.';
  try {
    const response = await fetch('https://api.tavily.com/search', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${key}` },
      body: JSON.stringify({ query: query.slice(0, 400), search_depth: 'basic', max_results: 1, include_answer: true }),
      signal: AbortSignal.any([signal, AbortSignal.timeout(12_000)]),
    });
    if (!response.ok) return `The search failed (${response.status}). Say you could not look it up.`;
    const { answer, results = [] } = await response.json() as TavilyResponse;
    const sources = results.map(result =>
      `- ${result.title ?? ''}${result.published_date ? ` (${result.published_date})` : ''}: ${(result.content ?? '').replace(/\s+/g, ' ').slice(0, 400)}`);
    // Cutting at a length can split an emoji in two, and the API rejects half of one.
    return [answer ? `Answer: ${answer}` : '', sources.length ? `Sources:\n${sources.join('\n')}` : 'No results.'].filter(Boolean).join('\n').replace(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g, '');
  } catch (error) {
    if (signal.aborted) throw error;
    return 'The search failed (no connection). Say you could not look it up.';
  }
}

/** The weather addon has the forecast; the web only has old or distant ones. */
const weatherQuery = /\b(?:clima|weather|forecast|previs(?:ão|ao|ões|oes) do tempo|chuva|chover|temperatura|temperature)\b/i;

const decide = 'You decide whether answering the owner needs a web search. It does when the answer depends on something you cannot know for sure: what is happening now, what changes over time, or what happened after your training. It does not for conversation, feelings, requests to the companion, or what you already know well. Never answer the question yourself. Reply with only a short search query of a few words, in the language most likely to find the answer, or with NONE.';

/**
 * A search query when the owner's words need one, or undefined. Small and fast: no
 * thinking, a short prompt and the last exchanges for context. Its tokens are
 * counted, but it does not take one of the day's calls. Failing, it never searches.
 */
export async function searchFor(client: Anthropic, model: string, words: string, recent: string[], signal: AbortSignal, abilities: string): Promise<string | undefined> {
  try {
    const response = await client.messages.create({
      model,
      max_tokens: 60,
      thinking: { type: 'disabled' },
      output_config: { effort: 'low' },
      system: `${decide}\n\nThe companion does these itself:\n${abilities}\nThe owner's words come from a transcriber that mishears. When, read aloud in Portuguese, they sound like a request for one of these or like a name listed here, that is what was said: NONE. NONE too when the answer depends on what one of these tells, however the question is put.`,
      messages: [{ role: 'user', content: `[today: ${new Date().toLocaleDateString('pt-BR')}]\n${recent.map(line => `${line}\n`).join('')}Owner now: ${words}` }],
    }, { signal });
    meter.spend(response.usage);
    // Only the last line: the model sometimes explains its choice before the query.
    const text = response.content.flatMap(block => block.type === 'text' ? [block.text] : []).join('\n');
    const line = text.split('\n').map(part => part.trim()).filter(Boolean).at(-1) ?? '';
    const query = line.replace(/^(?:query|search|busca|pesquisa)\s*:\s*/i, '').replace(/^["']|["']$/g, '').trim();
    // A long line is an answer written instead of a query: no search.
    return !query || weatherQuery.test(query) || /^none\b/i.test(query) || query.split(/\s+/).length > 12 ? undefined : query;
  } catch (error) {
    if (signal.aborted) throw error;
    console.warn('Falha ao decidir a busca.', error);
    return undefined;
  }
}
