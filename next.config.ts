import createMDX from '@next/mdx';
import type { NextConfig } from 'next';
import { getEnv } from './src/lib/env';
import { securityHeaders } from './src/lib/security-headers';

// Fail the build early, with a clear message, when NEXT_PUBLIC_SITE_URL is missing or invalid.
getEnv();

// cacheComponents stays off: it keeps visited routes mounted but hidden, which breaks
// "exactly one <h1>" checks, axe scans and the in-browser runner (docs/04-DECISIONS.md).
const nextConfig: NextConfig = {
  // Spec Section 10, on every route. CSP keeps 'unsafe-inline' for scripts: Next streams its RSC
  // payload in inline scripts and the theme script runs inline; nonces would force every page to be
  // rendered per request instead of statically (decision C19).
  async headers() {
    return [
      {
        source: '/:path*',
        // Development only: React's dev tools need eval(); production keeps the spec policy.
        headers: Object.entries(
          securityHeaders(getEnv().NEXT_PUBLIC_SITE_URL, {
            development: process.env.NODE_ENV === 'development',
          }),
        ).map(([key, value]) => ({ key, value })),
      },
    ];
  },
  // The client case studies became one general page (C65). Their addresses were public, so they lead
  // there for good.
  async redirects() {
    return [
      'warehouse-operations-platform',
      'project-accounting-platform',
      'retail-operations-platform',
    ].map((slug) => ({ source: `/work/${slug}`, destination: '/work', permanent: true }));
  },
  turbopack: {
    rules: {
      '*.css': {
        loaders: ['@tailwindcss/turbopack'],
        as: '*.css',
      },
    },
  },
};

// Notes are MDX files loaded by import; no remark/rehype plugins (they cannot take functions under Turbopack).
export default createMDX()(nextConfig);
