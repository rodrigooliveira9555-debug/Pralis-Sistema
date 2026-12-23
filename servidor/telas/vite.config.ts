import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

// Telas novas do CICLUZ (React + TypeScript, CLAUDE.md seção 7). Moram em /novo/ no MESMO domínio do
// site: mesmo cookie de sessão e mesma tela de entrada (entrar.html). Em produção são geradas aqui e
// servidas pela API, como o app Nuxt em /app/ (ver README.md).
const arquivosDoSite = [
  "entrar.html",
  "entrar.css",
  "react/base-entrada.js",
  "react/base-entrada-tema.js",
  "cicluz-gestao-padaria-logo.png",
  "cicluz-simbolo.png",
];

export default defineConfig({
  base: "/novo/",
  plugins: [react()],
  resolve: {
    alias: {
      "@cicluz/shared": fileURLToPath(new URL("../shared/src/index.ts", import.meta.url)),
      // As peças de tela da etapa Contrato, que também aparece no site antigo com outro desenho (telas-site/vite.config.ts).
      "@cicluz/pecas-contrato": fileURLToPath(
        new URL("src/paginas/compras-empresa/fornecedor/pecas.tsx", import.meta.url),
      ),
    },
  },
  build: { outDir: "dist", emptyOutDir: true, sourcemap: false },
  // Desenvolvimento: as telas rodam em :3200 e falam com a API local em :4200 pelo mesmo caminho /api.
  // A tela de entrada também vem da :4200. A origem vai como :4200, a única que a API local aceita.
  server: {
    proxy: {
      "/api": { target: "http://localhost:4200", changeOrigin: false, headers: { origin: "http://localhost:4200" } },
      ...Object.fromEntries(arquivosDoSite.map((arquivo) => [`/${arquivo}`, { target: "http://localhost:4200" }])),
    },
  },
  test: { environment: "node", include: ["src/**/*.test.ts"] },
});
