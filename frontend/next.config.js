/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // distDir is intentionally left at the Next.js default ('.next') so that
  // Vercel builds work without any path overrides.
  // For local dev on Windows/OneDrive the custom distDir is set via .env.local:
  //   NEXT_CONFIG_DIST_DIR=../../../../.applyai-deps/dist
  // (next.config.js reads it below when running locally)
  ...(process.env.NEXT_CONFIG_DIST_DIR
    ? { distDir: process.env.NEXT_CONFIG_DIST_DIR }
    : {}),
}

module.exports = nextConfig
