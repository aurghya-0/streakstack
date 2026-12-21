import Playground from '@/components/Playground';
import {
  ArrowRightIcon,
  BoltIcon,
  BrandMark,
  CheckIcon,
  CodeIcon,
  FlameIcon,
  PaletteIcon,
  ShieldIcon,
} from '@/components/Icons';

const features = [
  {
    icon: FlameIcon,
    title: 'Streaks with a grace period',
    body: 'Your current streak stays alive until the end of today, the longest streak scans the full year, and a 30-week heatmap shows the rhythm behind the number.',
  },
  {
    icon: CodeIcon,
    title: 'Languages by real code bytes',
    body: "We add up GitHub's language breakdown across your public, non-fork repositories, so the chart reflects actual code instead of repository counts.",
  },
  {
    icon: PaletteIcon,
    title: 'Themes that fit your README',
    body: 'Eight hand-tuned palettes, from GitHub Dark to Tokyo Night, plus custom accent and background colors as simple URL parameters.',
  },
];

const parameters = [
  {
    name: 'username',
    defaultValue: '—',
    required: true,
    description: 'GitHub login to display. Public profiles only.',
  },
  {
    name: 'theme',
    defaultValue: 'dark',
    description:
      'dark, github, tokyonight, dracula, radical, gruvbox, nord, or light.',
  },
  {
    name: 'variant',
    defaultValue: 'combined',
    description:
      'combined for both panels, or streak / languages for a focused card with extra stats.',
  },
  {
    name: 'langs_count',
    defaultValue: '5',
    description: 'How many languages to show, from 1 to 5.',
  },
  {
    name: 'accent',
    defaultValue: 'theme',
    description: 'Custom accent color as a 3- or 6-digit hex value, e.g. fb923c.',
  },
  {
    name: 'bg',
    defaultValue: 'theme',
    description: 'Custom card background hex value. Borders and heatmap adapt.',
  },
  {
    name: 'border',
    defaultValue: 'theme',
    description: 'Custom border color for the card and dividers.',
  },
  {
    name: 'text',
    defaultValue: 'theme',
    description: 'Custom primary text color.',
  },
  {
    name: 'muted',
    defaultValue: 'theme',
    description: 'Custom secondary text color for labels and date ranges.',
  },
];

