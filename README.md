# StreakStack

**Your coding streak and most used languages, in one README-ready card.**

StreakStack renders a single SVG widget that combines two GitHub profile classics:

- **Coding streak** — current streak (with a grace period until the end of today), longest streak, total contributions, and a 30-week contribution heatmap.
- **Most used languages** — aggregated from the actual language bytes GitHub reports for your public repositories, with Linguist colors and percentage bars.

No sign-up, no GitHub Action, no scheduled workflow. Just an image URL.

![StreakStack preview](docs/preview.png)

---

## Features

- **Three card variants** — `combined` for both panels, `streak` for a full-width streak dashboard with active days, average output, best day, and a 52-week heatmap, `languages` for a donut chart and ranked language breakdown.
- **One card instead of two** — streak stats and top languages side by side, sized `860×344`.
- **README generator** at `/readme` — build a complete profile README in four styles (Minimal, Developer, Terminal, Showcase), each with the widget already embedded.
- **8 themes** — `dark`, `github`, `tokyonight`, `dracula`, `radical`, `gruvbox`, `nord`, `light`, plus custom color overrides.
- **Live playground** — the landing page previews the real endpoint, not a mockup, and generates the Markdown/HTML snippet for you.
- **Friendly errors** — invalid input or missing users render as a readable SVG card (HTTP 200) so your README never shows a broken image.
- **Server-side only** — no client JavaScript is involved in the widget itself; GitHub just fetches an image.
- **Public data only** — forks and private repositories are never included.

## Quick start

Requires Node.js 20+.

```bash
npm install
npm run dev
# open http://localhost:3000
```

Open the playground, type a username, pick a theme, and copy the snippet. The widget endpoint is:

```text
GET /api/widget?username=leerob&theme=dark
```

Want the whole profile README instead of just the card? Open
[http://localhost:3000/readme](http://localhost:3000/readme) and pick one of the
four styles.

Production:

```bash
npm run build
npm start
```

## Embedding

Markdown:

```md
![StreakStack widget for @leerob](https://your-domain.vercel.app/api/widget?username=leerob&theme=tokyonight)
```

HTML:

```html
<img
  src="https://your-domain.vercel.app/api/widget?username=leerob&theme=tokyonight"
  alt="StreakStack widget for @leerob"
/>
```

> GitHub caches remote images. If you change parameters, the old image can stick around for a while. Appending `&v=2` (or any ignored parameter) busts the cache.

## Card variants

Use `variant=` to pick a layout. The default `combined` card shows both panels; the focused variants trade one panel for more detail.

**`variant=streak`** — active days, average per active day, best day, and a 52-week heatmap:

![Streak variant](docs/preview-streak.png)

**`variant=languages`** — a donut chart, ranked bars, language count, and tracked bytes:

![Languages variant](docs/preview-languages.png)

## Query parameters

| Parameter     | Default | Description |
| ------------- | ------- | ----------- |
| `username`    | —       | **Required.** GitHub login to display (public profiles only). |
| `theme`       | `dark`  | `dark`, `github`, `tokyonight`, `dracula`, `radical`, `gruvbox`, `nord`, or `light`. |
| `langs_count` | `5`     | Number of languages to show, 1–5. |
| `variant`     | `combined` | `combined`, `streak`, or `languages`. Focused variants render a full-width card with extra stats. |
| `accent`      | theme   | Accent color as a 3- or 6-digit hex value, with or without `#` (`fb923c`). |
| `bg`          | theme   | Card background color. Borders, heatmap and text adapt for contrast. |
| `border`      | theme   | Card border and divider color. |
| `text`        | theme   | Primary text color. |
| `muted`       | theme   | Secondary text color for labels and date ranges. |

Unknown parameters are ignored, so cache-busting values are always safe.

## Deploying

### Vercel

1. Push the repository to GitHub.
2. Import it at [vercel.com/new](https://vercel.com/new) and deploy. No environment variables are required.
3. Use your deployment URL in the snippet from the playground.

Any Node 20+ host works too (`npm run build && npm start`).

### Optional: `GITHUB_TOKEN`

Without a token, StreakStack reads the public contribution calendar and scans up to 40 recent repositories through GitHub's unauthenticated REST API, then requests language bytes per repository.

With a token, languages come from the GraphQL API in batches of 100 repositories with much higher rate limits:

```bash
# .env.local
GITHUB_TOKEN=ghp_your_read_only_token
```

A classic token with no scopes (or a fine-grained token with read-only public repository access) is enough.

## How it works

- **Contributions** are parsed from `https://github.com/users/{username}/contributions`, then turned into current/longest streak and heatmap levels. A streak is only considered broken if a full day passed without a contribution, so a busy yesterday keeps today's streak alive until the day ends.
- **Languages** are summed per language across public, non-fork repositories owned by the user, then ranked by bytes. Repositories with no detected language are skipped; when scanning is capped, the footer notes that the result is sampled.
- **Caching** happens in memory per server instance (`contributions` 1 hour, `languages` 6 hours) plus HTTP caching: `Cache-Control: public, s-maxage=3600, stale-while-revalidate=86400`.
- **Variants only fetch what they show** — a `streak` card skips the language API entirely, and a `languages` card skips the contribution calendar, so one rate-limited source never breaks the other card.
- **Errors** return HTTP 200 with an SVG error card and `Cache-Control: no-store`, plus `X-Widget-Status: error` and `X-Widget-Error: <code>` headers for debugging.

Language colors are generated from [GitHub Linguist](https://github.com/github-linguist/linguist)'s `languages.yml`; low-contrast colors are lightened against the card background.

## Development

```bash
npm run typecheck   # TypeScript
npm test            # Vitest (70 tests)
npm run build       # production build
```

Project layout:

```text
app/                 Next.js App Router page, API route, styles
components/          Playground configurator and icons
lib/                 GitHub fetching, parsing, streaks, languages, themes, SVG rendering
tests/               Vitest suites
docs/                Preview artifacts
```

## License

MIT
