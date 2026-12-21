export const README_STYLES = [
  {
    id: 'minimal',
    label: 'Minimal',
    description: 'Intro, card, and links. No noise.',
  },
  {
    id: 'developer',
    label: 'Developer',
    description: 'Role, bio, tech badges, and the card.',
  },
  {
    id: 'terminal',
    label: 'Terminal',
    description: 'A console-style profile with your stack.',
  },
  {
    id: 'showcase',
    label: 'Showcase',
    description: 'Avatar header, quote, badges, and links.',
  },
] as const;

export type ReadmeStyleId = (typeof README_STYLES)[number]['id'];

export interface ReadmeTemplateOptions {
  username: string;
  displayName: string;
  title: string;
  bio: string;
  location: string;
  /** Comma-separated URLs, for example "linkedin.com/in/me, mysite.dev". */
  links: string;
  /** Comma-separated technology names. */
  tech: string;
  widgetUrl: string;
}

interface BadgeStyle {
  label: string;
  /** Six-digit hex without the leading #. */
  color: string;
  logo?: string;
  logoColor?: string;
}

const FALLBACK_BADGE_COLORS = [
  '6366f1',
  '0ea5e9',
  '14b8a6',
  'f97316',
  'ec4899',
  '8b5cf6',
  '22c55e',
  'eab308',
];

const TECH_BADGES: Record<string, BadgeStyle> = {
  typescript: { label: 'TypeScript', color: '3178C6', logo: 'typescript' },
  javascript: { label: 'JavaScript', color: 'F7DF1E', logo: 'javascript', logoColor: '000000' },
  react: { label: 'React', color: '20232A', logo: 'react' },
  nextjs: { label: 'Next.js', color: '000000', logo: 'nextdotjs' },
  nodejs: { label: 'Node.js', color: '339933', logo: 'nodedotjs' },
  python: { label: 'Python', color: '3776AB', logo: 'python' },
  rust: { label: 'Rust', color: '000000', logo: 'rust' },
  go: { label: 'Go', color: '00ADD8', logo: 'go' },
  c: { label: 'C', color: '00599C', logo: 'c' },
  'c++': { label: 'C++', color: '00599C', logo: 'cplusplus' },
  'c#': { label: 'C#', color: '512BD4', logo: 'csharp' },
  java: { label: 'Java', color: 'ED8B00' },
  html: { label: 'HTML', color: 'E34F26', logo: 'html5' },
  css: { label: 'CSS', color: '1572B6', logo: 'css3' },
  tailwindcss: { label: 'Tailwind CSS', color: '06B6D4', logo: 'tailwindcss' },
  svelte: { label: 'Svelte', color: 'FF3E00', logo: 'svelte' },
  vue: { label: 'Vue', color: '4FC08D', logo: 'vuedotjs' },
  angular: { label: 'Angular', color: 'DD0031', logo: 'angular' },
  django: { label: 'Django', color: '092E20', logo: 'django' },
  flask: { label: 'Flask', color: '000000', logo: 'flask' },
  spring: { label: 'Spring', color: '6DB33F', logo: 'spring' },
  postgresql: { label: 'PostgreSQL', color: '4169E1', logo: 'postgresql' },
  mysql: { label: 'MySQL', color: '4479A1', logo: 'mysql' },
  mongodb: { label: 'MongoDB', color: '47A248', logo: 'mongodb' },
  redis: { label: 'Redis', color: 'DC382D', logo: 'redis' },
  docker: { label: 'Docker', color: '2496ED', logo: 'docker' },
  kubernetes: { label: 'Kubernetes', color: '326CE5', logo: 'kubernetes' },
  git: { label: 'Git', color: 'F05032', logo: 'git' },
  github: { label: 'GitHub', color: '181717', logo: 'github' },
  linux: { label: 'Linux', color: 'FCC624', logo: 'linux', logoColor: '000000' },
  tensorflow: { label: 'TensorFlow', color: 'FF6F00', logo: 'tensorflow' },
  pytorch: { label: 'PyTorch', color: 'EE4C2C', logo: 'pytorch' },
  numpy: { label: 'NumPy', color: '013243', logo: 'numpy' },
  pandas: { label: 'pandas', color: '150458', logo: 'pandas' },
  figma: { label: 'Figma', color: 'F24E1E', logo: 'figma' },
  vercel: { label: 'Vercel', color: '000000', logo: 'vercel' },
};

