// Bundles each Lambda into dist/<name>/index.mjs for the SAM template (no Docker needed).
import { build } from 'esbuild';
import { rmSync } from 'node:fs';

const entries = { api: 'src/handler.ts', refresh: 'src/refresh.ts' };

rmSync('dist', { recursive: true, force: true });
await Promise.all(
  Object.entries(entries).map(([name, entry]) =>
    build({
      entryPoints: [entry],
      outfile: `dist/${name}/index.mjs`,
      bundle: true,
      platform: 'node',
      target: 'node22',
      format: 'esm',
      minify: true,
      sourcemap: true,
      legalComments: 'none',
      // Some AWS SDK dependencies are CommonJS and call require() at runtime.
      banner: {
        js: "import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);",
      },
    }),
  ),
);
console.log(
  'Built',
  Object.keys(entries)
    .map((n) => `dist/${n}/index.mjs`)
    .join(', '),
);
