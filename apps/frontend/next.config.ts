import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "export",
  distDir: process.env.NEXT_DIST_DIR ?? ".next",
  agentRules: false,
  images: { unoptimized: true },
};

export default nextConfig;