const LINK_BADGES: Record<string, BadgeStyle> = {
  'github.com': { label: 'GitHub', color: '181717', logo: 'github' },
  'linkedin.com': { label: 'LinkedIn', color: '0A66C2', logo: 'linkedin' },
  'x.com': { label: 'X', color: '000000' },
  'twitter.com': { label: 'X', color: '000000' },
  'instagram.com': { label: 'Instagram', color: 'E4405F', logo: 'instagram' },
  'youtube.com': { label: 'YouTube', color: 'FF0000', logo: 'youtube' },
  'dev.to': { label: 'DEV', color: '0A0A0A', logo: 'devdotto' },
  'medium.com': { label: 'Medium', color: '000000', logo: 'medium' },
  'stackoverflow.com': { label: 'Stack Overflow', color: 'F58025', logo: 'stackoverflow' },
  'npmjs.com': { label: 'npm', color: 'CB3837', logo: 'npm' },
  'bsky.app': { label: 'Bluesky', color: '0285FF', logo: 'bluesky' },
  'mastodon.social': { label: 'Mastodon', color: '6364FF', logo: 'mastodon' },
};

function hashString(value: string): number {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index++) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function fallbackColor(value: string): string {
  return FALLBACK_BADGE_COLORS[
    hashString(value.trim().toLowerCase()) % FALLBACK_BADGE_COLORS.length
  ];
}

function cleanLine(value: string): string {
  return value.replace(/[\r\n]+/g, ' ').trim();
}

