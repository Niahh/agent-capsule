#!/usr/bin/env node
// Claude Code hook: after a turn that changed files, asks the session to log its work in the Obsidian vault.
// "snapshot" runs on UserPromptSubmit, "check" on Stop, "procedure" prints the procedure for /worklog:log-work.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const vault = process.env.AGENT_CAPSULE_VAULT_DEST || '/vault';
const excludes = [
  '**/*.lock', '**/go.sum', '**/package-lock.json', '**/pnpm-lock.yaml', '**/vendor/**', '**/*.pb.go',
  '**/zz_generated*',
].map((glob) => `:(exclude,glob)${glob}`);
const maxListed = 20;

const stripFrontmatter = (text) => text.replace(/^---\n[\s\S]*?\n---\n+/, '').trim();

function readProcedure() {
  const custom = process.env.AGENT_CAPSULE_WORKLOG_PROCEDURE;
  if (custom && existsSync(custom)) {
    const text = stripFrontmatter(readFileSync(custom, 'utf8'));
    if (text) return text;
  }
  return stripFrontmatter(readFileSync(new URL('../procedure.md', import.meta.url), 'utf8'));
}

function git(dir, args) {
  return execFileSync('git', ['--no-optional-locks', '-C', dir, ...args], {
    encoding: 'utf8',
    maxBuffer: Infinity,
    stdio: ['ignore', 'pipe', 'ignore'],
  }).replace(/\n$/, ''); // Not trim(): a path can end in a space.
}

const gitPaths = (top, args) =>
  git(top, [...args, '-z', '--no-renames', '--', '.', ...excludes]).split('\0').filter(Boolean);

const gitHead = (dir) => git(dir, ['rev-parse', '--verify', '-q', 'HEAD']);

function digest(path) {
  try {
    // A submodule or another nested repository stands for its HEAD.
    if (existsSync(join(path, '.git'))) return gitHead(path);
    return createHash('sha1').update(readFileSync(path)).digest('hex');
  } catch {
    return ''; // Deleted, unreadable, or a repository with no commit.
  }
}

// HEAD, and the content hash of every file that differs from it. Nothing is written to the repository.
function snapshot(top) {
  let head;
  try {
    head = gitHead(top);
  } catch {
    head = git(top, ['hash-object', '-t', 'tree', '--stdin']); // No commit yet: the empty tree.
  }
  const rows = gitPaths(top, ['status', '--porcelain', '--untracked-files=all', '--ignore-submodules=dirty']);
  const files = Object.fromEntries(rows.map((row) => [row.slice(3), digest(join(top, row.slice(3)))]));
  return { top, head, files };
}

// A file the baseline does not list matched its HEAD then, so it changed if it is listed now or HEAD moved over it.
function changedSince(base, now) {
  const moved = base.head === now.head ? [] : gitPaths(now.top, ['diff', '--name-only', base.head, now.head]);
  const paths = new Set([...Object.keys(base.files), ...Object.keys(now.files), ...moved]);
  return [...paths].filter((path) => base.files[path] !== digest(join(now.top, path))).sort();
}

function blockReason(top, changed, headMoved) {
  const listed = changed.slice(0, maxListed).map((path) => `- ${path}`);
  if (changed.length > maxListed) listed.push(`- and ${changed.length - maxListed} more`);
  // date(1) knows the ISO week year and number (%G-W%V); JavaScript dates do not.
  const today = execFileSync('date', ['+%A %F, ISO week %G-W%V'], { encoding: 'utf8' }).trim();
  return [
    `Stop hook: automatic work log. Today is ${today}.`,
    `Files changed in ${top} during this turn, lockfiles and generated files left out:`,
    ...listed,
    ...(headMoved ? ['HEAD moved during this turn: leave out what a pull, merge or checkout brought in.'] : []),
    '',
    'First apply this test: does this work introduce a durable change to behavior, architecture, configuration or',
    'project knowledge that would be worth finding later? Formatting, line wrapping, typos, version bumps and',
    'reverted experiments do not pass. If it does not pass, reply only "Nothing to log." and stop. Otherwise log',
    'it with the procedure below, through the obsidian MCP tools only.',
    '',
    readProcedure(),
  ].join('\n');
}

const mode = process.argv[2];
if (mode === 'procedure') {
  process.stdout.write(`${readProcedure()}\n`);
  process.exit(0);
}
if (mode !== 'snapshot' && mode !== 'check') throw new Error('usage: worklog.mjs snapshot|check|procedure');

const input = JSON.parse(readFileSync(0, 'utf8'));
const sessionId = String(input.session_id ?? '');
if (!/^[\w-]+$/.test(sessionId)) process.exit(0);

let top;
try {
  top = git(input.cwd || process.cwd(), ['rev-parse', '--show-toplevel']);
} catch {
  process.exit(0);
}
// Logging edits the vault, which would then count as new work. A missing vault cannot contain the repository.
if (existsSync(vault) && `${top}/`.startsWith(`${realpathSync(vault)}/`)) process.exit(0);

// In the container's /tmp, which goes away with it. A session resumed later starts with a prompt.
const stateFile = join(tmpdir(), `worklog-${sessionId}`);
const now = snapshot(top);
if (mode === 'snapshot') {
  writeFileSync(stateFile, JSON.stringify({ ...now, skip: String(input.prompt ?? '').includes('#no-doc') }));
} else {
  let base = null;
  try {
    base = JSON.parse(readFileSync(stateFile, 'utf8'));
  } catch {
    // No prompt seen yet in this session: this check only sets the baseline.
  }
  // A turn can start without a prompt, when a background task ends: rebaseline so it does not see this work again.
  writeFileSync(stateFile, JSON.stringify(now));
  if (!input.stop_hook_active && base?.top === top && !base.skip) {
    const changed = changedSince(base, now);
    if (changed.length > 0) {
      const reason = blockReason(top, changed, base.head !== now.head);
      process.stdout.write(JSON.stringify({ decision: 'block', reason }));
    }
  }
}
