import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import './globals.css';

export const metadata: Metadata = {
  title: 'StreakStack — Coding streak + top languages widget for GitHub READMEs',
  description:
    'Combine your GitHub coding streak and most used languages into one beautiful, README-ready SVG card. Pick a theme, copy the snippet, done.',
  applicationName: 'StreakStack',
  keywords: [
    'github',
    'readme',
    'widget',
    'coding streak',
    'top languages',
    'svg',
    'profile readme',
  ],
  openGraph: {
    title: 'StreakStack — Your streak and stack, in one README card',
    description:
      'A single SVG widget that combines your GitHub coding streak, contribution heatmap, and most used languages.',
    type: 'website',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#070a0f',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
