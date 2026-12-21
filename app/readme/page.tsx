import type { Metadata } from 'next';
import ReadmeGenerator from '@/components/ReadmeGenerator';
import { ArrowRightIcon, BrandMark } from '@/components/Icons';

export const metadata: Metadata = {
  title: 'README generator — StreakStack',
  description:
    'Generate a GitHub profile README in four styles with your coding streak and most used languages card already embedded.',
};

export default function ReadmePage() {
  return (
    <div className="page">
      <div className="page-grid" aria-hidden="true" />

      <header className="nav shell">
        <a className="brand" href="/" aria-label="StreakStack home">
          <BrandMark className="brand-mark" />
          <span>StreakStack</span>
        </a>
        <nav className="nav-links" aria-label="Primary">
          <a href="/#playground">Playground</a>
          <a href="/readme" aria-current="page">
            README generator
          </a>
          <a href="/#docs">Docs</a>
        </nav>
        <a className="nav-cta" href="/#playground">
          Build your card
          <ArrowRightIcon width={15} height={15} />
        </a>
      </header>

      <main>
        <section className="readme-hero shell">
          <div className="eyebrow">
            <span className="eyebrow-dot" aria-hidden="true" />
            README generator · 4 styles
          </div>
          <h1>
            Your profile README, <span className="grad">ready to paste.</span>
          </h1>
          <p className="hero-copy">
            Pick a style, add a name and tagline, and copy a complete README.md
            with your StreakStack card already embedded. Every style is plain
            Markdown — no actions, no build step.
          </p>
        </section>

        <section className="section shell readme-section" aria-label="README generator">
          <ReadmeGenerator />
        </section>
      </main>

      <footer className="footer shell">
        <div className="footer-brand">
          <BrandMark className="brand-mark" />
          <span>StreakStack</span>
        </div>
        <p>
          Public GitHub data only · README styles are plain Markdown with no
          external tooling
        </p>
        <p className="footer-meta">
          <a href="/">← Back to the widget</a>
        </p>
      </footer>
    </div>
  );
}
