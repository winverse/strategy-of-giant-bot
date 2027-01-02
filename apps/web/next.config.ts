import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactCompiler: true,
  // The image gets a server with only the packages it uses; next start cannot
  // run that one
  output: process.env.STANDALONE ? 'standalone' : undefined,
  turbopack: {
    rules: {
      '*.css': { loaders: ['@tailwindcss/turbopack'] },
    },
  },
};

export default nextConfig;
