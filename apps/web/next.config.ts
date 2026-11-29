import type { NextConfig } from 'next';

/** Static export: Amplify serves `out/` from its CDN, the API lives on API Gateway. */
const config: NextConfig = {
  output: 'export',
  trailingSlash: true,
  reactStrictMode: true,
  poweredByHeader: false,
  images: { unoptimized: true },
  transpilePackages: ['@bheed/core'],
  eslint: { ignoreDuringBuilds: true },
};

export default config;
