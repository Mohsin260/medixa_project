/** @type {import('next').NextConfig} */
const nextConfig = {
  // Served as the `medixa-dashboard-development` service under /studio by the
  // rewrites in the root vercel.json. Keep this prefix in sync with them.
  basePath: '/studio',
  typescript: {
    ignoreBuildErrors: true,
  },
  images: {
    unoptimized: true,
  },
}

export default nextConfig
