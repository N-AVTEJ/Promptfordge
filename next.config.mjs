/** @type {import('next').NextConfig} */
const nextConfig = {
  transpilePackages: ["framer-motion"],
  async redirects() {
    return [
      { source: "/library", destination: "/my-prompts", permanent: false },
      { source: "/evaluate", destination: "/labs/compare", permanent: false },
      { source: "/challenges", destination: "/dashboard#badges", permanent: false },
      { source: "/labs/security", destination: "/arena", permanent: false },
      { source: "/labs/workflow", destination: "/workflow", permanent: false },
    ];
  },
};

export default nextConfig;
