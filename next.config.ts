import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { NextConfig } from "next";

const isDevelopment = process.env.NODE_ENV === "development";

const contentSecurityPolicy = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDevelopment ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "connect-src 'self' https:",
  // Contact also opens through client-side navigation from other pages.
  "frame-src 'self' https://www.google.com/maps/embed",
  "worker-src 'self' blob:",
  "manifest-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const nextConfig: NextConfig = {
  images: { unoptimized:true },
  // The page and its metadata already share the same content read. Keep the
  // description, robots directives and canonical URL in the original <head>.
  htmlLimitedBots: /.*/,
  poweredByHeader:false,
  devIndicators:false,
  experimental:{cpus:4},
  outputFileTracingIncludes:{
    "/admin/**":["./admin/*.html","./admin/*.css","./admin/app.js","./admin/presence.js","./admin/icons.svg","./public/_redirects"]
  },
  async rewrites(){
    // These published upload IDs were verified against the full-resolution
    // originals shipped with the site. Keep the existing image URLs usable.
    const originals = {
      "emifurt-500":"b117aeb10452469107170ba8b5b1bc4d",
      "m-trox-1500-sb":"f25e440099da0c191e57e385f7612a63",
      "molly-forte-injection":"83daefced011602df700992f8d7d1e5e"
    };
    return {beforeFiles:Object.entries(originals).flatMap(([slug,id])=>[
      {source:`/media/${id}/${slug}.jpg`,destination:`/product-photos/${slug}.jpg`},
      {source:`/media/${id}/${slug}.webp`,destination:`/catalog/photos/${slug}.webp`},
    ])};
  },
  async redirects(){
    return readFileSync("public/_redirects","utf8").trim().split(/\r?\n/).filter(line=>line.startsWith("/")).map(line=>{
      const [source,destination]=line.split(/\s+/);
      return {source,destination,permanent:true};
    });
  },
  async headers() {
    return [
      { source:"/admin/:path*", headers:[
        {key:"X-Robots-Tag",value:"noindex, nofollow, noarchive, nosnippet"},
        {key:"Cache-Control",value:"private, no-store, max-age=0"},
      ]},
      {
        source: "/(.*)",
        headers: [
          { key: "Content-Security-Policy", value: contentSecurityPolicy },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          {
            key: "Permissions-Policy",
            value:
              "camera=(), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=()",
          },
        ],
      },
      {
        source: "/:folder(care|stories|catalog)/:path*",
        headers: [
          {key: "Cache-Control", value: "public, max-age=86400, must-revalidate"},
        ],
      },
      {
        source: "/visual-aids/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=31536000, immutable",
          },
        ],
      },
    ];
  },
  webpack: (config, { isServer, webpack }) => {
    // A theme transform change also affects CSS modules whose source hasn't changed.
    if (config.cache?.type === "filesystem") {
      config.cache.buildDependencies.postcss = [
        resolve("postcss.config.mjs"),
        resolve("scripts/theme-media.cjs"),
      ];
    }
    if (!isServer) {
      config.resolve = config.resolve ?? {};
      config.resolve.alias = {
        ...(config.resolve.alias ?? {}),
        "node:fs": false,
        "node:https": false,
        fs: false,
        https: false,
        "image-size": false,
      };
      config.resolve.fallback = {
        ...(config.resolve.fallback ?? {}),
        fs: false,
        https: false,
        os: false,
        path: false,
      };
      config.plugins = config.plugins ?? [];
      config.plugins.push(
        new webpack.IgnorePlugin({
          resourceRegExp: /^node:(fs|https)$/,
        }),
      );
    }

    return config;
  },
};

export default nextConfig;
