import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The db package ships TypeScript source rather than a build step.
  transpilePackages: ["@krypta-barber/db"],
  serverExternalPackages: ["@prisma/client", "bcryptjs"],
  async headers() {
    const base = [
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    ];
    const semMoldura = [{ key: "X-Frame-Options", value: "DENY" }];
    return [
      { source: "/:path*", headers: base },
      // A página pública /b/ fica de fora: a barbearia pode embuti-la no próprio site.
      { source: "/painel/:path*", headers: semMoldura },
      { source: "/krypta-admin/:path*", headers: semMoldura },
      { source: "/entrar", headers: semMoldura },
      { source: "/criar-conta", headers: semMoldura },
    ];
  },
};

export default nextConfig;
