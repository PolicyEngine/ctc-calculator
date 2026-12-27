import { afterEach, expect, it, vi } from "vitest";

const publicUrl = "https://www.policyengine.org/us/child-tax-credit-calculator";
const has = [
  {
    type: "header",
    key: "x-forwarded-host",
    value: "ctc-calculator-seven\\.vercel\\.app",
  },
];

afterEach(() => {
  vi.unstubAllEnvs();
});

it.each([undefined, ""])(
  "loads the canonical redirects with NEXT_PUBLIC_BASE_PATH=%j",
  async (basePath) => {
    vi.stubEnv("NEXT_PUBLIC_BASE_PATH", basePath);
    vi.resetModules();
    const { default: config } = await import("../../next.config");

    expect(await config.redirects?.()).toEqual([
      {
        source: "/",
        basePath: false,
        has,
        destination: publicUrl,
        permanent: true,
      },
      { source: "/", has, destination: publicUrl, permanent: true },
      {
        source: "/:path*",
        has,
        destination: `${publicUrl}/:path*`,
        permanent: true,
      },
    ]);
  },
);
