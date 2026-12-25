import sharedCases from '../../vscode-extension/test/knowledge-cases.json' with { type: 'json' };
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { request } from './request.js';

const base = '/repos/team/project';
const directory = path => ({ path, type: 'tree' });
const file = path => ({ path, type: 'blob' });
const commit = login => ({ author: { login, type: 'User' } });
const preview = (repo = 'team/project') => request('POST', '/api/import/preview', { repo });
const missing = () => Response.json({ message: 'Not Found' }, { status: 404 });
const unavailable = { status: 502, body: { error: { message: 'GitHub did not answer. Please try again.' } } };

function repository(tree, history, truncated = false) {
  fetch.mockImplementation(async url => {
    const { pathname, searchParams } = new URL(url);
    if (pathname === base) return Response.json({ default_branch: 'release/v2', private: false });
    if (pathname === base + '/git/trees/release%2Fv2') return Response.json({ tree, truncated });
    if (pathname === base + '/commits') return Response.json(history(searchParams.get('path')));
    throw new Error('Unexpected GitHub endpoint');
  });
}

beforeEach(() => {
  vi.stubGlobal('fetch', vi.fn());
  vi.stubEnv('GITHUB_TOKEN', '');
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe('POST /api/import/preview', () => {
  it('follows a GitHub rename and uses full_name for the entire preview', async () => {
    const target = 'https://api.github.com/repositories/123';
    fetch.mockResolvedValueOnce(Response.redirect(target, 301))
      .mockResolvedValueOnce(Response.json({ private: false, default_branch: 'main', full_name: 'react/react' }))
      .mockResolvedValueOnce(Response.json({ tree: [directory('lib'), file('lib/README.md')] }))
      .mockResolvedValueOnce(Response.json([commit('Sam')]));
    const res = await preview('facebook/old-react');
    expect(res.status).toBe(200);
    expect(fetch.mock.calls.map(([url]) => String(url))).toEqual([
      'https://api.github.com/repos/facebook/old-react', target,
      'https://api.github.com/repos/react/react/git/trees/main?recursive=1',
      'https://api.github.com/repos/react/react/commits?path=lib&per_page=100&sha=main',
    ]);
    expect(res.body[0]).toMatchObject({
      project: 'react/react', guideUrl: 'https://github.com/react/react/blob/main/lib/README.md',
    });
  });

  it.each(['http://api.github.com', 'https://api.github.com.example.org', 'https://api.github.com:8443'])(
    'stops before following a redirect to %s', async origin => {
      vi.spyOn(console, 'error').mockImplementation(() => {});
      vi.stubEnv('GITHUB_TOKEN', 'test-value');
      fetch.mockResolvedValueOnce(Response.redirect(origin + '/repositories/123', 301));
      expect(await preview()).toEqual(unavailable);
      expect(fetch).toHaveBeenCalledTimes(1);
    });

  it('rejects a final response outside the GitHub API', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const response = Response.json({ private: false, default_branch: 'main' });
    Object.defineProperty(response, 'url', { value: 'https://example.org/repositories/123' });
    fetch.mockResolvedValueOnce(response);
    expect(await preview()).toEqual(unavailable);
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('previews the default branch, including the 10% boundary, name fallback and README risk', async () => {
    const guide = 'https://github.com/team/project/blob/release/v2/web%20app/ReAdMe.MD';
    const history = [
      ...Array(89).fill(commit('Priya')),
      ...Array(10).fill({ author: null, commit: { author: { name: ' Arjun ' } } }),
      commit('Meera'),
    ];
    repository([directory('web app'), directory('api'), directory('docs'),
      file('web app/ReAdMe.MD'), file('README.md'), directory('docs/sub'), file('docs/sub/README.md')],
      folder => folder === 'api' ? [commit('Priya')] : history);
    const res = await preview('https://github.com/team/project/');
    expect(res.status).toBe(200);
    expect(res.body).toEqual([
      { project: 'team/project', name: 'web app', people: ['Priya', 'Arjun'], shares: [89, 10], risk: 'low', guideUrl: guide,
        description: 'Based on the last 100 commits' },
      { project: 'team/project', name: 'api', people: ['Priya'], shares: [100], risk: 'high', guideUrl: null,
        description: 'Based on the last commit' },
      { project: 'team/project', name: 'docs', people: ['Priya', 'Arjun'], shares: [89, 10], risk: 'medium', guideUrl: null,
        description: 'Based on the last 100 commits' },
    ]);
    for (const [url, options] of fetch.mock.calls) {
      const { origin, pathname, searchParams } = new URL(url);
      expect(origin).toBe('https://api.github.com');
      expect(options.redirect).toBe('manual');
      expect(options.headers.Authorization).toBeUndefined();
      if (pathname.endsWith('/commits')) {
        expect(searchParams.get('sha')).toBe('release/v2');
        expect(searchParams.get('per_page')).toBe('100');
      } else if (pathname !== base) {
        expect(searchParams.get('recursive')).toBe('1');
      }
    }
  });

  it.each([
    [[16, 9, 5, 4], 100, ['dougwilson', 'wesleytodd', 'jonchurch']],
    [[28, 6, 2], 36, ['dougwilson', 'wesleytodd']],
    [[68, 4], 100, ['dougwilson']],
  ])('applies both thresholds to %j commits out of %i', async (counts, total, expected) => {
    const names = ['dougwilson', 'wesleytodd', 'jonchurch', 'fourth'];
    const history = counts.flatMap((count, i) => Array(count).fill(commit(names[i])));
    while (history.length < total) history.push(commit('other' + history.length));
    repository([directory('lib')], () => history);
    expect((await preview()).body[0].people).toEqual(expected);
  });

  it('rounds an exact half up', async () => {
    repository([directory('src')], () => [...Array(23).fill(commit('A')), ...Array(17).fill(commit('B'))]);
    expect((await preview()).body[0].shares).toEqual([58, 43]);
  });

  it('excludes bots from the threshold and skips bot-only folders', async () => {
    const bots = [{ author: { type: 'Bot', login: 'ci' } }, commit('build[bot]')];
    repository([directory('web'), directory('generated')], folder => folder === 'web'
      ? [...bots, ...Array(9).fill(commit('A')), commit('B')] : bots);
    const res = await preview();
    expect(res.body).toHaveLength(1);
    expect(res.body[0].people).toEqual(['A', 'B']);
    // Bots are left out of the total, so the shares are not 75 and 8.
    expect(res.body[0].shares).toEqual([90, 10]);
  });

  const signed = (name, login) => ({ author: login ? { login, type: 'User' } : null, commit: { author: { name } } });

  it('counts commits without an account for the person with the same Git name, so one person is not two', async () => {
    repository([directory('ext')], () => [
      ...Array(8).fill(signed('Kenneth Reitz', 'kennethreitz')), ...Array(2).fill(signed(' kenneth reitz ')),
    ]);
    const [folder] = (await preview()).body;
    expect(folder).toMatchObject({ people: ['kennethreitz'], shares: [100], risk: 'high' });
  });

  it('still skips bots and blank names when an account uses the same Git name', async () => {
    repository([directory('ext')], () => [
      signed('Build Bot', 'asha'), signed(' ', 'asha'), signed('Ravi', 'ravi'), signed('Ravi', 'ravi'),
      ...Array(5).fill(signed('Build Bot')), ...Array(5).fill(signed(' ')),
    ]);
    expect((await preview()).body[0]).toMatchObject({ people: ['asha', 'ravi'], shares: [50, 50] });
  });

  it('does not guess when two accounts use the same Git name', async () => {
    repository([directory('ext')], () => [signed('Sam', 'sam-one'), signed('Sam', 'sam-two'), signed('Sam', 'sam-one'), signed('Sam')]);
    expect((await preview()).body[0].people).toEqual(['sam-one', 'sam-two', 'Sam']);
  });

  it('uses exactly ten requests for eight visible folders and falls back to the top author', async () => {
    const folders = Array.from({ length: 10 }, (_, i) => directory(i + 'x'.repeat(80)));
    const history = Array.from({ length: 20 }, (_, i) => commit('user' + i));
    repository([directory('.hidden'), file('LICENSE'), ...folders],
      () => [...history, commit('USER7')]);
    const res = await preview();
    expect(res.body).toHaveLength(8);
    res.body.forEach((folder, i) => {
      expect(folder.name).toBe(folders[i].path.slice(0, 60));
      expect(folder.people).toEqual(['user7']);
    });
    expect(fetch).toHaveBeenCalledTimes(10);
    expect(fetch.mock.calls.slice(2).map(([url]) => new URL(url).searchParams.get('path')))
      .toEqual(folders.slice(0, 8).map(folder => folder.path));
  });

  // The VS Code extension uses the same file, so the two copies of the rule cannot drift apart.
  it.each(sharedCases)('follows the shared rule: $why', async ({ commits, knows, shares }) => {
    const history = Object.entries(commits).flatMap(([name, count]) => Array.from({ length: count }, () => commit(name)));
    repository([directory('src')], () => history);
    expect((await preview()).body[0]).toMatchObject({ people: knows, shares });
  });

  it('keeps the longest GitHub project name and shortens only the folder name', async () => {
    const repo = 'o'.repeat(39) + '/' + 'r'.repeat(100);
    const path = 'f'.repeat(80);
    fetch.mockResolvedValueOnce(Response.json({ default_branch: 'main', private: false }))
      .mockResolvedValueOnce(Response.json({ tree: [directory(path), file(path + '/README.md')] }))
      .mockResolvedValueOnce(Response.json([commit('Sam')]));
    const res = await preview(repo);
    expect(res.body[0]).toMatchObject({
      project: repo, name: 'f'.repeat(60),
      guideUrl: `https://github.com/${repo}/blob/main/${path}/README.md`,
    });
    const url = new URL(fetch.mock.calls[2][0]);
    expect(url.pathname).toBe(`/repos/${repo}/commits`);
    expect(url.searchParams.get('path')).toBe(path);
  });

  it('keeps everyone who shares the top count when nobody reaches the limit', async () => {
    const history = Array.from({ length: 20 }, (_, i) => commit('user' + i));
    repository([directory('src')], () => [...history, commit('user3'), commit('user8')]);
    const [folder] = (await preview()).body;
    expect(folder.people).toEqual(['user3', 'user8']);
    expect(folder.risk).toBe('medium');
  });

  it('does not cut a folder name in the middle of an emoji', async () => {
    const prefix = 'x'.repeat(59);
    repository([directory(prefix + '📁')], () => [commit('Sam')]);
    expect((await preview()).body[0].name).toBe(prefix);
  });

  it('uses only returned direct README files even on a truncated tree', async () => {
    repository([directory('src'), directory('lib'), file('src/readme'), file('lib/readme-old.md')],
      () => [commit('A'), commit('B')], true);
    const res = await preview();
    expect(res.body.map(folder => folder.risk)).toEqual(['low', 'medium']);
    expect(res.body[0].guideUrl).toBe('https://github.com/team/project/blob/release/v2/src/readme');
    expect(fetch).toHaveBeenCalledTimes(4);
  });

  it.each(['project', 'a/..', 'team/a/b', 'bad owner/repo', 'https://example.org/x/y',
    'owner/repo?ref=main', 'https://github.com/../name', null, 42])('rejects %j locally', async repo => {
    expect((await preview(repo)).status).toBe(400);
    expect(fetch).not.toHaveBeenCalled();
  });

  it('returns 404 for a missing or private project even with a token', async () => {
    vi.stubEnv('GITHUB_TOKEN', 'test-value');
    fetch.mockResolvedValueOnce(missing()).mockResolvedValueOnce(Response.json({ private: true }));
    expect((await preview()).status).toBe(404);
    expect((await preview()).status).toBe(404);
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(fetch.mock.calls[0][1].headers.Authorization).toBe('Bearer test-value');
  });

  it('returns 422 when there are no visible folders', async () => {
    repository([directory('.config')]);
    expect((await preview()).status).toBe(422);
  });

  it.each([404, 409])('explains an empty Git repository (%i)', async status => {
    fetch.mockResolvedValueOnce(Response.json({ default_branch: 'main', private: false }))
      .mockResolvedValueOnce(Response.json({ message: 'Git Repository is empty.' }, { status }));
    const res = await preview();
    expect(res.status).toBe(422);
    expect(res.body.error.message).toMatch(/no visible top-level folders/i);
  });

  it('does not read content without public metadata', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.stubEnv('GITHUB_TOKEN', 'test-value');
    fetch.mockResolvedValueOnce(Response.json({ default_branch: 'main', visibility: 'internal' }))
      .mockResolvedValueOnce(Response.json({ default_branch: 'main' }));
    expect((await preview()).status).toBe(404);
    expect((await preview()).status).toBe(502);
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it('does not offer invalid systems when all commits are automated', async () => {
    repository([directory('build')], () => [commit('deploy[bot]')]);
    expect((await preview()).status).toBe(422);
  });

  it.each([403, 429])('reports a GitHub rate limit (%i)', async status => {
    fetch.mockResolvedValue(Response.json({}, { status, headers: { 'x-ratelimit-remaining': '0' } }));
    const res = await preview();
    expect(res.status).toBe(429);
    expect(res.body.error.message).toMatch(/rate limit/i);
  });

  it('uses a ten second timeout and sanitizes fetch failures', async () => {
    vi.stubEnv('GITHUB_TOKEN', 'test-value');
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const timeout = vi.spyOn(AbortSignal, 'timeout');
    fetch.mockRejectedValue(new DOMException('test-value', 'TimeoutError'));
    const res = await preview();
    expect(timeout).toHaveBeenCalledWith(10_000);
    expect(fetch.mock.calls[0][1].signal).toBe(timeout.mock.results[0].value);
    expect(res).toEqual(unavailable);
    expect(JSON.stringify(res)).not.toContain('test-value');
    expect(String(log.mock.calls)).not.toContain('test-value');
  });

  it('maps other upstream failures to 502', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    fetch.mockResolvedValue(new Response('unavailable', { status: 503 }));
    expect(await preview()).toEqual(unavailable);
  });
});
