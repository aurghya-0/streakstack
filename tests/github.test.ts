import { describe, expect, it, vi } from 'vitest';
import { isWidgetError } from '../lib/errors';
import {
  fetchContributions,
  fetchLanguagesWithGraphQL,
  fetchLanguagesWithRest,
} from '../lib/github';

type FetchMock = ReturnType<typeof vi.fn<typeof fetch>>;

function jsonResponse(
  body: unknown,
  init: { status?: number; headers?: Record<string, string> } = {},
): Response {
  return new Response(JSON.stringify(body), {
    status: init.status ?? 200,
    headers: {
      'Content-Type': 'application/json',
      ...(init.headers ?? {}),
    },
  });
}

function htmlResponse(html: string, status = 200): Response {
  return new Response(html, {
    status,
    headers: { 'Content-Type': 'text/html' },
  });
}

function expectWidgetError(error: unknown, code: string): void {
  expect(isWidgetError(error)).toBe(true);
  if (isWidgetError(error)) expect(error.code).toBe(code);
}

const calendarHtml = `
  <td data-date="2026-12-20" id="contribution-day-component-0-0" data-level="1"></td>
  <td data-date="2026-12-21" id="contribution-day-component-0-1" data-level="0"></td>
  <tool-tip for="contribution-day-component-0-0">2 contributions on December 20th.</tool-tip>
  <tool-tip for="contribution-day-component-0-1">No contributions on December 21st.</tool-tip>
`;

describe('fetchContributions', () => {
  it('fetches and parses the public contribution calendar', async () => {
    const fetchMock = vi.fn(async () => htmlResponse(calendarHtml)) as unknown as FetchMock;
    const days = await fetchContributions('octocat', fetchMock);

    expect(days).toEqual([
      { date: '2026-12-20', count: 2 },
      { date: '2026-12-21', count: 0 },
    ]);
    expect(fetchMock).toHaveBeenCalledWith(
      'https://github.com/users/octocat/contributions',
      expect.objectContaining({ headers: expect.objectContaining({ Accept: 'text/html,application/xhtml+xml' }) }),
    );
  });

  it('maps 404 to user-not-found', async () => {
    const fetchMock = vi.fn(async () => htmlResponse('missing', 404)) as unknown as FetchMock;
    await expect(fetchContributions('nobody-here', fetchMock)).rejects.toSatisfy(
      (error: unknown) => {
        expectWidgetError(error, 'user-not-found');
        return true;
      },
    );
  });

  it('maps 429 to rate-limited', async () => {
    const fetchMock = vi.fn(async () => htmlResponse('slow down', 429)) as unknown as FetchMock;
    await expect(fetchContributions('octocat', fetchMock)).rejects.toSatisfy(
      (error: unknown) => {
        expectWidgetError(error, 'rate-limited');
        return true;
      },
    );
  });

  it('maps network failures to upstream-error', async () => {
    const fetchMock = vi.fn(async () => {
      throw new Error('socket hang up');
    }) as unknown as FetchMock;
    await expect(fetchContributions('octocat', fetchMock)).rejects.toSatisfy(
      (error: unknown) => {
        expectWidgetError(error, 'upstream-error');
        return true;
      },
    );
  });
});