function escapeMarkdown(value: string): string {
  return cleanLine(value).replace(/([\\`*_[\]<>#])/g, '\\$1');
}

function codeText(value: string): string {
  return cleanLine(value).replace(/`/g, "'");
}

function splitList(value: string): string[] {
  return value
    .split(/[,\n]/)
    .map((item) => item.trim())
    .filter(Boolean);
}

function joinBlocks(blocks: Array<string | false | null | undefined>): string {
  return blocks.filter((block): block is string => Boolean(block)).join('\n\n');
}

function techBadge(name: string): BadgeStyle {
  const key = name.toLowerCase().replace(/[\s._-]+/g, '');
  return TECH_BADGES[key] ?? { label: name, color: fallbackColor(name) };
}

function encodeBadgeLabel(value: string): string {
  return encodeURIComponent(value)
    .replace(/_/g, '__')
    .replace(/-/g, '--')
    .replace(/%20/g, '_');
}

function badgeUrl(badge: BadgeStyle): string {
  const logo = badge.logo
    ? `&logo=${badge.logo}&logoColor=${badge.logoColor ?? 'white'}`
    : '';
  return `https://img.shields.io/badge/-${encodeBadgeLabel(badge.label)}-${badge.color}?style=flat-square${logo}`;
}

interface ParsedLink {
  label: string;
  url: string;
  badge: BadgeStyle;
}

function normalizeUrl(value: string): string | null {
  const candidate = /^https?:\/\//i.test(value) ? value : `https://${value}`;
  try {
    const url = new URL(candidate);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
    return url.toString().replace(/\(/g, '%28').replace(/\)/g, '%29');
  } catch {
    return null;
  }
}

function parseLinks(raw: string, username: string): ParsedLink[] {
  const links: ParsedLink[] = [
    {
      label: 'GitHub',
      url: `https://github.com/${username}`,
      badge: LINK_BADGES['github.com'],
    },
  ];
  const seenHosts = new Set(['github.com']);

  for (const item of splitList(raw).slice(0, 5)) {
    const url = normalizeUrl(item);
    if (!url) continue;
    const host = new URL(url).hostname.replace(/^www\./, '').toLowerCase();
    if (seenHosts.has(host)) continue;
    seenHosts.add(host);
    const badge = LINK_BADGES[host] ?? {
      label: host,
      color: fallbackColor(host),
    };
    links.push({ label: badge.label, url, badge });
  }

  return links;
}

function metaMarkdown(title: string, location: string): string {
  return [
    title.trim() && `**${escapeMarkdown(title)}**`,
    location.trim() && `📍 ${escapeMarkdown(location)}`,
  ]
    .filter(Boolean)
    .join(' · ');
}

function metaPlain(title: string, location: string): string {
  return [cleanLine(title), cleanLine(location)].filter(Boolean).join(' · ');
}

function textLinks(links: ParsedLink[]): string {
  return links
    .map((link) => `[${escapeMarkdown(link.label)}](${link.url})`)
    .join(' · ');
}

function badgeLinks(links: ParsedLink[]): string {
  return links
    .map(
      (link) =>
        `[![${escapeMarkdown(link.badge.label)}](${badgeUrl(link.badge)})](${link.url})`,
    )
    .join(' ');
}

function techBadges(tech: string[]): string {
  return tech
    .map((name) => {
      const badge = techBadge(name);
      return `![${escapeMarkdown(badge.label)}](${badgeUrl(badge)})`;
    })
    .join(' ');
}

function templateParts(options: ReadmeTemplateOptions) {
  const username = cleanLine(options.username);
  return {
    username,
    name: options.displayName.trim() || username,
    title: options.title,
    bio: options.bio,
    location: options.location,
    tech: splitList(options.tech),
    links: parseLinks(options.links, username),
    widgetUrl: options.widgetUrl,
    widgetAlt: `StreakStack card for @${username}`,
  };
}

function minimal(options: ReadmeTemplateOptions): string {
  const parts = templateParts(options);

  return joinBlocks([
    `# ${escapeMarkdown(parts.name)}`,
    metaMarkdown(parts.title, parts.location),
    parts.bio.trim() && escapeMarkdown(parts.bio),
    `![${parts.widgetAlt}](${parts.widgetUrl})`,
    textLinks(parts.links),
  ]);
}

function developer(options: ReadmeTemplateOptions): string {
  const parts = templateParts(options);

  return joinBlocks([
    `### Hi there 👋 I'm ${escapeMarkdown(parts.name)}`,
    metaMarkdown(parts.title, parts.location),
    parts.bio.trim() && escapeMarkdown(parts.bio),
    parts.tech.length > 0 &&
      `#### 🛠 Tech stack\n\n${techBadges(parts.tech)}`,
    `![${parts.widgetAlt}](${parts.widgetUrl})`,
    `#### 🔗 Find me\n\n${badgeLinks(parts.links)}`,
  ]);
}

function terminal(options: ReadmeTemplateOptions): string {
  const parts = templateParts(options);
  const stack = parts.tech.map((name) => techBadge(name).label);
  const consoleLines = ['$ whoami', codeText(parts.name)];

  const role = metaPlain(parts.title, parts.location);
  if (role) consoleLines.push('', '$ cat role.txt', codeText(role));
  if (parts.bio.trim()) {
    consoleLines.push('', '$ cat about.txt', codeText(parts.bio));
  }
  if (stack.length > 0) {
    consoleLines.push('', '$ stack --list', codeText(stack.join(' · ')));
  }
  consoleLines.push('', '$ streak --show');

  const linkLines = parts.links
    .map((link) => `${link.label} → ${link.url}`)
    .join('\n');

  return joinBlocks([
    ['```console', ...consoleLines, '```'].join('\n'),
    `![${parts.widgetAlt}](${parts.widgetUrl})`,
    ['```console', '$ links --open', linkLines, '```'].join('\n'),
  ]);
}

function showcase(options: ReadmeTemplateOptions): string {
  const parts = templateParts(options);

  return joinBlocks([
    `![@${parts.username}](https://github.com/${parts.username}.png?size=180)`,
    `# ${escapeMarkdown(parts.name)}`,
    metaMarkdown(parts.title, parts.location),
    parts.bio.trim() && `> ${escapeMarkdown(parts.bio)}`,
    parts.tech.length > 0 && techBadges(parts.tech),
    `![${parts.widgetAlt}](${parts.widgetUrl})`,
    `## Find me\n\n${badgeLinks(parts.links)}`,
  ]);
}

/** Builds a complete profile README in the requested style. */
export function generateReadme(
  style: ReadmeStyleId,
  options: ReadmeTemplateOptions,
): string {
  switch (style) {
    case 'developer':
      return developer(options);
    case 'terminal':
      return terminal(options);
    case 'showcase':
      return showcase(options);
    case 'minimal':
    default:
      return minimal(options);
  }
}
