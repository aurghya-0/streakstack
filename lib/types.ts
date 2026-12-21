export interface ContributionDay {
  /** Calendar day in YYYY-MM-DD format. */
  date: string;
  count: number;
}

export interface StreakStats {
  currentStreak: number;
  currentStart: string | null;
  currentEnd: string | null;
  longestStreak: number;
  longestStart: string | null;
  longestEnd: string | null;
  totalContributions: number;
  firstDate: string | null;
  lastDate: string | null;
  /** Days in the tracked window with at least one contribution. */
  activeDays: number;
  /** Contributions per active day. */
  averagePerDay: number;
  /** Highest single-day contribution count, if any. */
  bestDay: { date: string; count: number } | null;
  /** Number of calendar days in the tracked window. */
  trackedDays: number;
}

export interface LanguageStat {
  name: string;
  color: string | null;
  bytes: number;
  /** Share of all language bytes, from 0 to 100. */
  percent: number;
}

export interface LanguageSummary {
  languages: LanguageStat[];
  totalBytes: number;
  reposScanned: number;
  /** True when not every public repository could be included. */
  partial: boolean;
}

export interface RepoLanguageData {
  repo: string;
  languages: Array<{
    name: string;
    bytes: number;
    color?: string | null;
  }>;
}

export interface WidgetData {
  username: string;
  days: ContributionDay[];
  streak: StreakStats;
  languages: LanguageSummary;
}
