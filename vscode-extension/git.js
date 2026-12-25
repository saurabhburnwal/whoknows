'use strict';

const { execFile } = require('node:child_process');
const path = require('node:path');
const { promisify } = require('node:util');

const run = promisify(execFile);

async function githubProject(options) {
  try {
    const { stdout } = await run('git', ['config', '--get', 'remote.origin.url'], options);
    // Convert Git's short SSH form to a URL. Only inspect the host and path.
    const remote = stdout.trim().replace(/^(?:[^@/:]+@)?github\.com:/i, 'ssh://github.com/');
    const url = new URL(remote);
    if (!['https:', 'ssh:'].includes(url.protocol) || url.hostname !== 'github.com') return;
    const project = url.pathname.replace(/\/$/, '').replace(/\.git$/i, '').slice(1);
    if (/^[a-z0-9-]+\/[a-z0-9._-]+$/i.test(project)) return project;
  } catch {
    // Local repositories may have no origin or a non-URL remote.
  }
}

async function readFolder(filePath, signal) {
  const options = {
    cwd: path.dirname(filePath),
    timeout: 5000,
    signal,
    // Stay local even in partial clones with missing objects.
    env: { ...process.env, GIT_NO_LAZY_FETCH: '1', GIT_ALLOW_PROTOCOL: '' },
  };
  const { stdout } = await run('git', ['rev-parse', '--show-toplevel', '--show-prefix'], options);
  const [root, prefix] = stdout.split(/\r?\n/);
  if (!root || prefix === undefined) return null;

  // A literal dot scopes the history to cwd and its descendants, including at the repo root.
  const log = await run('git', [
    'log', '--max-count=100', '--format=%an', '--no-notes', '--no-show-signature', '--', '.',
  ], options);
  return {
    repository: await githubProject(options) || path.basename(root),
    folder: prefix.replace(/\/$/, '') || '.',
    authors: log.stdout.split(/\r?\n/).filter(Boolean),
  };
}

module.exports = { readFolder };
