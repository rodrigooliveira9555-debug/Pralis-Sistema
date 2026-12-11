// Gera as cópias para o site das regras das telas do DP que leem do servidor, a partir da fonte única em servidor/shared:
//   dist/dp/parametros-regras.js (window.CicluzParametrosDpRegras) ← shared/src/dp/parametros-definicoes.ts
//   dist/dp/experiencia-regras.js (window.CicluzExperienciaRegras) ← shared/src/dp/experiencia-regras.ts
//   dist/dp/uniformes-saldo-regras.js (window.CicluzUniformStock) ← shared/src/dp/uniformes-saldo.ts
//   dist/dp/uniformes-cargo-regras.js (window.CicluzUniformCargo) ← shared/src/dp/uniformes-cargo.ts
//   dist/dp/uniformes-devolucao-regras.js (window.CicluzUniformDevolucao) ← shared/src/dp/uniformes-devolucao.ts
//   dist/dp/uniformes-epi-regras.js (window.CicluzUniformEpi)      ← shared/src/dp/uniformes-epi.ts
//   dist/dp/ocorrencias-regras.js (window.CicluzOcorrenciasRegras)  ← shared/src/dp/ocorrencias-regras.ts
//   dist/dp/ocorrencias-catalogo-regras.js (window.CicluzOcorrenciasCatalogo) ← shared/src/dp/ocorrencias-catalogo.ts
//   dist/dp/ocorrencias-aviso-regras.js (window.CicluzOcorrenciasAviso) ← shared/src/dp/ocorrencias-aviso.ts
//   node servidor/scripts/gerar-regras-dp.mjs            → grava os arquivos
//   node servidor/scripts/gerar-regras-dp.mjs --conferir → sai com erro se algum estiver diferente da fonte
// O teste "arquivos gerados iguais à fonte" (dp-telas-site.test.ts) roda o --conferir.
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const raiz = (caminho) => fileURLToPath(new URL("../../" + caminho, import.meta.url));

export const ALVOS = [
  {
    fonte: "servidor/shared/src/dp/parametros-definicoes.ts",
    destino: "dist/dp/parametros-regras.js",
    global: "CicluzParametrosDpRegras",
    descricao: "Parâmetros do DP: grupos, definições (rótulo, ajuda, unidade, limites) e os textos da tela."
  },
  {
    fonte: "servidor/shared/src/dp/experiencia-regras.ts",
    destino: "dist/dp/experiencia-regras.js",
    global: "CicluzExperienciaRegras",
    descricao: "Contrato de experiência: prazos (1ª etapa e prorrogação, até 90 dias), situação e aviso de vencimento (P-85)."
  },
  {
    fonte: "servidor/shared/src/dp/exames-vencimento.ts",
    destino: "dist/dp/exames-vencimento-regras.js",
    global: "CicluzExamesVencimentoRegras",
    descricao: "Exames ocupacionais: vencimento do periódico (ASO ou periodicidade do cargo) e situação do aviso."
  },
  {
    fonte: "servidor/shared/src/dp/uniformes-saldo.ts",
    destino: "dist/dp/uniformes-saldo-regras.js",
    global: "CicluzUniformStock",
    descricao: "Uniformes: saldo do estoque, o que a pessoa tem, devolução e a conferência de cada lançamento (bloco 07a)."
  },
  {
    fonte: "servidor/shared/src/dp/uniformes-cargo.ts",
    destino: "dist/dp/uniformes-cargo-regras.js",
    global: "CicluzUniformCargo",
    descricao: "Uniformes × cargo: catálogo base de peças, previsto × com o colaborador, % entregue e a trava do máximo (bloco 07b)."
  },
  {
    fonte: "servidor/shared/src/dp/uniformes-devolucao.ts",
    destino: "dist/dp/uniformes-devolucao-regras.js",
    global: "CicluzUniformDevolucao",
    descricao: "Uniformes: devolução com estado, destino, motivo, contestação e o texto do valor sugerido (bloco 07c)."
  },
  {
    fonte: "servidor/shared/src/dp/uniformes-epi.ts",
    destino: "dist/dp/uniformes-epi-regras.js",
    global: "CicluzUniformEpi",
    descricao: "Uniformes: EPI com nº e validade do CA, situação do CA na data e o aviso da entrega (bloco 07d; vencido só avisa)."
  },
  {
    fonte: "servidor/shared/src/dp/ocorrencias-regras.ts",
    destino: "dist/dp/ocorrencias-regras.js",
    global: "CicluzOcorrenciasRegras",
    descricao: "Ocorrências: tipos e situações (rótulo da tela × código do servidor), dias, suspensão, justa causa e a revisão antes da formalização (bloco 08a)."
  },
  {
    fonte: "servidor/shared/src/dp/ocorrencias-catalogo.ts",
    destino: "dist/dp/ocorrencias-catalogo-regras.js",
    global: "CicluzOcorrenciasCatalogo",
    descricao: "Ocorrências: grupos A–E, níveis, escada por reincidência (só sugere) e os avisos de abono, INSS, exame de retorno e imediatidade (bloco 08c)."
  },
  {
    fonte: "servidor/shared/src/dp/ocorrencias-aviso.ts",
    destino: "dist/dp/ocorrencias-aviso-regras.js",
    global: "CicluzOcorrenciasAviso",
    descricao: "Ocorrências: aviso de ausência da falta (hora, canal, entrada prevista), prazo dos Parâmetros do DP, exceção grave e o texto da confirmação pelo WhatsApp (bloco 09a)."
  },
  {
    fonte: "servidor/shared/src/dp/setor-etapas.ts",
    destino: "dist/dp/setor-etapas-regras.js",
    global: "CicluzSetorEtapasRegras",
    descricao: "Etapas do setor: as 11 etapas do ciclo do produto e as atividades sugeridas pelos produtos e bens do setor (bloco 14a; só sugere)."
  }
];

