/** @type {import('next').NextConfig} */
const nextConfig = {
  transpilePackages: ["swiper"], // Ajout nécessaire pour corriger l'erreur de module Swiper
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "images.unsplash.com",
      },
    ],
  },
};

export default nextConfig;