export const REPO_URL = process.env.NEXT_PUBLIC_REPO_URL ?? 'https://github.com/avishrakshe/Bheed';

/**
 * The Android app. GitHub's "latest/download" URL always serves the newest release, as long as
 * each release attaches its APK under the fixed name bheed.apk (as well as the versioned one).
 */
export const APK_URL =
  process.env.NEXT_PUBLIC_APK_URL ?? `${REPO_URL}/releases/latest/download/bheed.apk`;
