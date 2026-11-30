import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The db package ships TypeScript source rather than a build step.
  transpilePackages: ["@krypta-barber/db"],
  serverExternalPackages: ["@prisma/client", "bcryptjs"],
};

export default nextConfig;
