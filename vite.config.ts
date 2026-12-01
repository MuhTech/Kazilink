// @lovable.dev/vite-tanstack-config provides the TanStack Start, React,
// Tailwind, path aliases, and Nitro plugins used by this project.
import { defineConfig } from "@lovable.dev/vite-tanstack-config";

export default defineConfig({
  vite: {
    server: {
      host: "0.0.0.0",
      port: 3000,
      allowedHosts: true,
    },
  },
  nitro: {
    preset: "node-server",
  },
  tanstackStart: {
    // Keep the project's SSR error wrapper.
    server: { entry: "server" },
  },
});
