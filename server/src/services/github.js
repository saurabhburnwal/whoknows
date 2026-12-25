const notFound = 'Repository not found or private.';
const noFolders = 'This repository has no visible top-level folders.';
const apiOrigin = 'https://api.github.com';

function failure(status = 502, message = 'GitHub request failed') {
  return Object.assign(new Error(message), { status, code: 'GITHUB_REQUEST_FAILED' });
}

function parseRepo(input) {
  const repo = typeof input === 'string' ? input.trim() : '';
  const match = /^(?:https:\/\/github\.com\/)?([a-z0-9](?:-?[a-z0-9])*)\/([a-z0-9._-]{1,100})\/?$/i.exec(repo);
  if (!match || match[1].length > 39 || ['.', '..'].includes(match[2])) {
    throw failure(400, 'Enter owner/name or a link like https://github.com/owner/name.');
  }
  return `${match[1]}/${match[2]}`;
}

async function github(path) {
  const headers = { Accept: 'application/vnd.github+json', 'User-Agent': 'WhoKnows' };
  const token = process.env.GITHUB_TOKEN?.trim();
  if (token) headers.Authorization = `Bearer ${token}`;

  let response;
  let data;
  try {
    const signal = AbortSignal.timeout(10_000);
    let url = new URL(`/repos/${path}`, apiOrigin);
    for (let redirects = 0; ; redirects++) {
      // Check each destination before sending the GitHub token.
      if (url.origin !== apiOrigin || url.username || url.password || redirects > 5) throw failure();
      response = await fetch(url.href, { headers, redirect: 'manual', signal });
      if (![301, 302, 303, 307, 308].includes(response.status)) break;
      const location = response.headers.get('location');
      await response.body?.cancel();
      if (!location) throw failure();
      url = new URL(location, url);
    }
    if (response.url && new URL(response.url).origin !== apiOrigin) throw failure();
    data = await response.json().catch(() => null);
  } catch {
    // Only pass our own messages to the error handler, never upstream request details.
    throw failure();
  }

  if (response.status === 429 || (response.status === 403 && (
    response.headers.get('x-ratelimit-remaining') === '0' ||
    response.headers.get('retry-after') || /rate limit/i.test(data?.message)
  ))) {
    throw failure(429, 'GitHub rate limit reached. Please try again later.');
  }
  if ((response.status === 404 || response.status === 409) && /repository is empty/i.test(data?.message)) {
    throw failure(422, noFolders);
  }
  if (response.status === 404) throw failure(404, notFound);
  if (!response.ok || !data) throw failure();
  return data;
}

// GitHub leaves out the account when a commit has an email it does not know. If the same Git name
// belongs to exactly one account in this folder, the commit is counted for that account.
function accountsByGitName(commits) {
  const accounts = new Map();
  for (const entry of commits) {
    const name = entry?.commit?.author?.name;
    const login = entry?.author?.login;
    if (!login || typeof name !== 'string') continue;
    const key = name.trim().toLowerCase();
    accounts.set(key, accounts.has(key) && accounts.get(key) !== login ? null : login);
  }
  return accounts;
}

function contributors(commits) {
  const accounts = accountsByGitName(commits);
  const authors = new Map();
  let total = 0;
  for (const entry of commits) {
    if (!entry || typeof entry !== 'object') throw failure();
    const { author, commit } = entry;
    const name = author?.login || commit?.author?.name;
    if (name != null && typeof name !== 'string') throw failure();
    const trimmed = name?.trim();
    if (!trimmed || author?.type === 'Bot' || /(\[bot\]|[-_ ]bot|^bot|^dependabot)$/i.test(trimmed)) continue;
    const displayName = author?.login ? trimmed : accounts.get(trimmed.toLowerCase()) || trimmed;
    const key = displayName.toLowerCase();
    const person = authors.get(key) || { name: displayName, count: 0 };
    person.count++;
    total++;
    authors.set(key, person);
  }
  const people = [...authors.values()].sort((a, b) => b.count - a.count);
  // If nobody reaches the limit, keep everyone who shares the top count. Picking one would be a guess.
  return people.filter(({ count }) => count === people[0].count || count * 10 >= total || count >= 5)
    .map(({ name, count }) => ({ name, share: Math.round(count * 100 / total) }));
}

function encodePath(path) {
  return path.split('/').map(encodeURIComponent).join('/');
}

async function previewFolder(repo, branch, folder, readme) {
  const query = new URLSearchParams({ path: folder, per_page: '100', sha: branch });
  const history = await github(`${repo}/commits?${query}`);
  if (!Array.isArray(history)) throw failure();
  const commits = history.slice(0, 100);
  const known = contributors(commits);
  if (!known.length) return null;

  const name = folder.trim().slice(0, 60).replace(/\p{Surrogate}$/u, '').trimEnd();
  if (!name) return null;
  return {
    project: repo,
    name,
    description: commits.length === 1 ? 'Based on the last commit' : `Based on the last ${commits.length} commits`,
    people: known.map(person => person.name),
    shares: known.map(person => person.share),
    guideUrl: readme ? `https://github.com/${repo}/blob/${encodePath(branch)}/${encodePath(readme)}` : null,
  };
}

export async function previewRepository(input) {
  const requested = parseRepo(input);
  const metadata = await github(requested);
  if (metadata.private || (metadata.visibility && metadata.visibility !== 'public')) {
    throw failure(404, notFound);
  }
  if (metadata.private !== false && metadata.visibility !== 'public') throw failure();
  const repo = metadata.full_name ?? requested;
  const branch = metadata.default_branch;
  if (!branch || typeof branch !== 'string') throw failure();

  const { tree } = await github(`${repo}/git/trees/${encodeURIComponent(branch)}?recursive=1`);
  if (!Array.isArray(tree)) throw failure();
  const folders = [];
  const readmes = new Map();
  // Even a truncated tree can contain useful entries. Never fetch missing paths separately.
  for (const item of tree) {
    if (typeof item?.path !== 'string' || !item.type) throw failure();
    const { path, type } = item;
    if (path.startsWith('.')) continue;
    if (type === 'tree' && !path.includes('/') && folders.length < 8) folders.push(path);
    if (type === 'blob' && /^[^/]+\/readme(?:\.[^/]+)?$/i.test(path)) {
      readmes.set(path.split('/')[0], path);
    }
  }
  if (!folders.length) throw failure(422, noFolders);

  const results = await Promise.all(folders.map(folder => previewFolder(repo, branch, folder, readmes.get(folder))));
  const systems = results.filter(Boolean);
  if (!systems.length) throw failure(422, 'No human contributors found in the sampled folders.');
  return systems;
}
