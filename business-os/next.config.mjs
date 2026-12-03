/** @type {import('next').NextConfig} */
const nextConfig = {
  serverExternalPackages: ['@prisma/client', 'bcryptjs'],
  poweredByHeader: false,
  // The VPS (8 GB) also runs the bots and n8n: build with one worker and webpack's memory savers so a deploy never stalls on RAM.
  experimental: { cpus: 1, workerThreads: false, webpackMemoryOptimizations: true },
};
export default nextConfig;
