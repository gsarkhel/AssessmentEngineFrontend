/** @type {import('next').NextConfig} */
const nextConfig = {
  // output: "standalone",   // optional, good for server
  basePath: "",
  assetPrefix: "",
  reactStrictMode: false,
  trailingSlash: false,
  poweredByHeader: false,
  compress: true,
  // Improve chunk loading reliability
  onDemandEntries: {
    // Period (in ms) where the server will keep pages in the buffer
    maxInactiveAge: 25 * 1000,
    // Number of pages that should be kept simultaneously without being disposed
    pagesBufferLength: 2,
  },
  webpack: (config, { isServer, dev }) => {
    // Handle regenerator runtime
    config.resolve.fallback = {
      ...config.resolve.fallback,
      regeneratorRuntime: false,
    };
    
    // Improve chunk loading in development
    if (dev && !isServer) {
      config.optimization = {
        ...config.optimization,
        splitChunks: {
          chunks: 'all',
          cacheGroups: {
            default: false,
            vendors: false,
          },
        },
      };
    }
    
    return config;
  },
};

export default nextConfig;

