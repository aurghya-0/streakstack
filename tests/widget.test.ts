import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { clearWidgetCache } from '../lib/cache';
import { handleWidgetRequest } from '../lib/widget';

const originalToken = process.env.GITHUB_TOKEN;

const calendarHtml = `
  <td data-date="2026-12-20" id="contribution-day-component-0-0" data-level="2"></td>
  <td data-date="2026-12-21" id="contribution-day-component-0-1" data-level="3"></td>
  <tool-tip for="contribution-day-component-0-0">2 contributions on December 20th.</tool-tip>
  <tool-tip for="contribution-day-component-0-1">3 contributions on December 21st.</tool-tip>
`;

function json(body: unknown, headers: Record<string, string> = {}, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...headers },
  });
}

function createFetchMock(): ReturnType<typeof vi.fn> {
  return vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);

    if (url.startsWith('https://github.com/users/')) {
      if (url.includes('/nobody/')) return new Response('missing', { status: 404 });
      return new Response(calendarHtml, {
        status: 200,
        headers: { 'Content-Type': 'text/html' },
      });
    }

    if (url === 'https://api.github.com/graphql') {
      const payload = JSON.parse(String(init?.body)) as { variables?: { cursor?: string | null } };
      if (!payload.variables?.cursor) {
        return json({
          data: {
            user: {
              login: 'octocat',
              repositories: {
                pageInfo: { hasNextPage: false, endCursor: null },
                nodes: [
                  {
                    nameWithOwner: 'octocat/alpha',
                    languages: {
                      edges: [
                        { size: 800, node: { name: 'TypeScript', color: '#3178c6' } },
                        { size: 200, node: { name: 'CSS', color: '#563d7c' } },
                      ],
                    },
                  },
                  {
                    nameWithOwner: 'octocat/beta',
                    languages: {
                      edges: [{ size: 1000, node: { name: 'Rust', color: '#dea584' } }],
                    },
                  },
                ],
              },
            },
          },
        });
      }
    }

    if (url.includes('/users/octocat/repos')) {
      return json(
        [
          { name: 'alpha', fork: false, language: 'TypeScript', size: 100 },
          { name: 'beta', fork: false, language: 'Rust', size: 100 },
          { name: 'empty', fork: false, language: null, size: 1 },
        ],
        { 'x-ratelimit-remaining': '55' },
      );
    }
    if (url.includes('/users/nobody/repos')) {
      return json({ message: 'Not Found' }, {}, 404);
    }
    if (url.endsWith('/repos/octocat/alpha/languages')) {
      return json({ TypeScript: 800, CSS: 200 });
    }
    if (url.endsWith('/repos/octocat/beta/languages')) {
      return json({ Rust: 1000 });
    }
    return json({ message: 'Not Found' }, {}, 404);
  });
}

