import fs from "fs";
import path from "path";
import type { NextConfig } from "next";

const BACKEND_URL = process.env.BACKEND_URL || "http://127.0.0.1:8000";

// pdf.js must be loaded as a real browser module. Copy the package build into public
// so the page counter does not depend on a CDN or on Webpack's broken bundle of this file.
const pdfjsSrc = path.join(process.cwd(), "node_modules", "pdfjs-dist", "build");
const pdfjsDest = path.join(process.cwd(), "public", "pdfjs");
fs.mkdirSync(pdfjsDest, { recursive: true });
for (const fileName of ["pdf.mjs", "pdf.worker.min.mjs"]) {
  fs.copyFileSync(path.join(pdfjsSrc, fileName), path.join(pdfjsDest, fileName));
}

const nextConfig: NextConfig = {
  experimental: {
    // Work-order PDFs go through the /backend rewrite and can be up to 2GB.
    proxyClientMaxBodySize: "2048mb",
    // Default proxy timeout is 30s, which drops large PDF uploads and DFE submits.
    proxyTimeout: 30 * 60 * 1000,
  },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "dorraprint.com",
        pathname: "/**",
      },
      {
        protocol: "http",
        hostname: "127.0.0.1",
        port: "8000",
        pathname: "/**",
      },
      {
        protocol: "http",
        hostname: "localhost",
        port: "8000",
        pathname: "/**",
      },
      // LAN host serving Laravel (replace IP in env if needed; pattern covers common private nets)
      {
        protocol: "http",
        hostname: "**.local",
        port: "8000",
        pathname: "/**",
      },
      {
        protocol: "http",
        hostname: "192.168.*.*",
        port: "8000",
        pathname: "/**",
      },
      {
        protocol: "http",
        hostname: "10.*.*.*",
        port: "8000",
        pathname: "/**",
      },
    ],
  },
  async rewrites() {
    return [
      {
        source: "/backend/:path*",
        destination: `${BACKEND_URL}/:path*`,
      },
    ];
  },
};

export default nextConfig;
