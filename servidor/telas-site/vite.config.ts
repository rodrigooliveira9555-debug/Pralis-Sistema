import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

// Telas do DP em React DENTRO do site (ilha React; README.md desta pasta). Um bundle só, em modo biblioteca, gerado em
// dist/dp/react/telas-dp.js e COMMITADO (como as cópias -regras.js): site e telas publicam juntos na Vercel.
// Gerar: npm run gerar --workspace @cicluz/telas-site (ou node servidor/scripts/gerar-telas-dp.mjs). Conferir: ... --conferir.
export const SAIDA = fileURLToPath(new URL("../../dist/dp/react/", import.meta.url));

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: [
      // As peças de tela da etapa Contrato com o desenho do site (a etapa é a mesma do /novo: telas/vite.config.ts).
      {
        find: "@cicluz/pecas-contrato",
        replacement: fileURLToPath(new URL("src/telas/contrato/pecas.tsx", import.meta.url)),
      },
      {
        find: /^@cicluz\/shared$/,
        replacement: fileURLToPath(new URL("src/telas/contrato/shared.ts", import.meta.url)),
      },
      {
        find: /^@cicluz\/shared\/(.*)$/,
        replacement: fileURLToPath(new URL("../shared/src/", import.meta.url)) + "$1",
      },
    ],
  },
  // Modo biblioteca não troca o NODE_ENV sozinho: sem isto o React iria no modo de desenvolvimento.
  define: { "process.env.NODE_ENV": JSON.stringify("production") },
  build: {
    outDir: SAIDA,
    emptyOutDir: true,
    sourcemap: false,
    target: "es2020",
    reportCompressedSize: false,
    lib: {
      entry: fileURLToPath(new URL("src/main.tsx", import.meta.url)),
      formats: ["iife"],
      name: "CicluzTelasDp",
      fileName: () => "telas-dp.js",
    },
  },
  test: { environment: "node", include: ["src/**/*.test.ts"] },
});
