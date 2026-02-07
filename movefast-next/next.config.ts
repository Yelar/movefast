import os from "node:os";

import type { NextConfig } from "next";

function normalizeOrigin(input: string): string[] {
  const trimmed = input.trim();
  if (!trimmed) return [];
  if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
    return [trimmed];
  }
  return [`http://${trimmed}`, `https://${trimmed}`];
}

function detectLanOrigins(port: number): string[] {
  const interfaces = os.networkInterfaces();
  const origins: string[] = [];

  for (const addresses of Object.values(interfaces)) {
    for (const address of addresses ?? []) {
      if (address.family !== "IPv4" || address.internal) continue;
      origins.push(`http://${address.address}:${port}`);
      origins.push(`https://${address.address}:${port}`);
    }
  }

  return origins;
}

const envOrigins = (process.env.NEXT_ALLOWED_DEV_ORIGINS ?? "")
  .split(",")
  .flatMap((item) => normalizeOrigin(item));

const autoOrigins = [
  "http://localhost:3000",
  "https://localhost:3000",
  "http://127.0.0.1:3000",
  "https://127.0.0.1:3000",
  ...detectLanOrigins(3000),
];

const allowedDevOrigins = Array.from(new Set([...autoOrigins, ...envOrigins]));

const nextConfig: NextConfig = {
  allowedDevOrigins,
};

export default nextConfig;
