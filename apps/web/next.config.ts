import type { NextConfig } from 'next';

/**
 * Two builds from one app:
 *   web     (default)  Vercel: pages plus the API route handler at /api.
 *   mobile  BHEED_TARGET=mobile  static export in out/, bundled into the Android app by
 *           Capacitor; it calls the deployed API through NEXT_PUBLIC_API_URL. Built by
 *           scripts/mobile.mjs, which sets src/app/api aside for the export.
 */
const mobile = process.env.BHEED_TARGET === 'mobile';
/** BHEED_TARGET=static: the website as a static export for S3 + CloudFront (scripts/aws.mjs). */
const exported = mobile || process.env.BHEED_TARGET === 'static';

const securityHeaders = [
  { key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'geolocation=(self), camera=(), microphone=()' },
];

const config: NextConfig = {
  ...(exported ? { output: 'export' as const } : {}),
  trailingSlash: true,
  reactStrictMode: true,
  poweredByHeader: false,
  images: { unoptimized: true },
  transpilePackages: ['@bheed/core', '@bheed/data', '@bheed/api'],
  eslint: { ignoreDuringBuilds: true },
  env: { NEXT_PUBLIC_BHEED_TARGET: mobile ? 'mobile' : 'web' },
  ...(exported
    ? {}
    : {
        async headers() {
          // No Cache-Control for /_next/static: Next already marks its hashed production files
          // immutable, and forcing it here also froze the unhashed dev chunks in the browser.
          return [
            { source: '/:path*', headers: securityHeaders },
            { source: '/sw.js', headers: [{ key: 'Cache-Control', value: 'no-cache' }] },
          ];
        },
      }),
};

export default config;
