'use client';

import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from 'react';
import type { CardVariant } from '@/lib/options';
import {
  generateReadme,
  README_STYLES,
  type ReadmeStyleId,
} from '@/lib/readme-templates';
import { THEME_OPTIONS, type ThemeName } from '@/lib/themes';
import { isValidUsername, normalizeUsernameInput } from '@/lib/username';
import { ArrowRightIcon, CheckIcon, CopyIcon } from './Icons';

const DEFAULT_USERNAME = 'leerob';
const DEFAULT_BIO =
  'Building useful things on the internet, one commit at a time.';
const DEFAULT_TECH = 'TypeScript, React, Node.js';
const VARIANT_CHOICES: Array<{ value: CardVariant; label: string }> = [
  { value: 'combined', label: 'Combined' },
  { value: 'streak', label: 'Streak' },
  { value: 'languages', label: 'Languages' },
];

type OutputTab = 'preview' | 'markdown';

const INLINE_PATTERN =
  /(!\[([^\]]*)\]\(([^)\s]+)\))|(\[((?:[^\[\]]|\[[^\]]*\])+)\]\(([^)\s]+)\))|(\*\*([^*]+)\*\*)|(`([^`]+)`)/;

function renderInline(text: string, keyPrefix: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  const regex = new RegExp(INLINE_PATTERN.source, 'g');
  let lastIndex = 0;
  let index = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) nodes.push(text.slice(lastIndex, match.index));
    const key = `${keyPrefix}-${index++}`;

    if (match[1]) {
      nodes.push(<img key={key} src={match[3]} alt={match[2]} loading="lazy" />);
    } else if (match[4]) {
      nodes.push(
        <a key={key} href={match[6]} target="_blank" rel="noreferrer">
          {renderInline(match[5], key)}
        </a>,
      );
    } else if (match[7]) {
      nodes.push(<strong key={key}>{renderInline(match[8], key)}</strong>);
    } else if (match[9]) {
      nodes.push(<code key={key}>{match[10]}</code>);
    }

    lastIndex = regex.lastIndex;
  }

  if (lastIndex < text.length) nodes.push(text.slice(lastIndex));
  return nodes;
}

/** A deliberately small Markdown renderer for the generated README subset. */
function renderMarkdown(markdown: string): ReactNode[] {
  const lines = markdown.replace(/\r\n/g, '\n').split('\n');
  const blocks: ReactNode[] = [];
  let index = 0;
  let key = 0;

  while (index < lines.length) {
    const line = lines[index];
    if (!line.trim()) {
      index += 1;
      continue;
    }

    if (line.startsWith('```')) {
      const code: string[] = [];
      index += 1;
      while (index < lines.length && !lines[index].startsWith('```')) {
        code.push(lines[index]);
        index += 1;
      }
      index += 1;
      blocks.push(
        <pre key={key++}>
          <code>{code.join('\n')}</code>
        </pre>,
      );
      continue;
    }

    const heading = /^(#{1,4})\s+(.*)$/.exec(line);
    if (heading) {
      const level = heading[1].length;
      const Tag = `h${level}` as 'h1' | 'h2' | 'h3' | 'h4';
      blocks.push(
        <Tag key={key++}>{renderInline(heading[2], `h${key}`)}</Tag>,
      );
      index += 1;
      continue;
    }

    if (/^---+\s*$/.test(line)) {
      blocks.push(<hr key={key++} />);
      index += 1;
      continue;
    }

    if (line.startsWith('> ')) {
      const quote: string[] = [];
      while (index < lines.length && lines[index].startsWith('> ')) {
        quote.push(lines[index].slice(2));
        index += 1;
      }
      blocks.push(
        <blockquote key={key++}>
          {renderInline(quote.join(' '), `q${key}`)}
        </blockquote>,
      );
      continue;
    }

    if (/^[-*]\s+/.test(line)) {
      const items: string[] = [];
      while (index < lines.length && /^[-*]\s+/.test(lines[index])) {
        items.push(lines[index].replace(/^[-*]\s+/, ''));
        index += 1;
      }
      blocks.push(
        <ul key={key++}>
          {items.map((item, itemIndex) => (
            <li key={itemIndex}>
              {renderInline(item, `l${key}-${itemIndex}`)}
            </li>
          ))}
        </ul>,
      );
      continue;
    }

    const paragraph: string[] = [];
    while (
      index < lines.length &&
      lines[index].trim() &&
      !lines[index].startsWith('```') &&
      !/^(#{1,4})\s+/.test(lines[index]) &&
      !/^[-*]\s+/.test(lines[index]) &&
      !lines[index].startsWith('> ') &&
      !/^---+\s*$/.test(lines[index])
    ) {
      paragraph.push(lines[index]);
      index += 1;
    }

    const imageLine =
      paragraph.length === 1
        ? /^!\[([^\]]*)\]\(([^)\s]+)\)$/.exec(paragraph[0])
        : null;

    if (imageLine) {
      blocks.push(
        <p className="md-img-block" key={key++}>
          <img src={imageLine[2]} alt={imageLine[1]} loading="lazy" />
        </p>,
      );
    } else {
      blocks.push(
        <p key={key++}>{renderInline(paragraph.join(' '), `p${key}`)}</p>,
      );
    }
  }

  return blocks;
}

