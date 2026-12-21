'use client';

import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type FormEvent,
} from 'react';
import { THEME_OPTIONS, type ThemeName } from '@/lib/themes';
import type { CardVariant } from '@/lib/options';
import { isValidUsername, normalizeUsernameInput } from '@/lib/username';
import {
  ArrowRightIcon,
  ArrowUpRightIcon,
  CheckIcon,
  CodeIcon,
  CopyIcon,
} from './Icons';

const DEFAULT_USERNAME = 'leerob';
const DEFAULT_THEME: ThemeName = 'dark';
const DEFAULT_LANGS = 5;
const LANG_CHOICES = [3, 4, 5] as const;
const VARIANT_CHOICES: Array<{ value: CardVariant; label: string }> = [
  { value: 'combined', label: 'Combined' },
  { value: 'streak', label: 'Streak' },
  { value: 'languages', label: 'Languages' },
];

type EmbedTab = 'markdown' | 'html';

export default function Playground() {
  const [usernameInput, setUsernameInput] = useState(DEFAULT_USERNAME);
  const [activeUsername, setActiveUsername] = useState(DEFAULT_USERNAME);
  const [themeName, setThemeName] = useState<ThemeName>(DEFAULT_THEME);
  const [variant, setVariant] = useState<CardVariant>('combined');
  const [langsCount, setLangsCount] = useState<number>(DEFAULT_LANGS);
  const [customAccent, setCustomAccent] = useState<string | null>(null);
  const [origin, setOrigin] = useState('');
  const [tab, setTab] = useState<EmbedTab>('markdown');
  const [copiedTab, setCopiedTab] = useState<EmbedTab | null>(null);
  const [loadedUrl, setLoadedUrl] = useState<string | null>(null);
  const copyTimer = useRef<number | null>(null);
  const previewImage = useRef<HTMLImageElement | null>(null);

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

  const activeTheme =
    THEME_OPTIONS.find((option) => option.name === themeName) ?? THEME_OPTIONS[0];

  const params = new URLSearchParams();
  params.set('username', activeUsername);
  params.set('theme', themeName);
  if (variant !== 'combined') params.set('variant', variant);
  if (langsCount !== DEFAULT_LANGS) params.set('langs_count', String(langsCount));
  if (customAccent) params.set('accent', customAccent.replace('#', ''));
  const apiPath = `/api/widget?${params.toString()}`;
  const baseUrl = origin || 'https://your-domain.vercel.app';
  const embedUrl = `${baseUrl}${apiPath}`;

  const markdownSnippet = `![StreakStack widget for @${activeUsername}](${embedUrl})`;
  const htmlSnippet = `<img src="${embedUrl}" alt="StreakStack widget for @${activeUsername}" />`;
  const snippet = tab === 'markdown' ? markdownSnippet : htmlSnippet;
  const imageLoading = loadedUrl !== apiPath;

  useEffect(() => {
    // The server-rendered image can finish loading before hydration attaches
    // onLoad, so check for an already-complete image whenever the URL changes.
    const image = previewImage.current;
    if (image?.complete) setLoadedUrl(apiPath);
  }, [apiPath]);

  const isLocalOrigin =
    origin.startsWith('http://localhost') ||
    origin.startsWith('http://127.0.0.1') ||
    origin.startsWith('http://[::1]');

  const accentValue = customAccent ?? activeTheme.accent;

  const metaNote =
    variant === 'streak'
      ? 'Current, longest, and best-day stats'
      : variant === 'languages'
        ? 'Your stack, ranked by code bytes'
        : 'Streak + languages, always in sync';

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!inputIsValid) return;
    setActiveUsername(normalizedInput);
  }

  function chooseTheme(name: ThemeName) {
    setThemeName(name);
    setCustomAccent(null);
  }

  async function handleCopy() {
    let success = false;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(snippet);
        success = true;
      }
    } catch {
      success = false;
    }

    if (!success) {
      const textarea = document.createElement('textarea');
      textarea.value = snippet;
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
    setCopiedTab(tab);
    if (copyTimer.current !== null) window.clearTimeout(copyTimer.current);
    copyTimer.current = window.setTimeout(() => setCopiedTab(null), 1800);
  }

  return (
    <div className="playground">
      <aside className="controls" aria-label="Widget settings">
        <form className="control-group" onSubmit={handleSubmit} noValidate>
          <label className="control-label" htmlFor="github-username">
            GitHub username
          </label>
          <div className="username-row">
            <div className="input-wrap">
              <span className="input-prefix" aria-hidden="true">
                @
              </span>
              <input
                id="github-username"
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
                aria-describedby="username-hint"
              />
            </div>
            <button
              type="submit"
              className="update-button"
              disabled={!inputIsValid}
              aria-label="Update preview"
            >
              <ArrowRightIcon width={16} height={16} />
            </button>
          </div>
          <p
            id="username-hint"
            className={`field-hint${inputError ? ' is-error' : ''}`}
          >
            {inputError
              ? 'Use letters, numbers, and single hyphens (max 39 characters).'
              : pendingUpdate
                ? 'Press Enter or the arrow to refresh the preview.'
                : 'Try leerob, torvalds, or your own public handle.'}
          </p>
        </form>

        <div className="control-group">
          <div className="control-label" id="variant-label">
            Card variant
          </div>
          <div className="segmented" role="group" aria-labelledby="variant-label">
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
          <div className="control-label">Theme</div>
          <div className="theme-grid" role="group" aria-label="Theme">
            {THEME_OPTIONS.map((option) => {
              const active = option.name === themeName;
              const swatchStyle = {
                background: `linear-gradient(135deg, ${option.bgFrom}, ${option.bgTo})`,
                '--swatch-accent': option.accent,
                '--swatch-accent-2': option.accent2,
              } as CSSProperties;
              return (
                <button
                  key={option.name}
                  type="button"
                  className={`theme-button${active ? ' is-active' : ''}`}
                  onClick={() => chooseTheme(option.name)}
                  aria-pressed={active}
                >
                  <span className="theme-swatch" style={swatchStyle} aria-hidden="true">
                    <i />
                    <b />
                  </span>
                  <span>{option.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="control-group">
          <div className="control-label" id="langs-label">
            Languages shown
          </div>
          <div className="segmented" role="group" aria-labelledby="langs-label">
            {LANG_CHOICES.map((count) => (
              <button
                key={count}
                type="button"
                className={count === langsCount ? 'is-active' : ''}
                onClick={() => setLangsCount(count)}
                aria-pressed={count === langsCount}
              >
                Top {count}
              </button>
            ))}
          </div>
        </div>

        <div className="control-group">
          <div className="control-label">Accent color</div>
          <div className="accent-row">
            <label className="color-picker" title="Pick a custom accent color">
              <input
                type="color"
                value={accentValue}
                onChange={(event) => setCustomAccent(event.target.value)}
                aria-label="Custom accent color"
              />
              <span
                className="color-picker-preview"
                style={{ background: accentValue }}
                aria-hidden="true"
              />
            </label>
            <span className="accent-value">
              {customAccent ? customAccent.toUpperCase() : 'Theme default'}
            </span>
            {customAccent ? (
              <button
                type="button"
                className="reset-button"
                onClick={() => setCustomAccent(null)}
              >
                Reset
              </button>
            ) : (
              <span className="accent-hint">Pick to override</span>
            )}
          </div>
        </div>
      </aside>

      <section className="stage" aria-label="Live preview and embed code">
        <div className="readme-window">
          <div className="readme-bar">
            <span className="window-dots" aria-hidden="true">
              <i />
              <i />
              <i />
            </span>
            <span className="readme-file">README.md</span>
            <span className="live-pill">
              <i aria-hidden="true" />
              Live preview
            </span>
          </div>
          <div className="readme-body">
            <div className="readme-heading">
              Hi, I&apos;m <span>@{activeUsername}</span>
            </div>
            <p className="readme-copy">
              Building useful things on the internet, one commit at a time.
            </p>
            <div className={`preview-frame${imageLoading ? ' is-loading' : ''}`}>
              <img
                key={apiPath}
                ref={previewImage}
                src={apiPath}
                width={860}
                height={344}
                alt={`StreakStack widget for @${activeUsername}: coding streak and most used languages`}
                onLoad={() => setLoadedUrl(apiPath)}
                onError={() => setLoadedUrl(apiPath)}
              />
              {imageLoading ? (
                <div className="preview-skeleton" aria-hidden="true">
                  <span />
                  <span />
                  <span />
                </div>
              ) : null}
            </div>
            <div className="readme-meta">
              <span className="readme-meta-note">
                <CodeIcon width={14} height={14} />
                {metaNote}
              </span>
              <a href={apiPath} target="_blank" rel="noreferrer">
                Open SVG
                <ArrowUpRightIcon width={13} height={13} />
              </a>
            </div>
          </div>
        </div>

        <div className="snippet-card">
          <div className="snippet-head">
            <div className="snippet-tabs" role="group" aria-label="Embed format">
              <button
                type="button"
                className={tab === 'markdown' ? 'is-active' : ''}
                onClick={() => {
                  setTab('markdown');
                  setCopiedTab(null);
                }}
                aria-pressed={tab === 'markdown'}
              >
                Markdown
              </button>
              <button
                type="button"
                className={tab === 'html' ? 'is-active' : ''}
                onClick={() => {
                  setTab('html');
                  setCopiedTab(null);
                }}
                aria-pressed={tab === 'html'}
              >
                HTML
              </button>
            </div>
            <button
              type="button"
              className={`copy-button${copiedTab === tab ? ' is-copied' : ''}`}
              onClick={handleCopy}
            >
              {copiedTab === tab ? (
                <CheckIcon width={14} height={14} />
              ) : (
                <CopyIcon width={14} height={14} />
              )}
              {copiedTab === tab ? 'Copied' : 'Copy snippet'}
            </button>
          </div>
          <pre className="snippet-code" tabIndex={0}>
            <code>{snippet}</code>
          </pre>
        </div>

        {origin && isLocalOrigin ? (
          <p className="local-note">
            <strong>Local preview:</strong> this snippet points at your dev
            server. Deploy StreakStack (or use a tunnel) before pasting it into a
            real README.
          </p>
        ) : null}
      </section>
    </div>
  );
}