describe('fetchLanguagesWithGraphQL', () => {
  const pageOne = {
    data: {
      user: {
        login: 'octocat',
        repositories: {
          pageInfo: { hasNextPage: true, endCursor: 'cursor-1' },
          nodes: [
            {
              nameWithOwner: 'octocat/alpha',
              languages: {
                edges: [
                  { size: 1000, node: { name: 'TypeScript', color: '#3178c6' } },
                  { size: 0, node: { name: 'Empty', color: null } },
                ],
              },
            },
            { nameWithOwner: 'octocat/empty', languages: { edges: [] } },
          ],
        },
      },
    },
  };

  const pageTwo = {
    data: {
      user: {
        login: 'octocat',
        repositories: {
          pageInfo: { hasNextPage: false, endCursor: null },
          nodes: [
            {
              nameWithOwner: 'octocat/beta',
              languages: {
                edges: [{ size: 500, node: { name: 'Rust', color: null } }],
              },
            },
          ],
        },
      },
    },
  };

  it('paginates repositories, sends the token, and keeps empty repos in the count', async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(jsonResponse(pageOne))
      .mockResolvedValueOnce(jsonResponse(pageTwo));

    const result = await fetchLanguagesWithGraphQL('octocat', 'secret-token', fetchMock);

    expect(result.partial).toBe(false);
    expect(result.repos).toEqual([
      {
        repo: 'octocat/alpha',
        languages: [{ name: 'TypeScript', bytes: 1000, color: '#3178c6' }],
      },
      { repo: 'octocat/empty', languages: [] },
      {
        repo: 'octocat/beta',
        languages: [{ name: 'Rust', bytes: 500, color: null }],
      },
    ]);
    expect(fetchMock).toHaveBeenCalledTimes(2);

    const firstCall = fetchMock.mock.calls[0];
    expect(firstCall[0]).toBe('https://api.github.com/graphql');
    const firstInit = firstCall[1] as RequestInit;
    expect((firstInit.headers as Record<string, string>).Authorization).toBe(
      'Bearer secret-token',
    );
    expect(JSON.parse(String(firstInit.body))).toMatchObject({
      variables: { login: 'octocat', cursor: null },
    });

    const secondInit = fetchMock.mock.calls[1][1] as RequestInit;
    expect(JSON.parse(String(secondInit.body))).toMatchObject({
      variables: { login: 'octocat', cursor: 'cursor-1' },
    });
  });

  it('maps GraphQL NOT_FOUND errors to user-not-found', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      jsonResponse({
        data: { user: null },
        errors: [
          {
            type: 'NOT_FOUND',
            message: 'Could not resolve to a User with the login of nobody.',
          },
        ],
      }),
    );

    await expect(
      fetchLanguagesWithGraphQL('nobody', 'token', fetchMock),
    ).rejects.toSatisfy((error: unknown) => {
      expectWidgetError(error, 'user-not-found');
      return true;
    });
  });

  it('maps GraphQL rate limit errors to rate-limited', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      jsonResponse({
        data: { user: null },
        errors: [{ type: 'RATE_LIMITED', message: 'API rate limit exceeded' }],
      }),
    );

    await expect(
      fetchLanguagesWithGraphQL('octocat', 'token', fetchMock),
    ).rejects.toSatisfy((error: unknown) => {
      expectWidgetError(error, 'rate-limited');
      return true;
    });
  });

  it('explains a rejected token', async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValue(jsonResponse({ message: 'Bad credentials' }, { status: 401 }));

    await expect(
      fetchLanguagesWithGraphQL('octocat', 'bad-token', fetchMock),
    ).rejects.toSatisfy((error: unknown) => {
      expectWidgetError(error, 'upstream-error');
      if (isWidgetError(error)) expect(error.message).toContain('GITHUB_TOKEN');
      return true;
    });
  });
});

