import { Bricolage_Grotesque, Hanken_Grotesk } from 'next/font/google';
import localFont from 'next/font/local';

/** Site and app type: Bricolage Grotesque for headings, Hanken Grotesk for text (both SIL OFL,
 *  downloaded at build time and served from our own origin by next/font). */
export const bricolage = Bricolage_Grotesque({
  subsets: ['latin'],
  variable: '--font-bricolage',
  display: 'swap',
});

export const hanken = Hanken_Grotesk({
  subsets: ['latin'],
  variable: '--font-hanken',
  display: 'swap',
});

/** All fonts are self-hosted (Fontshare ITF FFL and SIL OFL). See src/fonts/README.md. */

export const clash = localFont({
  src: [
    { path: '../fonts/clash-display-latin-500.woff2', weight: '500' },
    { path: '../fonts/clash-display-latin-600.woff2', weight: '600' },
    { path: '../fonts/clash-display-latin-700.woff2', weight: '700' },
  ],
  variable: '--font-display',
  display: 'swap',
});

export const generalSans = localFont({
  src: [
    { path: '../fonts/general-sans-latin-400.woff2', weight: '400' },
    { path: '../fonts/general-sans-latin-500.woff2', weight: '500' },
    { path: '../fonts/general-sans-latin-600.woff2', weight: '600' },
  ],
  variable: '--font-body',
  display: 'swap',
});

export const instrumentSerif = localFont({
  src: [
    { path: '../fonts/instrument-serif-latin-400.woff2', weight: '400', style: 'normal' },
    { path: '../fonts/instrument-serif-latin-400-italic.woff2', weight: '400', style: 'italic' },
  ],
  variable: '--font-serif',
  display: 'swap',
});

export const jetbrainsMono = localFont({
  src: [{ path: '../fonts/jetbrains-mono-latin-variable.woff2', weight: '100 800' }],
  variable: '--font-mono',
  display: 'swap',
});

export const tiroDevanagari = localFont({
  src: [{ path: '../fonts/tiro-devanagari-hindi-devanagari-400.woff2', weight: '400' }],
  variable: '--font-deva',
  display: 'swap',
  preload: false,
});

export const fontVariables = [
  bricolage,
  hanken,
  clash,
  generalSans,
  instrumentSerif,
  jetbrainsMono,
  tiroDevanagari,
]
  .map((f) => f.variable)
  .join(' ');
