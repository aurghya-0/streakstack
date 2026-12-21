import { WidgetError } from './errors';
import { normalizeContributionDays } from './streak';
import type {
  ContributionDay,
  RepoLanguageData,
} from './types';

type FetchLike = typeof fetch;

const GITHUB_API = 'https://api.github.com';
const GITHUB_WEB = 'https://github.com';
const USER_AGENT = 'streakstack-widget';
const FETCH_TIMEOUT_MS = 15_000;

/** Unauthenticated REST calls are limited to 60/hour per IP. */
const UNAUTH_REPO_LIMIT = 40;
const REST_CONCURRENCY = 5;
const GRAPHQL_PAGE_SIZE = 100;
const GRAPHQL_MAX_PAGES = 5;
const GRAPHQL_LANGS_PER_REPO = 25;

export interface LanguagesFetchResult {
  repos: RepoLanguageData[];
  partial: boolean;
}

function userNotFound(username: string): WidgetError {
  return new WidgetError(
    'user-not-found',
    `We couldn't find the GitHub user "@${username}". Check the spelling and try again.`,
    404,
  );
}

function rateLimited(message: string): WidgetError {
  return new WidgetError('rate-limited', message, 429);
}

function upstream(message: string): WidgetError {
  return new WidgetError('upstream-error', message, 502);
}

