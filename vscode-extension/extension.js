'use strict';

const vscode = require('vscode');
const { readFolder } = require('./git');
const { knowledge } = require('./knowledge');

const menuCommand = 'whoknows.folderActions';
const saveAction = 'Save to WhoKnows';
const openAction = 'Open WhoKnows';

function showFolder(item, folder) {
  const { repository, path, people } = folder;
  const single = people.length === 1;
  const names = people.slice(0, 2).map(person => person.name).join(', ');
  const more = people.length > 2 ? ` +${people.length - 2}` : '';
  item.text = single
    ? `$(warning) Only ${names} knows this folder`
    : `${names}${more} know this folder`;
  item.backgroundColor = single ? new vscode.ThemeColor('statusBarItem.warningBackground') : undefined;
  item.tooltip = [
    path === '.' ? `${repository} (repository root)` : `${repository}/${path}`,
    ...people.map(({ name, count }) => `${name}: ${count} ${count === 1 ? 'commit' : 'commits'}`),
  ].join('\n');
  item.show();
}

function configuredUrl(key) {
  try {
    const url = new URL(vscode.workspace.getConfiguration('whoknows').get(key));
    if (url.protocol === 'http:' || url.protocol === 'https:') return url;
  } catch {
    // A malformed setting should not start a request.
  }
  vscode.window.showErrorMessage(`Set whoknows.${key} to a valid HTTP or HTTPS URL.`);
}

function limitedName(value, limit) {
  return value.trim().slice(0, limit).replace(/\p{Surrogate}$/u, '').trimEnd();
}

async function saveFolder({ repository, path, people, commits }) {
  const url = configuredUrl('apiUrl');
  if (!url) return;
  url.pathname = url.pathname.replace(/\/+$/, '') + '/api/systems';
  url.search = '';
  const project = limitedName(repository, 140);
  const name = limitedName(path, 60);
  const label = `${name} in ${project}`;
  const system = {
    project,
    name,
    description: commits === 1 ? 'Based on the last local Git commit' : `Based on the last ${commits} local Git commits`,
    people: people.map(person => person.name),
    // Percent of the commits read, in the same order as people.
    shares: people.map(person => person.share),
  };

  let response;
  try {
    response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(system),
      redirect: 'manual',
      signal: AbortSignal.timeout(10000),
    });
  } catch {
    vscode.window.showErrorMessage('Cannot reach the WhoKnows server. Check that it is running and whoknows.apiUrl is correct.');
    return;
  }

  if (response.status === 201) {
    vscode.window.showInformationMessage(`Saved ${label} to WhoKnows.`);
  } else if (response.ok) {
    vscode.window.showErrorMessage('WhoKnows did not confirm the save. Check whoknows.apiUrl.');
  } else if (response.status === 409) {
    vscode.window.showInformationMessage(`${label} is already saved in WhoKnows.`);
  } else {
    const body = await response.json().catch(() => null);
    const detail = body?.error?.message || `HTTP ${response.status}`;
    vscode.window.showErrorMessage(`WhoKnows could not save this folder. ${detail}`);
  }
}

function activate(context) {
  if (!vscode.workspace.isTrusted) return;

  const item = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Left);
  item.name = 'WhoKnows';
  item.command = menuCommand;
  let pending;
  let current;

  async function update(editor) {
    pending?.abort();
    current = undefined;
    item.hide();
    const document = editor?.document;
    if (!vscode.workspace.isTrusted || !document || document.isUntitled || document.uri.scheme !== 'file') return;

    const controller = new AbortController();
    pending = controller;
    let history;
    try {
      history = await readFolder(document.uri.fsPath, controller.signal);
    } catch {
      // No repository, missing Git, a timeout, or a superseded lookup.
      return;
    }
    if (!history || controller.signal.aborted || !vscode.workspace.isTrusted ||
        vscode.window.activeTextEditor !== editor) return;

    const people = knowledge(history.authors);
    if (!people.length) return;
    current = { repository: history.repository, path: history.folder, commits: history.authors.length, people };
    showFolder(item, current);
  }

  async function menu() {
    const folder = current;
    if (!folder || !vscode.workspace.isTrusted) return;
    const action = await vscode.window.showQuickPick([saveAction, openAction], { title: 'WhoKnows' });
    if (current !== folder || !vscode.workspace.isTrusted) return;
    if (action === saveAction) return saveFolder(folder);
    if (action === openAction) {
      const url = configuredUrl('webUrl');
      if (url) await vscode.env.openExternal(vscode.Uri.parse(url.href));
    }
  }

  context.subscriptions.push(
    item,
    vscode.commands.registerCommand(menuCommand, menu),
    vscode.window.onDidChangeActiveTextEditor(update),
    { dispose: () => { pending?.abort(); current = undefined; } },
  );
  update(vscode.window.activeTextEditor);
}

module.exports = { activate };
