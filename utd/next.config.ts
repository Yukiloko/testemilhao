import type { NextConfig } from "next";

// Static export: the whole app runs in the browser (data lives in IndexedDB
// and, later, in Supabase), so it can be hosted for free on any static host.
const nextConfig: NextConfig = {
  output: "export",
  images: { unoptimized: true },
  trailingSlash: true,
};

export default nextConfig;
