import { CACHE_TTLS, cached } from './cache';
import { toWidgetError, isWidgetError, type WidgetError } from './errors';
import { fetchContributions, fetchLanguages } from './github';
import { aggregateLanguages } from './languages';
import { parseWidgetOptions, type CardVariant, type WidgetOptions } from './options';
import { renderErrorCard, renderWidget } from './render';
import { computeStreakStats } from './streak';
import {
  isThemeName,
  resolveTheme,
  type ResolvedTheme,
} from './themes';
import type { ContributionDay, WidgetData } from './types';

export interface WidgetResponse {
  body: string;
  status: number;
  headers: Record<string, string>;
}

export const WIDGET_CACHE_CONTROL =
  'public, s-maxage=3600, stale-while-revalidate=86400';

const BASE_HEADERS: Record<string, string> = {
  'Content-Type': 'image/svg+xml; charset=utf-8',
  'X-Content-Type-Options': 'nosniff',
};

export async function loadWidgetData(
  username: string,
  variant: CardVariant = 'combined',
): Promise<WidgetData> {
  const key = username.toLowerCase();
  const token = process.env.GITHUB_TOKEN?.trim();
  const languageKey = `${token ? 'graphql' : 'rest'}:${key}`;
  const needsStreak = variant !== 'languages';
  const needsLanguages = variant !== 'streak';

  const [contributionsResult, languagesResult] = await Promise.allSettled([
    needsStreak
      ? cached('contributions', key, CACHE_TTLS.contributions, () =>
          fetchContributions(username),
        )
      : Promise.resolve<ContributionDay[]>([]),
    needsLanguages
      ? cached('languages', languageKey, CACHE_TTLS.languages, () =>
          fetchLanguages(username),
        )
      : Promise.resolve({ repos: [], partial: false }),
  ]);

  if (contributionsResult.status === 'rejected') {
    throw contributionsResult.reason;
  }
  if (languagesResult.status === 'rejected') {
    throw languagesResult.reason;
  }

  const days = contributionsResult.value;
  const streak = computeStreakStats(days);
  const languages = aggregateLanguages(languagesResult.value.repos, {
    partial: languagesResult.value.partial,
  });

  return {
    username,
    days,
    streak,
    languages,
  };
}

function resolveErrorTheme(params: URLSearchParams): ResolvedTheme {
  const raw = params.get('theme')?.trim().toLowerCase() ?? '';
  return resolveTheme(raw && isThemeName(raw) ? raw : 'dark');
}

function errorResponse(error: WidgetError, theme: ResolvedTheme): WidgetResponse {
  return {
    body: renderErrorCard(error, theme),
    status: 200,
    headers: {
      ...BASE_HEADERS,
      'Cache-Control': 'no-store',
      'X-Widget-Status': 'error',
      'X-Widget-Error': error.code,
    },
  };
}

export async function handleWidgetRequest(
  searchParams: URLSearchParams,
): Promise<WidgetResponse> {
  let options: WidgetOptions;

  try {
    options = parseWidgetOptions(searchParams);
  } catch (error) {
    return errorResponse(toWidgetError(error), resolveErrorTheme(searchParams));
  }

  try {
    const data = await loadWidgetData(options.username, options.variant);
    return {
      body: renderWidget(data, options),
      status: 200,
      headers: {
        ...BASE_HEADERS,
        'Cache-Control': WIDGET_CACHE_CONTROL,
        'X-Widget-Status': 'ok',
      },
    };
  } catch (error) {
    if (!isWidgetError(error) && process.env.NODE_ENV !== 'test') {
      console.error('[streakstack] widget request failed', error);
    }
    return errorResponse(toWidgetError(error), options.theme);
  }
}
