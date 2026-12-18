import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./i18n.ts");

/** @type {import('next').NextConfig} */
const nextConfig = {
  // SSR mode — Amplify Hosting supports Next.js SSR natively
  output: "standalone",
  images: {
    unoptimized: true,
    remotePatterns: [
      {
        protocol: "https",
        hostname: "cdn.mira-samui.com",
        port: "",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "res.cloudinary.com",
        port: "",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "miraa.homes",
        port: "",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "winaii.com",
        port: "",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "www.winaii.com",
        port: "",
        pathname: "/**",
      },
    ],
  },
};

export default withNextIntl(nextConfig);
