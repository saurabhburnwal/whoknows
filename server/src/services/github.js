const notFound = 'Repository not found or private.';
const noFolders = 'This repository has no visible top-level folders.';

function failure(status = 502, message = 'GitHub request failed') {
  return Object.assign(new Error(message), { status });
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
    response = await fetch(`https://api.github.com/repos/${path}`, {
      headers, redirect: 'error', signal: AbortSignal.timeout(10_000),
    });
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
  if (response.status === 404) {
    if (/repository is empty/i.test(data?.message)) throw failure(422, noFolders);
    throw failure(404, notFound);
  }
  if (!response.ok || !data) throw failure();
  return data;
}

function contributors(commits) {
  const authors = new Map();
  let total = 0;
  for (const entry of commits) {
    if (!entry || typeof entry !== 'object') throw failure();
    const { author, commit } = entry;
    const name = author?.login || commit?.author?.name;
    if (name != null && typeof name !== 'string') throw failure();
    const displayName = name?.trim();
    if (!displayName || author?.type === 'Bot' || /(\[bot\]|[-_ ]bot|^bot|^dependabot)$/i.test(displayName)) continue;
    const key = displayName.toLowerCase();
    const person = authors.get(key) || { name: displayName, count: 0 };
    person.count++;
    total++;
    authors.set(key, person);
  }
  const ranked = [...authors.values()].sort((a, b) => b.count - a.count);
  return ranked.filter(({ count }, index) => index === 0 || count * 10 >= total)
    .map(({ name }) => name);
}

function encodePath(path) {
  return path.split('/').map(encodeURIComponent).join('/');
}

async function previewFolder(repo, branch, folder, readme) {
  const query = new URLSearchParams({ path: folder, per_page: '100', sha: branch });
  const history = await github(`${repo}/commits?${query}`);
  if (!Array.isArray(history)) throw failure();
  const commits = history.slice(0, 100);
  const people = contributors(commits);
  if (!people.length) return null;

  // Leave room for the folder even when the repository name alone exceeds 60 characters.
  const project = repo.split('/')[1].slice(0, 59 - Math.min(folder.length, 20));
  const name = `${project}/${folder}`.slice(0, 60).trimEnd();
  return {
    name,
    description: commits.length === 1 ? 'Based on the last commit' : `Based on the last ${commits.length} commits`,
    people,
    guideUrl: readme ? `https://github.com/${repo}/blob/${encodePath(branch)}/${encodePath(readme)}` : null,
  };
}

export async function previewRepository(input) {
  const repo = parseRepo(input);
  const metadata = await github(repo);
  if (metadata.private || (metadata.visibility && metadata.visibility !== 'public')) {
    throw failure(404, notFound);
  }
  if (metadata.private !== false && metadata.visibility !== 'public') throw failure();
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
