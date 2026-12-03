import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Keep the development indicator clear of the phone navigation.
  devIndicators: false,
  async headers() {
    return [{ source: "/share/:path*", headers: [
      { key: "Cache-Control", value: "private, no-store, max-age=0" },
      { key: "Referrer-Policy", value: "no-referrer" },
      { key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" },
    ] }];
  },
  cacheComponents: true,
  partialPrefetching: true,
};

export default nextConfig;
