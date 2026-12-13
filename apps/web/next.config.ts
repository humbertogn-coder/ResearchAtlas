import path from 'node:path';
import dotenv from 'dotenv';
import type { NextConfig } from 'next';

// The repository keeps a single .env at its root (see .env.example).
const repoRoot = path.resolve(process.cwd(), '..', '..');
dotenv.config({ path: path.join(repoRoot, '.env'), quiet: true });

const securityHeaders = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Referrer-Policy', value: 'same-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), browsing-topics=()' },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  outputFileTracingRoot: repoRoot,
  turbopack: { root: repoRoot },
  async headers() {
    return [
      { source: '/:path*', headers: securityHeaders },
      // Authenticated API responses must never be stored by shared caches.
      { source: '/api/:path*', headers: [{ key: 'Cache-Control', value: 'no-store' }] },
    ];
  },
};

export default nextConfig;
