'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const test = require('node:test');
const { runInNewContext } = require('node:vm');

// Run the registered command with a local history and a stand-in for the VS Code host.
async function save(response, repository = 'owner/name', folder = 'server/src') {
  const result = {};
  let menu;
  const vscode = {
    workspace: { isTrusted: true, getConfiguration: () => ({ get: () => 'http://localhost:5000' }) },
    StatusBarAlignment: { Left: 1 },
    commands: { registerCommand(id, command) { menu = command; } },
    window: {
      activeTextEditor: { document: { uri: { scheme: 'file', fsPath: '/repo/file.js' } } },
      createStatusBarItem: () => ({ hide() {}, show() {} }),
      onDidChangeActiveTextEditor() {},
      showQuickPick: async actions => actions[0],
      showInformationMessage(message) { result.info = message; },
      showErrorMessage(message) { result.error = message; },
    },
  };
  const git = { readFolder: async () => ({ repository, folder, authors: ['Sam', 'Lee'] }) };
  const host = {
    module: {}, AbortController, AbortSignal, URL,
    require: id => ({ vscode, './git': git, './knowledge': require('../knowledge') })[id],
    fetch: async (url, options) => {
      result.body = JSON.parse(options.body);
      return response;
    },
  };
  runInNewContext(readFileSync(require.resolve('../extension'), 'utf8'), host);
  host.module.exports.activate({ subscriptions: [] });
  await new Promise(setImmediate);
  await menu();
  return result;
}

test('saves the project and path separately but names the folder first', async () => {
  const { body, info } = await save(Response.json({}, { status: 201 }));
  assert.deepEqual(body, {
    project: 'owner/name', name: 'server/src', people: ['Sam', 'Lee'],
    shares: [50, 50],
    description: 'Based on the last 2 local Git commits',
  });
  assert.equal(info, 'Saved server/src in owner/name to WhoKnows.');
  const { body: long } = await save(Response.json({}, { status: 201 }), 'r'.repeat(150), 'x'.repeat(80));
  assert.equal(long.project, 'r'.repeat(140));
  assert.equal(long.name, 'x'.repeat(60));
});

test('keeps the repository in the duplicate message for a nested folder', async () => {
  const { info } = await save(new Response(null, { status: 409 }));
  assert.equal(info, 'server/src in owner/name is already saved in WhoKnows.');
});

test('keeps the repository in the duplicate message for a root folder', async () => {
  const { info } = await save(new Response(null, { status: 409 }), 'whoknows', '.');
  assert.equal(info, '. in whoknows is already saved in WhoKnows.');
});

test('does not split a character at the API length limit', async () => {
  const project = 'x'.repeat(139);
  const name = 'x'.repeat(59);
  const { body } = await save(Response.json({}, { status: 201 }), project + '📦', name + '📁');
  assert.equal(body.project, project);
  assert.equal(body.name, name);
});

test('does not report a save when the configured URL returns a web page', async () => {
  const { info, error } = await save(new Response('<html>Welcome</html>', { headers: { 'Content-Type': 'text/html' } }));
  assert.equal(info, undefined);
  assert.match(error, /whoknows\.apiUrl/);
});

test('shows the validation message and falls back to the status for a non-JSON error', async () => {
  const invalid = await save(Response.json({ error: { message: 'Name is required' } }, { status: 400 }));
  assert.match(invalid.error, /Name is required/);
  const unavailable = await save(new Response('Unavailable', { status: 503 }));
  assert.match(unavailable.error, /HTTP 503/);
});
