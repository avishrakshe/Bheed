import { APK_URL, REPO_URL } from './links';

/** The newest Android release on GitHub. */
export interface Release {
  /** "1.5.1" */
  version: string;
  /** Size of the APK in bytes. */
  bytes: number;
}

/**
 * The newest release, from GitHub's releases API: the real source of the file `APK_URL` downloads.
 * Null when it cannot be reached, has no APK attached, or the APK link points somewhere else.
 */
export async function latestRelease(signal?: AbortSignal): Promise<Release | null> {
  const repo = /^https:\/\/github\.com\/([^/]+\/[^/]+?)\/?$/.exec(REPO_URL)?.[1];
  if (!repo || !APK_URL.startsWith(`https://github.com/${repo}/releases/`)) return null;
  try {
    const res = await fetch(`https://api.github.com/repos/${repo}/releases/latest`, {
      signal,
      headers: { accept: 'application/vnd.github+json' },
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      tag_name?: string;
      assets?: { name: string; size: number }[];
    };
    const apk = data.assets?.find((a) => a.name === APK_URL.split('/').pop());
    if (!data.tag_name || !apk) return null;
    return { version: data.tag_name.replace(/^v/, ''), bytes: apk.size };
  } catch {
    return null;
  }
}

/** True when version `a` ("1.10.0") comes after `b` ("1.9.2"). Anything unreadable is not newer. */
export function isNewer(a: string, b: string): boolean {
  const parse = (v: string) => (/^\d+(\.\d+)*$/.test(v) ? v.split('.').map(Number) : null);
  const [x, y] = [parse(a), parse(b)];
  if (!x || !y) return false;
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    const diff = (x[i] ?? 0) - (y[i] ?? 0);
    if (diff !== 0) return diff > 0;
  }
  return false;
}
