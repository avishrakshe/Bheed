# Fonts

The website and the Android app share two families, loaded with `next/font/google` in
[`src/app/fonts.ts`](../app/fonts.ts). Next.js downloads them at build time and serves them from
our own origin, so pages make no third-party font requests.

| Role | Family | Licence |
|---|---|---|
| Headings | Bricolage Grotesque | SIL Open Font License 1.1 |
| Text and numbers | Hanken Grotesk | SIL Open Font License 1.1 |

Hindi, Marathi and Gujarati use the phone's own Noto Sans Devanagari and Noto Sans Gujarati,
which every Android phone ships.
