import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import { chromium } from 'playwright-core';

const base = 'http://127.0.0.1:5077';
const project = 'WhoKnows browser test';
const mongo = process.env.E2E_MONGODB_URI || 'mongodb://127.0.0.1:27017/whoknows_e2e';

async function clean() {
  const response = await fetch(`${base}/api/projects/${encodeURIComponent(project)}`, {
    method: 'DELETE', signal: AbortSignal.timeout(10_000),
  });
  assert.ok([204, 404].includes(response.status), `Cleanup failed (${response.status})`);
}

async function exercise(page) {
  page.setDefaultTimeout(10_000);
  await page.goto(base);
  const button = (name, scope = page) => scope.getByRole('button', { name, exact: true });
  const dialog = page.getByRole('dialog', { name: 'Add system' });
  const field = dialog.getByLabel('Name', { exact: true });

  async function submit(name, people) {
    await button('Add system', page.getByRole('banner')).click();
    await field.fill(name);
    await dialog.getByLabel('Project').fill(project);
    const person = dialog.getByLabel('People');
    for (const who of people) {
      await person.fill(who);
      await person.press('Enter');
    }
    await button('Add system', dialog).click();
  }

  const heading = name => page.getByRole('heading', { name, level: 3, exact: true });
  await submit('Billing', ['Priya']);
  await dialog.waitFor({ state: 'hidden' });
  await heading('Billing').waitFor();
  console.log('PASS Added Billing for Priya');
  await submit('Search', ['Priya', 'Arjun']);
  await dialog.waitFor({ state: 'hidden' });
  await heading('Search').waitFor();
  console.log('PASS Added Search for Priya and Arjun');

  const headline = page.getByRole('heading', { level: 1 });
  await button('Priya').click();
  await headline.filter({ hasText: /nobody can fix Billing\.$/ }).waitFor();
  console.log('PASS Priya away leaves Billing uncovered');
  await button('Arjun').click();
  await headline.filter({ hasText: /nobody can fix Billing or Search\.$/ }).waitFor();
  console.log('PASS Both away leaves Billing and Search uncovered');

  await button('Delete Billing').click();
  await button('Delete', page.getByRole('group', { name: 'Delete Billing?' })).click();
  await heading('Billing').waitFor({ state: 'detached' });
  await heading('Search').waitFor();
  console.log('PASS Confirmed deletion of Billing and kept Search');

  const message = 'Could not save the system. Please try again.';
  await page.route('**/api/systems', route => {
    if (route.request().method() !== 'POST') return route.continue();
    return route.fulfill({ status: 503, json: { error: { message } } });
  }, { times: 1 });
  await submit('Reports', ['Priya']);
  await dialog.getByRole('alert').filter({ hasText: message }).waitFor();
  assert.equal(await field.inputValue(), 'Reports');
  console.log('PASS Failed save showed an error and kept the typed name');
}

const server = spawn(process.execPath, ['src/server.js'], {
  cwd: new URL('../../server/', import.meta.url),
  env: { ...process.env, NODE_ENV: 'production', PORT: '5077', MONGODB_URI: mongo },
  stdio: ['ignore', 'pipe', 'inherit'],
});

let ready = false;
const startup = setTimeout(() => server.kill(), 20_000);
try {
  // Only clean up after our own server has bound the port.
  server.on('error', error => console.error(error.message));
  for await (const line of createInterface({ input: server.stdout })) {
    if (line.startsWith('API running on')) {
      ready = true;
      break;
    }
  }
  clearTimeout(startup);
  assert.ok(ready, 'Server failed to start');
  await clean();
  // Chrome can take several seconds to start on GitHub's machines.
  const browser = await chromium.launch({ channel: 'chrome', timeout: 30_000 });
  const deadline = setTimeout(() => browser.close(), 60_000);
  try {
    await exercise(await browser.newPage());
  } finally {
    clearTimeout(deadline);
    await browser.close();
  }
} finally {
  clearTimeout(startup);
  try {
    if (ready && server.exitCode === null && !server.signalCode) await clean();
  } finally {
    server.kill();
  }
}