export async function gerar(alvo) {
  const r = await build({
    entryPoints: [raiz(alvo.fonte)],
    // Fixo na raiz do repositório: o comentário com o caminho da fonte não muda com a pasta de onde se roda.
    absWorkingDir: raiz(""),
    bundle: true,
    write: false,
    format: "iife",
    globalName: "regras",
    target: "es2020",
    charset: "utf8",
    legalComments: "none",
    logLevel: "silent"
  });
  const codigo = r.outputFiles[0].text.replace(/\r\n/g, "\n").trimEnd();
  return [
    "/*",
    ` * ARQUIVO GERADO — não edite. Fonte: ${alvo.fonte}`,
    " * Gerar de novo: node servidor/scripts/gerar-regras-dp.mjs",
    ` * ${alvo.descricao}`,
    " */",
    "(function (root) {",
    "  'use strict';",
    codigo,
    "  if (typeof module !== 'undefined' && module.exports) module.exports = regras;",
    `  root.${alvo.global} = regras;`,
    "})(typeof window !== 'undefined' ? window : globalThis);",
    ""
  ].join("\n");
}

const ler = (caminho) => {
  try {
    return readFileSync(raiz(caminho), "utf8").replace(/\r\n/g, "\n");
  } catch {
    return "";
  }
};

if (fileURLToPath(import.meta.url) === process.argv[1]) {
  let diferente = false;
  for (const alvo of ALVOS) {
    const novo = await gerar(alvo);
    if (process.argv.includes("--conferir")) {
      if (ler(alvo.destino) !== novo) {
        console.error(`[dp] ${alvo.destino} está diferente da fonte. Rode: node servidor/scripts/gerar-regras-dp.mjs`);
        diferente = true;
      } else console.info(`[dp] ${alvo.destino} igual à fonte`);
    } else {
      writeFileSync(raiz(alvo.destino), novo);
      console.info(`[dp] ${alvo.destino} gerado`);
    }
  }
  if (diferente) process.exit(1);
}
