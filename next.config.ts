import type { NextConfig } from "next";
import type { Configuration as WebpackConfig } from "webpack";

const nextConfig: NextConfig = {
  webpack(config: WebpackConfig) {
    // Ensure the objects exist before mutating them
    config.module = config.module || { rules: [] };
    config.module.rules = config.module.rules || [];

    config.externals = Array.isArray(config.externals)
      ? config.externals
      : config.externals
      ? [config.externals]
      : [];

    // Ignore markdown and license files from libsql deps
    config.module.rules.push({
      test: /\.(md|MD|LICENSE|license)$/i,
      use: "null-loader",
    });

    // Avoid TS complaining by safely pushing to externals array
    (config.externals as any[]).push({
      "@libsql/client": "commonjs @libsql/client",
      "@libsql/hrana-client": "commonjs @libsql/hrana-client",
      "@libsql/isomorphic-fetch": "commonjs @libsql/isomorphic-fetch",
      "@libsql/isomorphic-ws": "commonjs @libsql/isomorphic-ws",
    });

    return config;
  },

 serverExternalPackages: [
  "@mastra/libsql",
  "@libsql/client",
  "@libsql/hrana-client",
],

};

export default nextConfig;
