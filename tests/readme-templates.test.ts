import { describe, expect, it } from 'vitest';
import {
  generateReadme,
  README_STYLES,
  type ReadmeTemplateOptions,
} from '../lib/readme-templates';

const base: ReadmeTemplateOptions = {
  username: 'octocat',
  displayName: 'The Octocat',
  title: 'Open Source Developer',
  bio: 'Building useful things on the internet.',
  location: 'San Francisco, CA',
  links: 'linkedin.com/in/octocat, octocat.dev',
  tech: 'TypeScript, React, Node.js',
  widgetUrl: 'https://example.com/api/widget?username=octocat&theme=dark',
};

describe('generateReadme', () => {
  it('exposes four distinct styles with labels and descriptions', () => {
    expect(README_STYLES).toHaveLength(4);
    expect(new Set(README_STYLES.map((style) => style.id)).size).toBe(4);
    for (const style of README_STYLES) {
      expect(style.label.length).toBeGreaterThan(0);
      expect(style.description.length).toBeGreaterThan(0);
    }
  });

  it.each(README_STYLES.map((style) => style.id))(
    'includes the widget and profile link in the %s style',
    (style) => {
      const markdown = generateReadme(style, base);
      expect(markdown).toContain(base.widgetUrl);
      expect(markdown).toContain('https://github.com/octocat');
      expect(markdown.length).toBeGreaterThan(80);
    },
  );

  it('renders curated tech badges with consistent shields styling', () => {
    const markdown = generateReadme('developer', base);
    expect(markdown).toContain('img.shields.io/badge/-TypeScript-3178C6');
    expect(markdown).toContain('logo=typescript');
    expect(markdown).toContain('style=flat-square');
    expect(markdown).toContain('-React-20232A');
    expect(markdown).toContain('-Node.js-339933');
  });

  it('normalizes tech aliases and falls back for unknown names', () => {
    const markdown = generateReadme('showcase', {
      ...base,
      tech: 'next.js, made-up-lang',
    });
    expect(markdown).toContain('-Next.js-000000');
    expect(markdown).toContain('logo=nextdotjs');
    expect(markdown).toContain('-made--up--lang-');
  });

  it('puts GitHub first and dedupes repeated hosts', () => {
    const markdown = generateReadme('minimal', {
      ...base,
      links: 'github.com/octocat, linkedin.com/in/octocat, linkedin.com/in/other',
    });
    expect(markdown.match(/github\.com\/octocat/g)?.length).toBe(1);
    expect(markdown.match(/linkedin\.com\/in\/octocat/g)?.length).toBe(1);
    expect(markdown).not.toContain('linkedin.com/in/other');
    expect(markdown.indexOf('GitHub')).toBeLessThan(
      markdown.indexOf('LinkedIn'),
    );
  });

  it('falls back to the username when the display name is blank', () => {
    const markdown = generateReadme('minimal', {
      ...base,
      displayName: '   ',
    });
    expect(markdown).toContain('# octocat');
  });

  it('escapes markdown-sensitive characters in user text', () => {
    const markdown = generateReadme('minimal', {
      ...base,
      displayName: 'A [test] <name>',
      bio: '*not italic* `code`',
    });

    expect(markdown).toContain('A \\[test\\] \\<name\\>');
    expect(markdown).toContain('\\*not italic\\* \\`code\\`');
  });

  it('strips backticks and newlines from terminal code blocks', () => {
    const markdown = generateReadme('terminal', {
      ...base,
      displayName: 'Line one\nLine two',
      bio: 'tag `with` ticks',
    });

    expect(markdown).toContain('Line one Line two');
    expect(markdown).toContain("tag 'with' ticks");
    const fences = markdown.match(/```/g) ?? [];
    expect(fences).toHaveLength(4);
  });

  it('omits optional sections when the fields are empty', () => {
    const markdown = generateReadme('developer', {
      ...base,
      title: '',
      bio: '',
      location: '',
      tech: '',
      links: '',
    });

    expect(markdown).not.toContain('Tech stack');
    expect(markdown).not.toContain('📍');
    expect(markdown).toContain('Find me');
    expect(markdown).toContain('GitHub');
  });
});
