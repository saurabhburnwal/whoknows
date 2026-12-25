import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { request } from './request.js';

const base = '/repos/team/project';
const directory = name => ({ name, type: 'dir' });
const commit = login => ({ author: { login, type: 'User' } });
const preview = (repo = 'team/project') => request('POST', '/api/import/preview', { repo });
const missing = () => Response.json({ message: 'Not Found' }, { status: 404 });

function repository(folders, history, readmes = {}) {
  fetch.mockImplementation(async url => {
    const { pathname, searchParams } = new URL(url);
    if (pathname === base) return Response.json({ default_branch: 'release/v2', private: false });
    if (pathname === base + '/contents') return Response.json(folders);
    if (pathname === base + '/commits') return Response.json(history(searchParams.get('path')));
    const folder = decodeURIComponent(pathname.slice((base + '/readme/').length));
    return readmes[folder] ? Response.json({ html_url: readmes[folder] }) : missing();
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
    const guide = 'https://github.com/team/project/blob/release/v2/web%20app/README.md';
    const history = [
      ...Array(89).fill(commit('Priya')),
      ...Array(10).fill({ author: null, commit: { author: { name: ' Arjun ' } } }),
      commit('Meera'),
    ];
    repository([directory('web app'), directory('api'), directory('docs')],
      folder => folder === 'api' ? [commit('Priya')] : history, { 'web app': guide });
    const res = await preview('https://github.com/team/project/');
    expect(res.status).toBe(200);
    expect(res.body).toEqual([
      { name: 'project/web app', people: ['Priya', 'Arjun'], risk: 'low', guideUrl: guide,
        description: 'Based on the last 100 commits' },
      { name: 'project/api', people: ['Priya'], risk: 'high', guideUrl: null,
        description: 'Based on the last commit' },
      { name: 'project/docs', people: ['Priya', 'Arjun'], risk: 'medium', guideUrl: null,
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
        expect(searchParams.get('ref')).toBe('release/v2');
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

  it('falls back to the top author and checks only the first eight visible folders', async () => {
    const folders = Array.from({ length: 10 }, (_, i) => directory(i + 'x'.repeat(80)));
    const history = Array.from({ length: 20 }, (_, i) => commit('user' + i));
    repository([directory('.hidden'), { type: 'file', name: 'LICENSE' }, ...folders],
      () => [...history, commit('USER7')]);
    const res = await preview();
    expect(res.body).toHaveLength(8);
    res.body.forEach((folder, i) => {
      expect(folder.name).toBe(('project/' + folders[i].name).slice(0, 60));
      expect(folder.people).toEqual(['user7']);
    });
    expect(fetch).toHaveBeenCalledTimes(18);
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
