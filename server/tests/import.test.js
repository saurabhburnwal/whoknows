import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { request } from './request.js';

const base = '/repos/team/project';
const directory = path => ({ path, type: 'tree' });
const file = path => ({ path, type: 'blob' });
const commit = login => ({ author: { login, type: 'User' } });
const preview = (repo = 'team/project') => request('POST', '/api/import/preview', { repo });
const missing = () => Response.json({ message: 'Not Found' }, { status: 404 });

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
      { project: 'project', name: 'web app', people: ['Priya', 'Arjun'], risk: 'low', guideUrl: guide,
        description: 'Based on the last 100 commits' },
      { project: 'project', name: 'api', people: ['Priya'], risk: 'high', guideUrl: null,
        description: 'Based on the last commit' },
      { project: 'project', name: 'docs', people: ['Priya', 'Arjun'], risk: 'medium', guideUrl: null,
        description: 'Based on the last 100 commits' },
    ]);
    for (const [url, options] of fetch.mock.calls) {
      const { origin, pathname, searchParams } = new URL(url);
      expect(origin).toBe('https://api.github.com');
      expect(options.redirect).toBe('error');
      expect(options.headers.Authorization).toBeUndefined();
      if (pathname.endsWith('/commits')) {
        expect(searchParams.get('sha')).toBe('release/v2');
        expect(searchParams.get('per_page')).toBe('100');
      } else if (pathname !== base) {
        expect(searchParams.get('recursive')).toBe('1');
      }
    }
  });

  it('excludes bots from the threshold and skips bot-only folders', async () => {
    const bots = [{ author: { type: 'Bot', login: 'ci' } }, commit('build[bot]')];
    repository([directory('web'), directory('generated')], folder => folder === 'web'
      ? [...bots, ...Array(9).fill(commit('A')), commit('B')] : bots);
    const res = await preview();
    expect(res.body).toHaveLength(1);
    expect(res.body[0].people).toEqual(['A', 'B']);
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

  it('limits project and folder separately without shortening GitHub paths', async () => {
    const repo = 'team/' + 'r'.repeat(75);
    const path = 'f'.repeat(80);
    fetch.mockResolvedValueOnce(Response.json({ default_branch: 'main', private: false }))
      .mockResolvedValueOnce(Response.json({ tree: [directory(path), file(path + '/README.md')] }))
      .mockResolvedValueOnce(Response.json([commit('Sam')]));
    const res = await preview(repo);
    expect(res.body[0]).toMatchObject({
      project: 'r'.repeat(60), name: 'f'.repeat(60),
      guideUrl: `https://github.com/${repo}/blob/main/${path}/README.md`,
    });
    const url = new URL(fetch.mock.calls[2][0]);
    expect(url.pathname).toBe(`/repos/${repo}/commits`);
    expect(url.searchParams.get('path')).toBe(path);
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
    expect(res.status).toBe(502);
    expect(JSON.stringify(res)).not.toContain('test-value');
    expect(String(log.mock.calls)).not.toContain('test-value');
  });

  it('maps other upstream failures to 502', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    fetch.mockResolvedValue(new Response('unavailable', { status: 503 }));
    expect((await preview()).status).toBe(502);
  });
});