export default function HomePage() {
  return (
    <div className="page">
      <div className="page-grid" aria-hidden="true" />

      <header className="nav shell">
        <a className="brand" href="#top" aria-label="StreakStack home">
          <BrandMark className="brand-mark" />
          <span>StreakStack</span>
        </a>
        <nav className="nav-links" aria-label="Primary">
          <a href="#playground">Playground</a>
          <a href="/readme">README generator</a>
          <a href="#features">Features</a>
          <a href="#docs">Docs</a>
        </nav>
        <a className="nav-cta" href="#playground">
          Build your card
          <ArrowRightIcon width={15} height={15} />
        </a>
      </header>

      <main>
        <section className="hero shell" id="top">
          <div className="eyebrow">
            <span className="eyebrow-dot" aria-hidden="true" />
            Streak × Languages · README-ready
          </div>
          <h1>
            Your coding streak and top languages, in{' '}
            <span className="grad">one card.</span>
          </h1>
          <p className="hero-copy">
            StreakStack turns your public GitHub activity into a single SVG
            widget: current and longest streaks, a contribution heatmap, and the
            languages you actually write. No sign-up, no action, no scripts —
            just an image URL.
          </p>
          <div className="hero-actions">
            <a className="btn btn-primary" href="#playground">
              Customize your card
              <ArrowRightIcon width={17} height={17} />
            </a>
            <a className="btn btn-secondary" href="#docs">
              Read the docs
            </a>
          </div>
          <ul className="hero-points" aria-label="Highlights">
            <li>
              <CheckIcon width={15} height={15} />
              No sign-up or GitHub Action
            </li>
            <li>
              <CheckIcon width={15} height={15} />
              8 themes + custom colors
            </li>
            <li>
              <CheckIcon width={15} height={15} />
              Works in any README
            </li>
          </ul>
        </section>

        <section className="section shell" id="playground">
          <div className="section-head">
            <div>
              <div className="section-kicker">Playground</div>
              <h2 className="section-title">Make it yours.</h2>
            </div>
            <p className="section-sub">
              Type a username, pick a variant and theme, and copy the snippet.
              The preview is the real SVG endpoint — not a mockup.
            </p>
          </div>
          <Playground />
        </section>

        <aside className="readme-promo shell" aria-label="README generator">
          <div>
            <div className="section-kicker">Also included</div>
            <h2>Want the whole README?</h2>
            <p>
              Generate a complete profile README in four styles, with your
              StreakStack card already embedded.
            </p>
          </div>
          <a className="btn btn-primary" href="/readme">
            Open README generator
            <ArrowRightIcon width={17} height={17} />
          </a>
        </aside>

        <section className="section shell" id="features">
          <div className="section-head">
            <div>
              <div className="section-kicker">Why StreakStack</div>
              <h2 className="section-title">Two README classics. One clean card.</h2>
            </div>
            <p className="section-sub">
              Everything you would normally get from separate streak and
              top-languages widgets, designed to sit together.
            </p>
          </div>
          <div className="features-grid">
            {features.map((feature) => {
              const Icon = feature.icon;
              return (
                <article className="feature-card" key={feature.title}>
                  <div className="feature-icon" aria-hidden="true">
                    <Icon width={20} height={20} />
                  </div>
                  <h3>{feature.title}</h3>
                  <p>{feature.body}</p>
                </article>
              );
            })}
          </div>
        </section>

        <section className="section shell" id="docs">
          <div className="section-head">
            <div>
              <div className="section-kicker">Docs</div>
              <h2 className="section-title">From zero to README in a minute.</h2>
            </div>
            <p className="section-sub">
              One image URL. No scripts, no build step, no client-side
              JavaScript.
            </p>
          </div>

          <div className="docs-grid">
            <article className="docs-card">
              <h3>
                <span className="step-number">1</span>
                Deploy the endpoint
              </h3>
              <p>
                Push this project to GitHub and import it into Vercel, or run{' '}
                <code>npm run build &amp;&amp; npm start</code> anywhere Node 20+
                is available. No environment variables are required to get
                started.
              </p>
              <div className="code-block" tabIndex={0}>
                <code>
                  npm install
                  <br />
                  npm run dev
                  <br />
                  <span className="code-comment"># open http://localhost:3000</span>
                </code>
              </div>

              <h3 className="docs-subhead">
                <span className="step-number">2</span>
                Add a token for higher limits
              </h3>
              <p>
                Without a token, StreakStack reads your public contribution
                calendar and scans up to 40 recent repositories through GitHub&apos;s
                unauthenticated REST API. Set <code>GITHUB_TOKEN</code> to fetch
                languages through GraphQL in batches of 100 repositories instead.
              </p>
              <div className="code-block" tabIndex={0}>
                <code>
                  <span className="code-comment"># .env.local</span>
                  <br />
                  GITHUB_TOKEN=ghp_your_read_only_token
                </code>
              </div>

              <h3 className="docs-subhead">
                <span className="step-number">3</span>
                Paste the image
              </h3>
              <p>
                Copy the Markdown or HTML snippet from the playground into your
                profile README. GitHub caches remote images, so changes can take
                a little while to appear.
              </p>
              <div className="docs-callout">
                <ShieldIcon width={18} height={18} />
                <span>
                  Only public data is used. Forks and private repositories are
                  never included.
                </span>
              </div>
            </article>

            <article className="docs-card">
              <h3>Query parameters</h3>
              <p>
                Everything is configured in the URL. Unknown parameters are
                ignored, so cache-busting with a timestamp is always safe.
              </p>
              <div className="table-wrap">
                <table className="params-table">
                  <thead>
                    <tr>
                      <th>Param</th>
                      <th>Default</th>
                      <th>What it does</th>
                    </tr>
                  </thead>
                  <tbody>
                    {parameters.map((parameter) => (
                      <tr key={parameter.name}>
                        <td>
                          <code>{parameter.name}</code>
                          {parameter.required ? (
                            <span className="required-badge">required</span>
                          ) : null}
                        </td>
                        <td>{parameter.defaultValue}</td>
                        <td>{parameter.description}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="endpoint-box">
                <div className="endpoint-label">
                  <BoltIcon width={14} height={14} />
                  Endpoint
                </div>
                <code>GET /api/widget?username=leerob&amp;theme=tokyonight</code>
              </div>
              <p className="docs-footnote">
                Responses are SVG with{' '}
                <code>
                  Cache-Control: public, s-maxage=3600,
                  stale-while-revalidate=86400
                </code>
                . Errors render as a friendly SVG card with a non-caching
                header, so a broken image never shows up in your README.
              </p>
            </article>
          </div>
        </section>
      </main>

      <footer className="footer shell">
        <div className="footer-brand">
          <BrandMark className="brand-mark" />
          <span>StreakStack</span>
        </div>
        <p>
          Public GitHub data only · Streaks from GitHub&apos;s contribution
          calendar · Language colors from GitHub Linguist
        </p>
        <p className="footer-meta">
          Built for READMEs. <a href="#top">Back to top ↑</a>
        </p>
      </footer>
    </div>
  );
}
