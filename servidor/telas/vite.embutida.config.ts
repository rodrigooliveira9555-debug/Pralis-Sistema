import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// Telas React que abrem DENTRO da moldura do S2 (Marco, 04/12/2026), no lugar da página própria em /novo/.
// Cada uma sai num arquivo de nome fixo, com o CSS dentro, em /novo/embutida/<tela>.js; o script do S2 que cria
// a tela no padrão dele importa o arquivo e chama montar(). Roda depois do build das telas (vite.config.ts), que
// limpa a pasta dist; por isso aqui não se limpa nada.
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: { "@cicluz/shared": fileURLToPath(new URL("../shared/src/index.ts", import.meta.url)) },
  },
  define: { "process.env.NODE_ENV": JSON.stringify("production") },
  build: {
    outDir: "dist/embutida",
    emptyOutDir: false,
    sourcemap: false,
    copyPublicDir: false,
    lib: {
      entry: { conplus: fileURLToPath(new URL("src/embutida/conplus.tsx", import.meta.url)) },
      formats: ["es"],
      fileName: (_formato, nome) => `${nome}.js`,
    },
  },
});
