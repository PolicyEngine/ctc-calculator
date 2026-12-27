import type { NextConfig } from 'next';

const basePath = process.env.NEXT_PUBLIC_BASE_PATH !== undefined
  ? process.env.NEXT_PUBLIC_BASE_PATH
  : '/us/child-tax-credit-calculator';

const PUBLIC_URL = 'https://www.policyengine.org/us/child-tax-credit-calculator';
const directVisit = [
  {
    type: 'header' as const,
    key: 'x-forwarded-host',
    value: 'ctc-calculator-seven\\.vercel\\.app',
  },
];

const nextConfig: NextConfig = {
  ...(basePath ? { basePath } : {}),
  env: { NEXT_PUBLIC_BASE_PATH: basePath },
  async redirects() {
    return [
      // Match the host root outside the configured base path.
      {
        source: '/',
        basePath: false,
        has: directVisit,
        destination: PUBLIC_URL,
        permanent: true,
      },
      // Send the bare base path straight to the canonical URL.
      { source: '/', has: directVisit, destination: PUBLIC_URL, permanent: true },
      {
        source: '/:path*',
        has: directVisit,
        destination: `${PUBLIC_URL}/:path*`,
        permanent: true,
      },
    ];
  },
  // Mantine ships CJS interop and relies on browser globals; transpile through
  // Next's pipeline to avoid ESM/CJS mismatch errors during build.
  transpilePackages: ['@mantine/core', '@mantine/hooks'],
  // Pin the workspace root so Turbopack does not silently pick up a stray
  // lockfile from a parent directory during local development or CI.
  turbopack: {
    root: process.cwd(),
  },
};

export default nextConfig;
