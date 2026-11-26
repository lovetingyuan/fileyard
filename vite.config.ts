import { defineConfig, type Plugin } from "vite";
import react, { reactCompilerPreset } from "@vitejs/plugin-react";
import babelPlugin from "@rolldown/plugin-babel";
import tailwindcss from "@tailwindcss/vite";
import { cloudflare } from "@cloudflare/vite-plugin";
import Icons from "unplugin-icons/vite";
import { VitePWA } from "vite-plugin-pwa";
import babelPluginRelativePath from "./scripts/babel-plugin-relative-path.js";
import { resolve } from "node:path";
import { execSync } from "node:child_process";

// import { analyzer } from 'vite-bundle-analyzer'

process.env.VITE_BUILD_TIME = Date.now() + "";
// eslint-disable-next-line sonarjs/no-os-command-from-path
process.env.VITE_GIT_HASH = execSync("git rev-parse --short HEAD").toString("utf8").trim();

const viteHtmlEntryPoints = {
  main: resolve(process.cwd(), "index.html"),
  admin: resolve(process.cwd(), "admin.html"),
} as const;

function createReactAppPwaPlugins(): Plugin[] {
  return VitePWA({
    outDir: "dist/client",
    registerType: "autoUpdate",
    injectRegister: null,
    includeManifestIcons: false,
    manifest: {
      name: "Fileyard · 云端文件管理",
      short_name: "Fileyard",
      description: "Fileyard — 安全、快速的云端文件管理平台，支持上传、下载和文件夹管理。",
      lang: "zh-CN",
      start_url: "/",
      scope: "/",
      display: "standalone",
      theme_color: "#1f6b45",
      background_color: "#ffffff",
      icons: [
        {
          src: "/pwa-192x192.png",
          sizes: "192x192",
          type: "image/png",
          purpose: "any",
        },
        {
          src: "/fileyard-logo.png",
          sizes: "512x512",
          type: "image/png",
          purpose: "any",
        },
      ],
    },
    workbox: {
      cleanupOutdatedCaches: true,
      skipWaiting: true,
      clientsClaim: true,
      globPatterns: ["**/*.{js,css,html,ico,png,svg,webp,woff,woff2}"],
      globIgnores: ["admin.html", "assets/admin-*"],
      navigateFallback: "index.html",
      navigateFallbackDenylist: [
        /^\/api(?:\/|$)/,
        /^\/admin(?:\/|$)/,
        /^\/health$/,
        /^\/(?:sw\.js|robots\.txt|workbox-[^/]+\.js)$/,
      ],
      ignoreURLParametersMatching: [/^utm_/, /^fbclid$/, /^time$/, /^hash$/],
    },
  }).map((plugin) => {
    const scopedPlugin: Plugin = {
      ...plugin,
      applyToEnvironment(environment) {
        return environment.name === "client";
      },
    };

    if (
      (plugin.name === "vite-plugin-pwa:build" || plugin.name === "vite-plugin-pwa:dev-sw") &&
      plugin.transformIndexHtml &&
      typeof plugin.transformIndexHtml === "object" &&
      "handler" in plugin.transformIndexHtml
    ) {
      const originalHandler = plugin.transformIndexHtml.handler;
      scopedPlugin.transformIndexHtml = {
        ...plugin.transformIndexHtml,
        handler(html, ctx) {
          if (ctx.path === "/admin.html" || ctx.filename.endsWith("admin.html")) {
            return html;
          }
          return originalHandler.call(this, html, ctx);
        },
      };
    }

    return scopedPlugin;
  });
}

export default defineConfig(({ mode }) => ({
  css: {
    devSourcemap: false, // 明确关闭 CSS 的 sourcemap
  },
  environments: {
    client: {
      build: {
        rollupOptions: {
          input: viteHtmlEntryPoints,
        },
      },
    },
  },
  plugins: [
    react(),
    Icons({ compiler: "jsx", jsx: "react" }),
    babelPlugin({
      presets: [reactCompilerPreset()],
      plugins: mode === "development" ? [babelPluginRelativePath] : [],
    }),
    tailwindcss({}),
    cloudflare(),
    ...createReactAppPwaPlugins(),
    // analyzer(),
  ],
}));