function apiHeaders(token?: string, accept = 'application/vnd.github+json'): Record<string, string> {
  return {
    'User-Agent': USER_AGENT,
    Accept: accept,
    'X-GitHub-Api-Version': '2022-11-28',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

function getAttr(tag: string, name: string): string | null {
  const pattern = new RegExp(
    `(?:^|\\s)${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`,
    'i',
  );
  const match = pattern.exec(tag);
  if (!match) return null;
  return match[1] ?? match[2] ?? null;
}

/**
 * Parses GitHub's public contribution calendar HTML.
 *
 * Each day is a `<td data-date data-level id="contribution-day-…">` and its
 * exact count lives in a matching `<tool-tip for="contribution-day-…">`.
 */
export function parseContributionCalendar(html: string): ContributionDay[] {
  const tooltipCounts = new Map<string, number>();
  const tooltipPattern = /<tool-tip\b([^>]*)>([\s\S]*?)<\/tool-tip>/gi;
  let match: RegExpExecArray | null;

  while ((match = tooltipPattern.exec(html)) !== null) {
    const id = getAttr(match[1], 'for');
    if (!id || !id.startsWith('contribution-day')) continue;

    const text = match[2]
      .replace(/<[^>]+>/g, ' ')
      .replace(/&nbsp;/gi, ' ')
      .replace(/\s+/g, ' ')
      .trim();

    if (/^no contributions?\b/i.test(text)) {
      tooltipCounts.set(id, 0);
      continue;
    }

    const countMatch = /([\d,]+)\s+contributions?\b/i.exec(text);
    if (countMatch) {
      tooltipCounts.set(id, Number(countMatch[1].replace(/,/g, '')));
    }
  }

  const days = new Map<string, ContributionDay>();
  const cellPattern = /<td\b([^>]*)>/gi;

  while ((match = cellPattern.exec(html)) !== null) {
    const attrs = match[1];
    const date = getAttr(attrs, 'data-date');
    if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) continue;

    const id = getAttr(attrs, 'id') ?? '';
    const levelAttr = getAttr(attrs, 'data-level');
    const level = levelAttr && /^\d+$/.test(levelAttr) ? Number(levelAttr) : 0;

    let count = tooltipCounts.get(id);
    if (count === undefined) {
      // Fallback for partial markup changes: level 0 means no activity, and
      // positive levels still preserve streak boundaries.
      count = level > 0 ? level : 0;
    }

    days.set(date, { date, count });
  }

  if (days.size > 0 && tooltipCounts.size === 0) {
    throw upstream(
      'GitHub returned contribution data in an unexpected format. Please try again later.',
    );
  }

  const normalized = normalizeContributionDays([...days.values()]);
  if (normalized.length === 0) {
    throw upstream(
      'GitHub returned contribution data in an unexpected format. Please try again later.',
    );
  }

  return normalized;
}

export async function fetchContributions(
  username: string,
  fetchImpl: FetchLike = fetch,
): Promise<ContributionDay[]> {
  const url = `${GITHUB_WEB}/users/${encodeURIComponent(username)}/contributions`;
  let response: Response;

  try {
    response = await fetchImpl(url, {
      headers: {
        'User-Agent': USER_AGENT,
        Accept: 'text/html,application/xhtml+xml',
      },
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });
  } catch {
    throw upstream('Could not reach GitHub. Please try again in a moment.');
  }

  if (response.status === 404) throw userNotFound(username);
  if (response.status === 429) {
    throw rateLimited(
      'GitHub is limiting contribution requests right now. Please try again in a few minutes.',
    );
  }
  if (!response.ok) {
    throw upstream(
      `GitHub returned an unexpected response (${response.status}) while reading contributions.`,
    );
  }

  const html = await response.text();
  return parseContributionCalendar(html);
}

interface GraphQLLanguageEdge {
  size?: number;
  node?: {
    name?: string;
    color?: string | null;
  } | null;
}

interface GraphQLRepositoryNode {
  nameWithOwner?: string;
  name?: string;
  languages?: {
    edges?: Array<GraphQLLanguageEdge | null> | null;
  } | null;
}

interface GraphQLResponse {
  data?: {
    user?: {
      login?: string;
      repositories?: {
        pageInfo?: {
          hasNextPage?: boolean;
          endCursor?: string | null;
        } | null;
        nodes?: Array<GraphQLRepositoryNode | null> | null;
      } | null;
    } | null;
  } | null;
  errors?: Array<{
    type?: string;
    message?: string;
  }>;
}

const LANGUAGES_QUERY = `
  query StreakStackLanguages($login: String!, $cursor: String) {
    user(login: $login) {
      login
      repositories(
        first: ${GRAPHQL_PAGE_SIZE}
        after: $cursor
        ownerAffiliations: [OWNER]
        isFork: false
        privacy: PUBLIC
        orderBy: { field: PUSHED_AT, direction: DESC }
      ) {
        pageInfo {
          hasNextPage
          endCursor
        }
        nodes {
          nameWithOwner
          languages(first: ${GRAPHQL_LANGS_PER_REPO}, orderBy: { field: SIZE, direction: DESC }) {
            edges {
              size
              node {
                name
                color
              }
            }
          }
        }
      }
    }
  }
`;

function classifyGraphQLErrors(
  errors: NonNullable<GraphQLResponse['errors']>,
  username: string,
): WidgetError {
  for (const error of errors) {
    const message = (error.message ?? '').toLowerCase();
    if (
      error.type === 'NOT_FOUND' ||
      message.includes('could not resolve to a user')
    ) {
      return userNotFound(username);
    }
    if (message.includes('bad credentials') || message.includes('invalid token')) {
      return upstream(
        'GitHub rejected the server GITHUB_TOKEN. Update or remove it and try again.',
      );
    }
    if (
      error.type === 'RATE_LIMITED' ||
      message.includes('rate limit') ||
      message.includes('something went wrong while executing your query')
    ) {
      return rateLimited(
        'GitHub is rate limiting requests for this widget. Please try again in a few minutes.',
      );
    }
  }
  return upstream(
    'GitHub returned an unexpected response while reading languages. Please try again.',
  );
}

export async function fetchLanguagesWithGraphQL(
  username: string,
  token: string,
  fetchImpl: FetchLike = fetch,
): Promise<LanguagesFetchResult> {
  const repos: RepoLanguageData[] = [];
  let cursor: string | null = null;
  let partial = false;

  for (let page = 0; page < GRAPHQL_MAX_PAGES; page++) {
    let response: Response;
    try {
      response = await fetchImpl(`${GITHUB_API}/graphql`, {
        method: 'POST',
        headers: {
          ...apiHeaders(token),
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          query: LANGUAGES_QUERY,
          variables: { login: username, cursor },
        }),
        signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      });
    } catch {
      throw upstream('Could not reach GitHub. Please try again in a moment.');
    }

    if (response.status === 401) {
      throw upstream(
        'GitHub rejected the server GITHUB_TOKEN. Update or remove it and try again.',
      );
    }
    if (response.status === 403 || response.status === 429) {
      throw rateLimited(
        'GitHub is rate limiting requests for this widget. Please try again in a few minutes.',
      );
    }
    if (!response.ok) {
      throw upstream(
        `GitHub returned an unexpected response (${response.status}) while reading languages.`,
      );
    }

    let payload: GraphQLResponse;
    try {
      payload = (await response.json()) as GraphQLResponse;
    } catch {
      throw upstream(
        'GitHub returned an unexpected response while reading languages. Please try again.',
      );
    }

    const user = payload.data?.user;
    if (!user) {
      if (payload.errors && payload.errors.length > 0) {
        throw classifyGraphQLErrors(payload.errors, username);
      }
      throw userNotFound(username);
    }

    const nodes = user.repositories?.nodes ?? [];
    for (const node of nodes) {
      if (!node) continue;
      const languages: RepoLanguageData['languages'] = [];
      for (const edge of node.languages?.edges ?? []) {
        if (!edge?.node?.name) continue;
        const bytes = Number(edge.size);
        if (!Number.isFinite(bytes) || bytes <= 0) continue;
        languages.push({
          name: edge.node.name,
          bytes,
          color: edge.node.color ?? null,
        });
      }
      repos.push({
        repo: node.nameWithOwner ?? node.name ?? 'repository',
        languages,
      });
    }

    const pageInfo = user.repositories?.pageInfo;
    if (pageInfo?.hasNextPage && pageInfo.endCursor) {
      if (page === GRAPHQL_MAX_PAGES - 1) {
        partial = true;
        break;
      }
      cursor = pageInfo.endCursor;
      continue;
    }
    break;
  }

  return { repos, partial };
}