describe('fetchLanguagesWithRest', () => {
  function reposResponse(
    repos: unknown[],
    headers: Record<string, string> = { 'x-ratelimit-remaining': '55' },
  ): Response {
    return jsonResponse(repos, { headers });
  }

  it('aggregates languages for non-fork repos and skips empty ones', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes('/users/octocat/repos')) {
        return reposResponse([
          { name: 'alpha', fork: false, language: 'TypeScript', size: 100 },
          { name: 'forked', fork: true, language: 'C', size: 100 },
          { name: 'docs', fork: false, language: null, size: 10 },
          { name: 'beta', fork: false, language: 'Rust', size: 20 },
        ]);
      }
      if (url.endsWith('/repos/octocat/alpha/languages')) {
        return jsonResponse({ TypeScript: 800, CSS: 200 });
      }
      if (url.endsWith('/repos/octocat/beta/languages')) {
        return jsonResponse({ Rust: 500 });
      }
      return jsonResponse({ message: 'Not Found' }, { status: 404 });
    });

    const result = await fetchLanguagesWithRest('octocat', fetchMock);

    expect(result.partial).toBe(false);
    expect(result.repos).toEqual([
      {
        repo: 'alpha',
        languages: [
          { name: 'TypeScript', bytes: 800, color: null },
          { name: 'CSS', bytes: 200, color: null },
        ],
      },
      { repo: 'docs', languages: [] },
      { repo: 'beta', languages: [{ name: 'Rust', bytes: 500, color: null }] },
    ]);
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(
      fetchMock.mock.calls.some(([url]) => String(url).includes('forked')),
    ).toBe(false);
  });

  it('respects the remaining unauthenticated rate-limit budget', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes('/users/octocat/repos')) {
        return reposResponse(
          [
            { name: 'alpha', fork: false, language: 'TypeScript', size: 100 },
            { name: 'beta', fork: false, language: 'Rust', size: 20 },
          ],
          { 'x-ratelimit-remaining': '1' },
        );
      }
      return jsonResponse(
        { TypeScript: 800 },
        { headers: { 'x-ratelimit-remaining': '0' } },
      );
    });

    const result = await fetchLanguagesWithRest('octocat', fetchMock);

    expect(result.partial).toBe(true);
    expect(result.repos).toHaveLength(1);
    expect(result.repos[0].repo).toBe('alpha');
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('marks results partial when there are more repository pages', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes('/users/octocat/repos')) {
        return reposResponse([{ name: 'alpha', fork: false, language: 'Go', size: 10 }], {
          'x-ratelimit-remaining': '50',
          link: '<https://api.github.com/user/1/repos?page=2>; rel="next"',
        });
      }
      return jsonResponse({ Go: 123 });
    });

    const result = await fetchLanguagesWithRest('octocat', fetchMock);
    expect(result.partial).toBe(true);
    expect(result.repos).toEqual([
      { repo: 'alpha', languages: [{ name: 'Go', bytes: 123, color: null }] },
    ]);
  });

  it('throws rate-limited when the language budget is already exhausted', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      reposResponse([{ name: 'alpha', fork: false, language: 'Go', size: 10 }], {
        'x-ratelimit-remaining': '0',
      }),
    );

    await expect(fetchLanguagesWithRest('octocat', fetchMock)).rejects.toSatisfy(
      (error: unknown) => {
        expectWidgetError(error, 'rate-limited');
        return true;
      },
    );
  });

  it('throws rate-limited when the first language request is blocked', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes('/users/octocat/repos')) {
        return reposResponse(
          [{ name: 'alpha', fork: false, language: 'Go', size: 10 }],
          { 'x-ratelimit-remaining': '10' },
        );
      }
      return jsonResponse({ message: 'rate limited' }, { status: 403 });
    });

    await expect(fetchLanguagesWithRest('octocat', fetchMock)).rejects.toSatisfy(
      (error: unknown) => {
        expectWidgetError(error, 'rate-limited');
        return true;
      },
    );
  });

  it('keeps partial data when one repository lookup fails', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes('/users/octocat/repos')) {
        return reposResponse([
          { name: 'alpha', fork: false, language: 'Go', size: 10 },
          { name: 'beta', fork: false, language: 'Rust', size: 10 },
        ]);
      }
      if (url.endsWith('/repos/octocat/alpha/languages')) {
        return jsonResponse({ message: 'boom' }, { status: 500 });
      }
      return jsonResponse({ Rust: 100 });
    });

    const result = await fetchLanguagesWithRest('octocat', fetchMock);
    expect(result.partial).toBe(true);
    expect(result.repos.find((repo) => repo.repo === 'beta')?.languages).toEqual([
      { name: 'Rust', bytes: 100, color: null },
    ]);
  });

  it('maps a missing user to user-not-found', async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValue(jsonResponse({ message: 'Not Found' }, { status: 404 }));

    await expect(fetchLanguagesWithRest('nobody', fetchMock)).rejects.toSatisfy(
      (error: unknown) => {
        expectWidgetError(error, 'user-not-found');
        return true;
      },
    );
  });
});