describe('handleWidgetRequest', () => {
  beforeEach(() => {
    clearWidgetCache();
    delete process.env.GITHUB_TOKEN;
    vi.restoreAllMocks();
  });

  afterAll(() => {
    if (originalToken === undefined) delete process.env.GITHUB_TOKEN;
    else process.env.GITHUB_TOKEN = originalToken;
  });

  it('renders a combined widget from contributions and REST languages', async () => {
    const fetchMock = createFetchMock();
    vi.stubGlobal('fetch', fetchMock);

    const response = await handleWidgetRequest(
      new URLSearchParams('username=octocat&theme=github&langs_count=2'),
    );

    expect(response.status).toBe(200);
    expect(response.headers['Content-Type']).toContain('image/svg+xml');
    expect(response.headers['Cache-Control']).toContain('s-maxage=3600');
    expect(response.headers['X-Widget-Status']).toBe('ok');
    expect(response.body).toContain('<svg');
    expect(response.body).toContain('CODING STREAK');
    expect(response.body).toContain('MOST USED LANGUAGES');
    expect(response.body).toContain('TypeScript');
    expect(response.body).toContain('Rust');
    expect(response.body).not.toContain('>CSS<');
    expect(response.body).toContain('50.0%');
    expect(response.body).toContain('40.0%');
    expect(response.body).toContain('>5</text>');
    expect(response.body).toContain('>2 days</text>');
    expect(response.body).toContain('By code bytes across 3 public repos');
    expect(fetchMock).toHaveBeenCalledTimes(4);
  });

  it('caches successful data between requests', async () => {
    const fetchMock = createFetchMock();
    vi.stubGlobal('fetch', fetchMock);

    const first = await handleWidgetRequest(new URLSearchParams('username=octocat'));
    const second = await handleWidgetRequest(
      new URLSearchParams('username=octocat&theme=light&langs_count=1'),
    );

    expect(first.headers['X-Widget-Status']).toBe('ok');
    expect(second.headers['X-Widget-Status']).toBe('ok');
    expect(second.body).toContain('#f6f8fa');
    expect(fetchMock).toHaveBeenCalledTimes(4);
  });

  it('deduplicates concurrent loads for the same user', async () => {
    const fetchMock = createFetchMock();
    vi.stubGlobal('fetch', fetchMock);

    const [first, second] = await Promise.all([
      handleWidgetRequest(new URLSearchParams('username=octocat')),
      handleWidgetRequest(new URLSearchParams('username=Octocat&theme=radical')),
    ]);

    expect(first.headers['X-Widget-Status']).toBe('ok');
    expect(second.headers['X-Widget-Status']).toBe('ok');
    expect(fetchMock).toHaveBeenCalledTimes(4);
  });

  it('uses GraphQL languages when GITHUB_TOKEN is configured', async () => {
    process.env.GITHUB_TOKEN = 'test-token';
    const fetchMock = createFetchMock();
    vi.stubGlobal('fetch', fetchMock);

    const response = await handleWidgetRequest(new URLSearchParams('username=octocat'));

    expect(response.headers['X-Widget-Status']).toBe('ok');
    expect(response.body).toContain('TypeScript');
    expect(response.body).toContain('Rust');
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(
      fetchMock.mock.calls.some(([url]) => String(url) === 'https://api.github.com/graphql'),
    ).toBe(true);
  });

  it('only fetches the data a variant needs', async () => {
    const fetchMock = createFetchMock();
    vi.stubGlobal('fetch', fetchMock);

    const streakResponse = await handleWidgetRequest(
      new URLSearchParams('username=octocat&variant=streak'),
    );

    expect(streakResponse.headers['X-Widget-Status']).toBe('ok');
    expect(streakResponse.body).toContain('CODING STREAK');
    expect(streakResponse.body).not.toContain('MOST USED LANGUAGES');
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(String(fetchMock.mock.calls[0][0])).toContain(
      'github.com/users/octocat/contributions',
    );

    fetchMock.mockClear();
    const languagesResponse = await handleWidgetRequest(
      new URLSearchParams('username=octocat&variant=languages'),
    );

    expect(languagesResponse.headers['X-Widget-Status']).toBe('ok');
    expect(languagesResponse.body).toContain('MOST USED LANGUAGES');
    expect(languagesResponse.body).not.toContain('CODING STREAK');
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it('returns an error SVG for an unknown variant', async () => {
    const fetchMock = createFetchMock();
    vi.stubGlobal('fetch', fetchMock);

    const response = await handleWidgetRequest(
      new URLSearchParams('username=octocat&variant=pie'),
    );

    expect(response.headers['X-Widget-Error']).toBe('invalid-option');
    expect(response.body).toContain('Invalid widget option');
    expect(response.body).toContain('Unknown variant');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('returns an error SVG for a missing username without fetching', async () => {
    const fetchMock = createFetchMock();
    vi.stubGlobal('fetch', fetchMock);

    const response = await handleWidgetRequest(new URLSearchParams(''));

    expect(response.status).toBe(200);
    expect(response.headers['Content-Type']).toContain('image/svg+xml');
    expect(response.headers['Cache-Control']).toBe('no-store');
    expect(response.headers['X-Widget-Error']).toBe('missing-username');
    expect(response.body).toContain('Add a GitHub username');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('returns a themed error SVG for invalid options', async () => {
    const fetchMock = createFetchMock();
    vi.stubGlobal('fetch', fetchMock);

    const response = await handleWidgetRequest(
      new URLSearchParams('username=octocat&theme=light&langs_count=99'),
    );

    expect(response.headers['X-Widget-Error']).toBe('invalid-option');
    expect(response.body).toContain('Invalid widget option');
    expect(response.body).toContain('#ffffff');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('returns a friendly error when the user does not exist', async () => {
    vi.stubGlobal('fetch', createFetchMock());

    const response = await handleWidgetRequest(new URLSearchParams('username=nobody'));

    expect(response.headers['X-Widget-Status']).toBe('error');
    expect(response.headers['X-Widget-Error']).toBe('user-not-found');
    expect(response.body).toContain('GitHub user not found');
    expect(response.body).toContain('@nobody');
  });

  it('surfaces rate limit failures from the language API', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.startsWith('https://github.com/')) {
          return new Response(calendarHtml, { status: 200 });
        }
        return json({ message: 'rate limited' }, {}, 403);
      }),
    );

    const response = await handleWidgetRequest(new URLSearchParams('username=octocat'));

    expect(response.headers['X-Widget-Error']).toBe('rate-limited');
    expect(response.body).toContain('GitHub rate limit reached');
    expect(response.body).toContain('GITHUB_TOKEN');
  });
});
