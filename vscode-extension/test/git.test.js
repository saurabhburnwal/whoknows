'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { mkdtempSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const path = require('node:path');
const { readFolder } = require('../git');

test('uses only the owner and repository from GitHub origins', async t => {
  const cwd = mkdtempSync(path.join(tmpdir(), 'whoknows-'));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const git = (...args) => execFileSync('git', args, { cwd });
  git('init', '-q');
  git('-c', 'user.name=Sam', '-c', 'user.email=sam@example.org', 'commit', '--allow-empty', '-m', 'init');
  const project = async () => (await readFolder(path.join(cwd, 'file.js'))).repository;
  assert.equal(await project(), path.basename(cwd));
  for (const origin of [
    'https://user:token@github.com/Team/app.git',
    'https://github.com/Team/app',
    'git@github.com:Team/app.git',
    'ssh://git@github.com/Team/app',
  ]) {
    git('config', 'remote.origin.url', origin);
    assert.equal(await project(), 'Team/app', origin);
  }
  git('config', 'remote.origin.url', 'https://github.com@example.org/Team/app.git');
  assert.equal(await project(), path.basename(cwd));
});
