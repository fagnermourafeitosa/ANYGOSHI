// Implementing a spec, for dev mode: Anygoshi never edits its own code. It hands
// a spec to a Claude Code session that runs in the background, in a separate
// copy of the repository (a git worktree) on a branch of its own. The session
// implements, builds and commits there; the running app is never touched, and
// nothing is pushed or merged. The developer reviews the branch and decides.
//
// The copy starts from the project exactly as it is now, uncommitted changes
// included: the worktree is made from HEAD, the changed and new files are
// copied in and committed as a base, so the session's own commits show only
// its work. One job at a time.
import { spawn } from 'node:child_process';
import { access, appendFile, copyFile, mkdir, readFile, symlink, writeFile } from 'node:fs/promises';
import { basename, dirname, join, resolve } from 'node:path';
import { promisify } from 'node:util';
import { execFile } from 'node:child_process';

const run = promisify(execFile);
// A Claude Code session that runs too long is stopped.
const maxMinutes = 30;

export interface JobResult {
  spec: string;
  branch: string;
  worktree: string;
  ok: boolean;
  /** What the session reported at the end, or why it failed. */
  summary: string;
}

const instructions = (spec: string) => `You are implementing a spec for Anygoshi, the Electron desktop companion in this repository.

Read ${spec} and implement it. Before changing code, read the code it touches and the project's README; follow the existing style: clear names, comments that explain why, files with one responsibility.

When done:
1. Run \`npm run build\` and fix every error until it passes.
2. Commit your work on the current branch with a clear message that says what changed and why.
3. Finish with a short summary in plain English for the owner, who will hear it read aloud: what you changed, what they should try in the app, and anything you could not do. No code, file names or paths in the summary.

Do not push, do not switch branches and do not touch files outside this folder.`;

async function exists(path: string): Promise<boolean> {
  try {
    await access(path);
    return true;
  } catch {
    return false;
  }
}

/** Runs dev mode's implementation jobs for the project at `root`. */
export function createDevJobs(root: string, onDone: (result: JobResult) => void) {
  let running: string | undefined;

  /** The worktree with the project as it is now, on a new branch. */
  async function prepare(spec: string): Promise<{ branch: string; worktree: string }> {
    const name = basename(spec, '.md');
    const stamp = new Date().toISOString().slice(11, 19).replaceAll(':', '');
    const branch = `anygoshi/${name}-${stamp}`;
    const worktree = join(`${root}-worktrees`, `${name}-${stamp}`);
    await mkdir(dirname(worktree), { recursive: true });
    await run('git', ['-C', root, 'worktree', 'add', '-b', branch, worktree, 'HEAD']);

    // Bring over what is not committed yet, so the session sees today's code.
    const { stdout } = await run('git', ['-C', root, 'ls-files', '--modified', '--others', '--exclude-standard', '-z']);
    for (const file of stdout.split('\0').filter(Boolean)) {
      const from = join(root, file);
      if (!await exists(from)) continue;
      await mkdir(dirname(join(worktree, file)), { recursive: true });
      await copyFile(from, join(worktree, file));
    }
    const { stdout: deleted } = await run('git', ['-C', root, 'ls-files', '--deleted', '-z']);
    for (const file of deleted.split('\0').filter(Boolean)) await run('git', ['-C', worktree, 'rm', '-q', '--', file]).catch(() => {});
    await run('git', ['-C', worktree, 'add', '-A']);
    await run('git', ['-C', worktree, 'commit', '-q', '--allow-empty', '-m', `Base for ${name}: the working tree when the job started`]);
    // The job's own files never go into a commit.
    const { stdout: common } = await run('git', ['-C', worktree, 'rev-parse', '--git-common-dir']);
    const exclude = join(resolve(worktree, common.trim()), 'info', 'exclude');
    await mkdir(dirname(exclude), { recursive: true });
    const excluded = await readFile(exclude, 'utf8').catch(() => '');
    if (!excluded.includes('.anygoshi-job.log')) await appendFile(exclude, '\n/node_modules\n/.anygoshi-job.log\n');
    // The build needs the installed packages; they are shared, not copied.
    if (await exists(join(root, 'node_modules'))) await symlink(join(root, 'node_modules'), join(worktree, 'node_modules'), 'dir');
    return { branch, worktree };
  }

  /** Starts the session in the background; `onDone` hears when it ends. */
  function launch(spec: string, branch: string, worktree: string): void {
    const args = [
      '-p', instructions(spec),
      '--output-format', 'json',
      '--permission-mode', 'acceptEdits',
      '--allowedTools', 'Read', 'Edit', 'Write', 'Glob', 'Grep',
      'Bash(npm run build)', 'Bash(npm run typecheck)', 'Bash(git status:*)', 'Bash(git diff:*)', 'Bash(git log:*)',
      'Bash(git add:*)', 'Bash(git commit:*)',
      '--disallowedTools', 'Bash(git push:*)', 'Bash(git checkout:*)', 'Bash(git switch:*)', 'Bash(git reset:*)',
    ];
    // Through a login shell, so the session finds claude, node and npm as in a terminal.
    // The arguments are passed as arguments, never pasted into the command line.
    const child = spawn('/bin/zsh', ['-lc', 'exec claude "$@"', 'claude', ...args], { cwd: worktree, stdio: ['ignore', 'pipe', 'pipe'] });
    let output = '';
    let errors = '';
    child.stdout.on('data', chunk => { output += chunk; });
    child.stderr.on('data', chunk => { errors += chunk; });
    const timeout = setTimeout(() => child.kill('SIGTERM'), maxMinutes * 60_000);

    const finish = (ok: boolean, summary: string) => {
      clearTimeout(timeout);
      running = undefined;
      void writeFile(join(worktree, '.anygoshi-job.log'), `${output}\n\n${errors}`).catch(() => {});
      onDone({ spec, branch, worktree, ok, summary });
    };
    child.on('error', error => finish(false, `Could not start Claude Code: ${error.message}`));
    child.on('close', code => {
      try {
        const report = JSON.parse(output) as { result?: string; is_error?: boolean };
        finish(code === 0 && !report.is_error, report.result ?? 'The session ended without a summary.');
      } catch {
        finish(false, code === null ? `Stopped after ${maxMinutes} minutes.` : (errors.trim().slice(-400) || `Claude Code exited with code ${code}.`));
      }
    });
  }

  return {
    get busy(): boolean {
      return running !== undefined;
    },

    /** Starts implementing the spec at `spec` (a path from the project root). Resolves once the job has started. */
    async start(spec: string): Promise<{ branch: string; worktree: string }> {
      if (running) throw new Error(`Already implementing ${running}.`);
      running = spec;
      try {
        const { branch, worktree } = await prepare(spec);
        launch(spec, branch, worktree);
        return { branch, worktree };
      } catch (error) {
        running = undefined;
        throw error;
      }
    },
  };
}