interface RestRepository {
  name?: string;
  fork?: boolean;
  language?: string | null;
  size?: number;
}

function parseRemainingHeader(response: Response): number | null {
  const raw = response.headers.get('x-ratelimit-remaining');
  if (raw === null || !/^\d+$/.test(raw.trim())) return null;
  return Number(raw.trim());
}

function isLanguagePayload(
  payload: unknown,
): payload is Record<string, number> {
  return typeof payload === 'object' && payload !== null && !Array.isArray(payload);
}

export async function fetchLanguagesWithRest(
  username: string,
  fetchImpl: FetchLike = fetch,
): Promise<LanguagesFetchResult> {
  let response: Response;
  try {
    response = await fetchImpl(
      `${GITHUB_API}/users/${encodeURIComponent(username)}/repos?per_page=100&type=owner&sort=pushed&direction=desc`,
      {
        headers: apiHeaders(),
        signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      },
    );
  } catch {
    throw upstream('Could not reach GitHub. Please try again in a moment.');
  }

  if (response.status === 404) throw userNotFound(username);
  if (response.status === 403 || response.status === 429) {
    throw rateLimited(
      "GitHub's public API rate limit was reached before languages could be loaded. Add a GITHUB_TOKEN on the server for higher limits, or try again later.",
    );
  }
  if (!response.ok) {
    throw upstream(
      `GitHub returned an unexpected response (${response.status}) while reading repositories.`,
    );
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw upstream(
      'GitHub returned an unexpected response while reading repositories. Please try again.',
    );
  }
  if (!Array.isArray(payload)) {
    throw upstream(
      'GitHub returned an unexpected response while reading repositories. Please try again.',
    );
  }

  const repositories = payload as RestRepository[];
  const hasMorePages = /rel="next"/.test(response.headers.get('link') ?? '');
  const remaining = parseRemainingHeader(response) ?? UNAUTH_REPO_LIMIT;
  const languageBudget = Math.min(
    UNAUTH_REPO_LIMIT,
    Math.max(0, remaining),
  );

  const entries: RepoLanguageData[] = [];
  const queue: Array<{ index: number; name: string }> = [];
  let partial = hasMorePages;
  let skippedForBudget = false;

  for (const repository of repositories) {
    if (!repository || repository.fork || typeof repository.name !== 'string') {
      continue;
    }

    const entry: RepoLanguageData = { repo: repository.name, languages: [] };
    const mightHaveLanguages =
      typeof repository.language === 'string' &&
      repository.language.length > 0 &&
      (repository.size === undefined || repository.size > 0);

    if (!mightHaveLanguages) {
      entries.push(entry);
      continue;
    }

    if (queue.length >= languageBudget) {
      partial = true;
      skippedForBudget = true;
      continue;
    }

    entries.push(entry);
    queue.push({ index: entries.length - 1, name: repository.name });
  }

  if (skippedForBudget && queue.length === 0) {
    throw rateLimited(
      "GitHub's public API rate limit was reached before languages could be loaded. Add a GITHUB_TOKEN on the server for higher limits, or try again later.",
    );
  }

  let nextIndex = 0;
  let stopScheduling = false;
  let rateLimitHit = false;
  let firstError: WidgetError | null = null;
  let successes = 0;

  const worker = async (): Promise<void> => {
    while (true) {
      if (stopScheduling || firstError) return;
      const current = nextIndex;
      nextIndex += 1;
      if (current >= queue.length) return;

      const item = queue[current];
      try {
        const languageResponse = await fetchImpl(
          `${GITHUB_API}/repos/${encodeURIComponent(username)}/${encodeURIComponent(item.name)}/languages`,
          {
            headers: apiHeaders(),
            signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
          },
        );

        if (languageResponse.status === 404) continue;

        if (languageResponse.status === 403 || languageResponse.status === 429) {
          stopScheduling = true;
          rateLimitHit = true;
          continue;
        }

        if (!languageResponse.ok) {
          firstError ??= upstream(
            `GitHub returned an unexpected response (${languageResponse.status}) while reading languages.`,
          );
          continue;
        }

        const languagePayload: unknown = await languageResponse.json();
        if (!isLanguagePayload(languagePayload)) {
          firstError ??= upstream(
            'GitHub returned an unexpected response while reading languages. Please try again.',
          );
          continue;
        }

        const languages: RepoLanguageData['languages'] = [];
        for (const [name, bytes] of Object.entries(languagePayload)) {
          const numericBytes = Number(bytes);
          if (!name || !Number.isFinite(numericBytes) || numericBytes <= 0) {
            continue;
          }
          languages.push({ name, bytes: numericBytes, color: null });
        }

        entries[item.index].languages = languages;
        successes += 1;

        const afterCall = parseRemainingHeader(languageResponse);
        if (afterCall !== null && afterCall <= 0) {
          stopScheduling = true;
          rateLimitHit = true;
        }
      } catch (error) {
        if (error instanceof WidgetError) {
          firstError ??= error;
        } else {
          firstError ??= upstream(
            'Could not reach GitHub while reading languages. Please try again in a moment.',
          );
        }
      }
    }
  };

  const workerCount = Math.min(REST_CONCURRENCY, queue.length);
  await Promise.all(Array.from({ length: workerCount }, () => worker()));

  if (rateLimitHit) partial = true;
  if (firstError) {
    partial = true;
    if (successes === 0) throw firstError;
  }
  if (successes === 0 && queue.length > 0 && rateLimitHit) {
    throw rateLimited(
      "GitHub's public API rate limit was reached before languages could be loaded. Add a GITHUB_TOKEN on the server for higher limits, or try again later.",
    );
  }

  return { repos: entries, partial };
}

export interface FetchLanguagesOptions {
  token?: string | null;
  fetchImpl?: FetchLike;
}

export async function fetchLanguages(
  username: string,
  options: FetchLanguagesOptions = {},
): Promise<LanguagesFetchResult> {
  const token =
    options.token !== undefined
      ? options.token?.trim()
      : process.env.GITHUB_TOKEN?.trim();

  if (token) {
    return fetchLanguagesWithGraphQL(username, token, options.fetchImpl);
  }
  return fetchLanguagesWithRest(username, options.fetchImpl);
}