export default function ReadmeGenerator() {
  const [usernameInput, setUsernameInput] = useState(DEFAULT_USERNAME);
  const [activeUsername, setActiveUsername] = useState(DEFAULT_USERNAME);
  const [displayName, setDisplayName] = useState('');
  const [title, setTitle] = useState('Open Source Developer');
  const [bio, setBio] = useState(DEFAULT_BIO);
  const [location, setLocation] = useState('');
  const [links, setLinks] = useState('');
  const [tech, setTech] = useState(DEFAULT_TECH);
  const [style, setStyle] = useState<ReadmeStyleId>('minimal');
  const [themeName, setThemeName] = useState<ThemeName>('dark');
  const [variant, setVariant] = useState<CardVariant>('combined');
  const [tab, setTab] = useState<OutputTab>('preview');
  const [copied, setCopied] = useState(false);
  const [origin, setOrigin] = useState('');
  const copyTimer = useRef<number | null>(null);

  useEffect(() => {
    setOrigin(window.location.origin);
    return () => {
      if (copyTimer.current !== null) window.clearTimeout(copyTimer.current);
    };
  }, []);

  useEffect(() => {
    const normalized = normalizeUsernameInput(usernameInput);
    if (!isValidUsername(normalized) || normalized === activeUsername) return;
    const timer = window.setTimeout(() => setActiveUsername(normalized), 450);
    return () => window.clearTimeout(timer);
  }, [usernameInput, activeUsername]);

  const normalizedInput = normalizeUsernameInput(usernameInput);
  const inputIsValid = isValidUsername(normalizedInput);
  const inputError = usernameInput.trim().length > 0 && !inputIsValid;
  const pendingUpdate = inputIsValid && normalizedInput !== activeUsername;

  const params = new URLSearchParams();
  params.set('username', activeUsername);
  params.set('theme', themeName);
  if (variant !== 'combined') params.set('variant', variant);
  const widgetPath = `/api/widget?${params.toString()}`;
  // Before hydration the origin is unknown; a relative URL keeps the preview
  // working without requesting a placeholder domain.
  const widgetUrl = `${origin}${widgetPath}`;

  const markdown = generateReadme(style, {
    username: activeUsername,
    displayName,
    title,
    bio,
    location,
    links,
    tech,
    widgetUrl,
  });

  const isLocalOrigin =
    origin.startsWith('http://localhost') ||
    origin.startsWith('http://127.0.0.1') ||
    origin.startsWith('http://[::1]');

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!inputIsValid) return;
    setActiveUsername(normalizedInput);
  }

  async function handleCopy() {
    let success = false;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(markdown);
        success = true;
      }
    } catch {
      success = false;
    }

    if (!success) {
      const textarea = document.createElement('textarea');
      textarea.value = markdown;
      textarea.setAttribute('readonly', '');
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      try {
        success = document.execCommand('copy');
      } catch {
        success = false;
      }
      document.body.removeChild(textarea);
    }

    if (!success) return;
    setCopied(true);
    if (copyTimer.current !== null) window.clearTimeout(copyTimer.current);
    copyTimer.current = window.setTimeout(() => setCopied(false), 1800);
  }

  return (
    <div className="playground readme-generator">
      <aside className="controls" aria-label="README settings">
        <form className="control-group" onSubmit={handleSubmit} noValidate>
          <label className="control-label" htmlFor="readme-username">
            GitHub username
          </label>
          <div className="username-row">
            <div className="input-wrap">
              <span className="input-prefix" aria-hidden="true">
                @
              </span>
              <input
                id="readme-username"
                name="username"
                className={`text-input${inputError ? ' has-error' : ''}`}
                value={usernameInput}
                onChange={(event) => setUsernameInput(event.target.value)}
                placeholder="octocat"
                autoComplete="off"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                maxLength={40}
                aria-invalid={inputError}
                aria-describedby="readme-username-hint"
              />
            </div>
            <button
              type="submit"
              className="update-button"
              disabled={!inputIsValid}
              aria-label="Update README"
            >
              <ArrowRightIcon width={16} height={16} />
            </button>
          </div>
          <p
            id="readme-username-hint"
            className={`field-hint${inputError ? ' is-error' : ''}`}
          >
            {inputError
              ? 'Use letters, numbers, and single hyphens (max 39 characters).'
              : pendingUpdate
                ? 'Press Enter or the arrow to update the README.'
                : 'The card and profile links use this handle.'}
          </p>
        </form>

        <div className="control-group">
          <label className="control-label" htmlFor="readme-display-name">
            Display name
          </label>
          <input
            id="readme-display-name"
            className="text-input plain"
            value={displayName}
            onChange={(event) => setDisplayName(event.target.value)}
            placeholder={activeUsername}
            maxLength={60}
            autoComplete="off"
          />
        </div>

        <div className="control-group">
          <label className="control-label" htmlFor="readme-title">
            Title
          </label>
          <input
            id="readme-title"
            className="text-input plain"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="Open Source Developer"
            maxLength={80}
            autoComplete="off"
          />
        </div>

        <div className="control-group">
          <label className="control-label" htmlFor="readme-bio">
            Bio
          </label>
          <textarea
            id="readme-bio"
            className="text-input textarea-input"
            value={bio}
            onChange={(event) => setBio(event.target.value)}
            rows={3}
            maxLength={280}
          />
        </div>

        <div className="control-group">
          <label className="control-label" htmlFor="readme-location">
            Location
          </label>
          <input
            id="readme-location"
            className="text-input plain"
            value={location}
            onChange={(event) => setLocation(event.target.value)}
            placeholder="City, Country"
            maxLength={60}
            autoComplete="off"
          />
        </div>

        <div className="control-group">
          <label className="control-label" htmlFor="readme-links">
            Links
          </label>
          <input
            id="readme-links"
            className="text-input plain"
            value={links}
            onChange={(event) => setLinks(event.target.value)}
            placeholder="linkedin.com/in/you, yoursite.dev"
            maxLength={240}
            autoComplete="off"
          />
          <p className="field-hint">
            Comma-separated. GitHub is always included.
          </p>
        </div>

        <div className="control-group">
          <label className="control-label" htmlFor="readme-tech">
            Tech stack
          </label>
          <input
            id="readme-tech"
            className="text-input plain"
            value={tech}
            onChange={(event) => setTech(event.target.value)}
            placeholder="TypeScript, React, Python"
            maxLength={200}
            autoComplete="off"
          />
          <p className="field-hint">
            Comma-separated. Known tools get their logo and color.
          </p>
        </div>

        <div className="control-group">
          <div className="control-label">README style</div>
          <div className="style-grid" role="radiogroup" aria-label="README style">
            {README_STYLES.map((option) => (
              <button
                key={option.id}
                type="button"
                role="radio"
                aria-checked={style === option.id}
                className={`style-option${style === option.id ? ' is-active' : ''}`}
                onClick={() => setStyle(option.id)}
              >
                <strong>{option.label}</strong>
                <span>{option.description}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="control-group">
          <div className="control-label" id="readme-variant-label">
            Card variant
          </div>
          <div
            className="segmented"
            role="group"
            aria-labelledby="readme-variant-label"
          >
            {VARIANT_CHOICES.map((choice) => (
              <button
                key={choice.value}
                type="button"
                className={choice.value === variant ? 'is-active' : ''}
                onClick={() => setVariant(choice.value)}
                aria-pressed={choice.value === variant}
              >
                {choice.label}
              </button>
            ))}
          </div>
        </div>

        <div className="control-group">
          <label className="control-label" htmlFor="readme-widget-theme">
            Card theme
          </label>
          <select
            id="readme-widget-theme"
            className="select-input"
            value={themeName}
            onChange={(event) => setThemeName(event.target.value as ThemeName)}
          >
            {THEME_OPTIONS.map((option) => (
              <option key={option.name} value={option.name}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
      </aside>

      <section className="stage" aria-label="Generated README">
        <div className="readme-window">
          <div className="readme-bar">
            <span className="window-dots" aria-hidden="true">
              <i />
              <i />
              <i />
            </span>
            <span className="readme-file">README.md</span>
            <div className="readme-bar-tools">
              <div className="snippet-tabs" role="group" aria-label="Output format">
                <button
                  type="button"
                  className={tab === 'preview' ? 'is-active' : ''}
                  onClick={() => setTab('preview')}
                  aria-pressed={tab === 'preview'}
                >
                  Preview
                </button>
                <button
                  type="button"
                  className={tab === 'markdown' ? 'is-active' : ''}
                  onClick={() => setTab('markdown')}
                  aria-pressed={tab === 'markdown'}
                >
                  Markdown
                </button>
              </div>
              <button
                type="button"
                className={`copy-button${copied ? ' is-copied' : ''}`}
                onClick={handleCopy}
              >
                {copied ? (
                  <CheckIcon width={14} height={14} />
                ) : (
                  <CopyIcon width={14} height={14} />
                )}
                {copied ? 'Copied' : 'Copy'}
              </button>
            </div>
          </div>
          {tab === 'preview' ? (
            <div className="readme-body readme-doc">
              {renderMarkdown(markdown)}
            </div>
          ) : (
            <pre className="snippet-code readme-md-code" tabIndex={0}>
              <code>{markdown}</code>
            </pre>
          )}
        </div>

        {origin && isLocalOrigin ? (
          <p className="local-note">
            <strong>Local preview:</strong> the generated card URL points at your
            dev server. Deploy StreakStack before pasting this README on GitHub.
          </p>
        ) : null}

        <p className="readme-hint">
          Tip: create a repository named after your username (for example{' '}
          <code>octocat/octocat</code>) and put this file at its root to show it
          on your GitHub profile.
        </p>
      </section>
    </div>
  );
}
