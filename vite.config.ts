import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { cpSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { componentTagger } from "lovable-tagger";

const require = createRequire(import.meta.url);

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
  server: {
    host: "::",
    port: 8080,
  },
  plugins: [
    react(),
    {
      name: "bundle-mediapipe-assets",
      apply: "build",
      writeBundle({ dir }) {
        const target = path.join(dir || "dist", "mediapipe", "holistic");
        const source = path.dirname(require.resolve("@mediapipe/holistic"));
        mkdirSync(target, { recursive: true });
        cpSync(source, target, {
          recursive: true,
          filter: (file) => file === source || path.basename(file) === "holistic.js" ||
            /\.(wasm|data|binarypb|tflite)$|_solution_.*\.js$/.test(file),
        });
      },
    },
    mode === 'development' &&
    componentTagger(),
  ].filter(Boolean),
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
}));
