import assert from 'node:assert/strict';
import test from 'node:test';
import { systemIcon } from '../src/utils/systemIcon.js';

for (const name of ['Payments', 'Login', 'Search', 'Email alerts', 'Deployments', 'Backups']) {
  test(`keeps the ${name} icon`, () => assert.equal(systemIcon(name), name.toLowerCase()));
}

for (const [icon, names] of [
  ['book', ['DOCS', 'user-guide', 'Guides']],
  ['flask', ['test', 'unit_tests']],
  ['code', ['src', 'lib', 'app', 'packages']],
  ['puzzle', ['examples', 'Fixtures']],
  ['window', ['frontend', 'CLIENT', 'web-ui']],
  ['server', ['backend', 'server', 'API.v2']],
  ['terminal', ['scripts', 'dev-tools']],
  ['database', ['data', 'Database', 'dataset']],
  ['folder', ['latest', 'contest', 'happy', 'build', 'metadata', 'trash', 'constructor']],
]) {
  test(`uses the ${icon} icon for whole words`, () => {
    for (const name of names) assert.equal(systemIcon(name), icon, name);
  });
}
