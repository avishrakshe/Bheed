import { Bricolage_Grotesque, Hanken_Grotesk } from 'next/font/google';

/**
 * One type system for the website and the Android app: Bricolage Grotesque for headings and
 * Hanken Grotesk for text (both SIL OFL, downloaded at build time and served from our own origin
 * by next/font). Hindi, Marathi and Gujarati fall back to the phone's own Noto fonts.
 */
export const bricolage = Bricolage_Grotesque({
  subsets: ['latin'],
  variable: '--font-display',
  display: 'swap',
});

export const hanken = Hanken_Grotesk({
  subsets: ['latin'],
  variable: '--font-body',
  display: 'swap',
});

export const fontVariables = [bricolage, hanken].map((f) => f.variable).join(' ');
