import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import { chromium } from 'playwright-core';

const base = 'http://127.0.0.1:5077';
const project = 'WhoKnows browser test';
const secondProject = 'WhoKnows browser test 2';
const importedProject = 'browser-test/import';
const leaveDay = '2099-01-04';
const mongo = process.env.E2E_MONGODB_URI || 'mongodb://127.0.0.1:27017/whoknows_e2e';

async function demoCookie() {
  const response = await fetch(`${base}/api/auth/demo`, { method: 'POST', signal: AbortSignal.timeout(10_000) });
  return response.headers.get('set-cookie').split(';')[0];
}

async function clean() {
  const headers = { cookie: await demoCookie() };
  for (const name of [project, secondProject, importedProject]) {
    const response = await fetch(`${base}/api/projects/${encodeURIComponent(name)}`, {
      method: 'DELETE', headers, signal: AbortSignal.timeout(10_000),
    });
    assert.ok([204, 404].includes(response.status), `Cleanup failed (${response.status})`);
  }
  const leaves = await (await fetch(`${base}/api/leaves`)).json();
  for (const { _id, from } of leaves) {
    if (from.startsWith('2099-01-')) await fetch(`${base}/api/leaves/${_id}`, { method: 'DELETE', headers });
  }
}

async function exercise(page) {
  page.setDefaultTimeout(10_000);
  await page.goto(base);
  const button = (name, scope = page) => scope.getByRole('button', { name, exact: true });
  const dialog = page.getByRole('dialog', { name: 'Add system' });
  const field = dialog.getByLabel('Name', { exact: true });

  async function submit(name, people, inProject = project) {
    await button('Add system', page.getByRole('banner')).click();
    await field.fill(name);
    await dialog.getByLabel('Project').fill(inProject);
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

  await button('Delete Billing').click();
  const confirm = page.getByRole('group', { name: 'Delete Billing?' });
  await button('Delete', confirm).click();
  await confirm.getByText('Please sign in first, at the top of the page').waitFor();
  await button('Cancel', confirm).click();
  await button('Sign in').click();
  await button('Use the demo account').click();
  await page.getByText('Demo manager').waitFor();
  console.log('PASS Deleting needs a login, and the demo account opens with one click');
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

  await button('Edit Search').click();
  const edit = page.getByRole('dialog', { name: 'Edit system' });
  await edit.getByLabel('Guide').fill('https://example.com/search');
  await button('Save changes', edit).click();
  await edit.waitFor({ state: 'hidden' });
  await page.reload();
  await heading('Search').waitFor();
  assert.equal(await page.getByRole('link', { name: 'Guide' }).getAttribute('href'), 'https://example.com/search');
  console.log('PASS Edited guide is still there after a reload');

  const message = 'Could not save the system. Please try again.';
  await page.route('**/api/systems', route => {
    if (route.request().method() !== 'POST') return route.continue();
    return route.fulfill({ status: 503, json: { error: { message } } });
  }, { times: 1 });
  await submit('Reports', ['Priya']);
  await dialog.getByRole('alert').filter({ hasText: message }).waitFor();
  assert.equal(await field.inputValue(), 'Reports');
  console.log('PASS Failed save showed an error and kept the typed name');

  await dialog.getByLabel('Project').fill(secondProject);
  await button('Try again', dialog).click();
  await dialog.waitFor({ state: 'hidden' });
  await button('All projects').click();
  await button('Priya').click();
  await heading('Reports').waitFor();
  assert.equal(await heading('Search').count(), 0, 'Arjun covers Search, so it must stay hidden');
  await button('Copy handover list').click();
  await button('Copied').waitFor();
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  assert.match(copied, /Handover before leave: Priya[\s\S]+- Reports: no guide yet/);
  console.log('PASS All projects shows only the gap and copies the handover list');

  const leave = page.getByRole('region', { name: 'Planned leave' });
  await leave.getByText('No leave planned.').waitFor();
  await button('Plan leave').click();
  const plan = page.getByRole('dialog', { name: 'Plan leave' });
  await plan.getByLabel('Person').selectOption('Arjun');
  await plan.getByLabel('First day').fill(leaveDay);
  await button('Add leave', plan).click();
  await plan.getByText('Leave added.').waitFor();
  await page.keyboard.press('Escape');
  await leave.getByText('Planned leave is covered.').waitFor();
  console.log('PASS Leave without a gap stays quiet');
  await button('Plan leave').click();
  await plan.getByLabel('Person').selectOption('Priya');
  await plan.getByLabel('First day').fill(leaveDay);
  await button('Add leave', plan).click();
  await plan.getByText('Leave added.').waitFor();
  await page.keyboard.press('Escape');
  await leave.getByText('Priya, 4 Jan: nobody can fix Reports.').waitFor();
  await leave.getByText('Priya and Arjun, 4 Jan: nobody can fix Search.').waitFor();
  console.log('PASS Overlapping leave alerts about both gaps');

  // Someone else plans leave: the open page must notice it and notify, without a reload.
  await fetch(`${base}/api/leaves`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', cookie: await demoCookie() },
    body: JSON.stringify({ person: 'Priya', from: '2099-01-05', to: '2099-01-06' }),
  });
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await leave.getByText('Priya, 4–6 Jan: nobody can fix Reports.').waitFor();
  assert.ok((await page.evaluate(() => window.sentNotifications)).includes('Priya, 4–6 Jan: nobody can fix Reports.'));
  console.log('PASS Leave from another person sends an alert without a reload');

  await submit('Audit', ['Priya'], secondProject);
  await leave.getByText('Priya, 4–6 Jan: nobody can fix Audit or Reports.').waitFor();
  assert.ok((await page.evaluate(() => window.sentNotifications)).includes('Priya, 4–6 Jan: nobody can fix Audit or Reports.'));
  console.log('PASS A known gap alerts again when it affects another system');

  const paper = () => page.evaluate(() => getComputedStyle(document.documentElement).backgroundColor);
  const light = await paper();
  await button('Use dark theme').click();
  assert.notEqual(await paper(), light);
  await page.reload();
  await button('Use light theme').waitFor();
  assert.notEqual(await paper(), light);
  await button('Use light theme').click();
  assert.equal(await paper(), light);
  console.log('PASS Dark theme is remembered after a reload');

  // The browser test must not depend on GitHub, so only this reply is fake. Saving is real.
  await page.route('**/api/import/preview', route => route.fulfill({
    json: [{ project: importedProject, name: 'src', description: 'Based on the last 100 commits', people: ['Meera'], shares: [92], risk: 'high' }],
  }));
  await button('Import from GitHub').click();
  const importer = page.getByRole('dialog', { name: 'Import from GitHub' });
  await importer.getByRole('textbox').fill(importedProject);
  await importer.getByRole('button', { name: /^Check/ }).click();
  await importer.getByRole('button', { name: /^Save these/ }).click();
  await button('Done', importer).click();
  await heading('src').waitFor();
  await page.locator('.tags', { hasText: 'Meera' }).getByText('92%').waitFor();
  await button('Remove project').click();
  await button('Remove project', page.getByRole('group', { name: 'Remove project' })).click();
  await heading('src').waitFor({ state: 'detached' });
  console.log('PASS Imported a project and removed it again');

  await button('Sign out').click();
  await button('Sign in').waitFor();
  assert.equal(await page.evaluate(async () => (await fetch('/api/leaves', { method: 'POST' })).status), 401);
  console.log('PASS Signing out ends the login');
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
    const context = await browser.newContext({ permissions: ['clipboard-read', 'clipboard-write'] });
    await context.addInitScript(() => {
      // Record notifications instead of showing them on the desktop.
      window.sentNotifications = [];
      window.Notification = class {
        static permission = 'granted';
        constructor(title, { body }) { window.sentNotifications.push(body); }
      };
    });
    await exercise(await context.newPage());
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
