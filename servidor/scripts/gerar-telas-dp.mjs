// Gera o bundle das telas do DP em React (servidor/telas-site → dist/dp/react/telas-dp.js), que vai COMMITADO junto do site.
//   node servidor/scripts/gerar-telas-dp.mjs            → gera o arquivo
//   node servidor/scripts/gerar-telas-dp.mjs --conferir → gera numa pasta temporária e sai com erro se o commitado estiver diferente
// O teste "bundle das telas do DP igual à fonte" (servidor/tests/unidade/dp-telas-site.test.ts) roda o --conferir.
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "vite";

const pasta = fileURLToPath(new URL("../telas-site/", import.meta.url));
const nosite = (arquivo) => fileURLToPath(new URL("../../dist/" + arquivo, import.meta.url));
// Um arquivo por área: telas-dp.js (todas as telas) e a base do site (src/base/<área>.ts), que publica em window os mesmos nomes que os
// arquivos em JavaScript puro publicavam. Área nova da base: uma linha aqui e o <script> em dist/index.html no lugar dos antigos.
const ARQUIVOS = [
  { entrada: "src/main.tsx", nome: "CicluzTelasDp", destino: "dp/react/telas-dp.js" },
  { entrada: "src/base/acessos.ts", nome: "CicluzBaseAcessos", destino: "react/base-acessos.js" },
  { entrada: "src/base/design-system.ts", nome: "CicluzBaseDesignSystem", destino: "react/base-design-system.js" },
  // Base do site (23/12/2026): um pacote por trecho seguido da ordem dos <script> do dist/index.html.
  { entrada: "src/base/pecas-inicio.ts", nome: "CicluzBasePecasInicio", destino: "react/base-pecas-inicio.js" },
  { entrada: "src/base/pecas-historico.ts", nome: "CicluzBasePecasHistorico", destino: "react/base-pecas-historico.js" },
  { entrada: "src/base/pecas-menu.ts", nome: "CicluzBasePecasMenu", destino: "react/base-pecas-menu.js" },
  { entrada: "src/base/pecas-cabecalho.ts", nome: "CicluzBasePecasCabecalho", destino: "react/base-pecas-cabecalho.js" },
  { entrada: "src/base/pecas-janelas.ts", nome: "CicluzBasePecasJanelas", destino: "react/base-pecas-janelas.js" },
  { entrada: "src/base/pecas-audio.ts", nome: "CicluzBasePecasAudio", destino: "react/base-pecas-audio.js" },
  { entrada: "src/base/pecas-bordas.ts", nome: "CicluzBasePecasBordas", destino: "react/base-pecas-bordas.js" },
  { entrada: "src/base/acessos-modulo.ts", nome: "CicluzBaseAcessosModulo", destino: "react/base-acessos-modulo.js" },
  { entrada: "src/base/producao.ts", nome: "CicluzBaseProducao", destino: "react/base-producao.js" },
  { entrada: "src/base/sessao.ts", nome: "CicluzBaseSessao", destino: "react/base-sessao.js" },
  { entrada: "src/base/navegacao.ts", nome: "CicluzBaseNavegacao", destino: "react/base-navegacao.js" },
  { entrada: "src/base/menu.ts", nome: "CicluzBaseMenu", destino: "react/base-menu.js" },
  { entrada: "src/base/enderecos.ts", nome: "CicluzBaseEnderecos", destino: "react/base-enderecos.js" },
  { entrada: "src/base/entrada.ts", nome: "CicluzBaseEntrada", destino: "react/base-entrada.js" },
  { entrada: "src/base/entrada-tema.ts", nome: "CicluzBaseEntradaTema", destino: "react/base-entrada-tema.js" },
  { entrada: "src/base/agenda-menu.ts", nome: "CicluzBaseAgendaMenu", destino: "react/base-agenda-menu.js" },
  { entrada: "src/base/agenda.ts", nome: "CicluzBaseAgenda", destino: "react/base-agenda.js" },
  { entrada: "src/base/compras.ts", nome: "CicluzBaseCompras", destino: "react/base-compras.js" },
  { entrada: "src/base/financeiro.ts", nome: "CicluzBaseFinanceiro", destino: "react/base-financeiro.js" },
  { entrada: "src/base/financeiro-referencias.ts", nome: "CicluzBaseReferencias", destino: "react/base-financeiro-referencias.js" },
  { entrada: "src/base/financeiro-lancamentos.ts", nome: "CicluzBaseLancamentos", destino: "react/base-financeiro-lancamentos.js" },
  { entrada: "src/base/conplus.ts", nome: "CicluzBaseConplus", destino: "react/base-conplus.js" },
  // Páginas próprias, fora do index.html: celular.html e o endereço antigo do link do fornecedor.
  { entrada: "src/base/celular.ts", nome: "CicluzBaseCelular", destino: "react/base-celular.js" },
  { entrada: "src/base/cadastro-fornecedor.ts", nome: "CicluzBaseCadastroFornecedor", destino: "react/base-cadastro-fornecedor.js" },
];
const CABECALHO = [
  "/*",
  " * ARQUIVO GERADO — não edite. Fonte: servidor/telas-site/src (telas do DP em React dentro do site).",
  " * Gerar de novo: node servidor/scripts/gerar-telas-dp.mjs (confere com --conferir).",
  " */",
  "",
].join("\n");

export async function gerar({ entrada, nome, destino }) {
  // Build sempre de produção: quem chama pelo vitest herda NODE_ENV=test, e o Vite mudaria o bundle por isso.
  process.env.NODE_ENV = "production";
  const saida = mkdtempSync(path.join(process.env.TMPDIR || process.env.TEMP || tmpdir(), "telas-dp-"));
  try {
    await build({
      root: pasta,
      configFile: path.join(pasta, "vite.config.ts"),
      mode: "production",
      logLevel: "warn",
      build: {
        outDir: saida,
        lib: { entry: path.join(pasta, entrada), formats: ["iife"], name: nome, fileName: () => path.basename(destino) },
      },
    });
    return CABECALHO + readFileSync(path.join(saida, path.basename(destino)), "utf8").replace(/\r\n/g, "\n");
  } finally {
    rmSync(saida, { recursive: true, force: true });
  }
}

const ler = (arquivo) => {
  try {
    return readFileSync(arquivo, "utf8").replace(/\r\n/g, "\n");
  } catch {
    return "";
  }
};

if (fileURLToPath(import.meta.url) === process.argv[1]) {
  let diferente = false;
  for (const arquivo of ARQUIVOS) {
    const caminho = "dist/" + arquivo.destino;
    const novo = await gerar(arquivo);
    if (!process.argv.includes("--conferir")) {
      mkdirSync(path.dirname(nosite(arquivo.destino)), { recursive: true });
      writeFileSync(nosite(arquivo.destino), novo);
      console.info(`[telas-dp] ${caminho} gerado (${(novo.length / 1024).toFixed(0)} KB)`);
    } else if (ler(nosite(arquivo.destino)) === novo) console.info(`[telas-dp] ${caminho} igual à fonte`);
    else {
      diferente = true;
      console.error(`[telas-dp] ${caminho} está diferente da fonte. Rode: node servidor/scripts/gerar-telas-dp.mjs`);
    }
  }
  if (diferente) process.exit(1);
}
