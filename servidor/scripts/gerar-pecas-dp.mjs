// Gera as peças do DP que o site carrega por <script> (dist/dp/<nome>.js), a partir da fonte em TypeScript em
// servidor/telas-site/src/pontes/<nome>.ts (CLAUDE.md §7: todo código é TypeScript). O arquivo do site continua no mesmo caminho,
// com o mesmo global (window.CicluzX) e na mesma ordem de carga do dist/index.html: as telas antigas leem o global ao carregar.
//   dist/dp/admissao-api.js              (window.CicluzAdmissaoApi)
//   dist/dp/ocorrencias-api.js           (window.CicluzOcorrenciasApi)
//   dist/dp/ocorrencias-catalogo-api.js  (window.CicluzOcorrenciasCatalogoApi)
//   dist/dp/ocorrencias-escala-tela.js   (window.CicluzOcorrenciasEscalaTela)
//   dist/dp/parametros-dp.js             (window.CicluzParametrosDp)
//   dist/dp/setor-etapas.js              (window.CicluzSetorEtapas)
//   dist/dp/uniformes-api.js             (window.CicluzUniformesApi)
//   dist/dp/uniformes-boneco-desenho.js  (window.CicluzUniformBonecoDesenho)
//   dist/dp/uniformes-devolucao-tela.js  (window.CicluzUniformDevolucaoTela)
//   dist/dp/uniformes-epi-tela.js        (window.CicluzUniformEpiTela)
//   node servidor/scripts/gerar-pecas-dp.mjs            → grava os arquivos
//   node servidor/scripts/gerar-pecas-dp.mjs --conferir → sai com erro se algum estiver diferente da fonte
// O teste "peças do DP iguais à fonte" (servidor/tests/unidade/dp-pecas.test.ts) roda o --conferir.
// Depois de gerar, rode na raiz: node scripts/atualizar-versoes.cjs (o ?v= de cada <script> no dist/index.html).
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const raiz = (caminho) => fileURLToPath(new URL("../../" + caminho, import.meta.url));

export const ALVOS = [
  {
    nome: "admissao-api",
    global: "CicluzAdmissaoApi",
    descricao: "Admissão: exame, período de teste, contrato de experiência e exames por cargo entre as telas e /api/dp (bloco 05a)."
  },
  {
    nome: "ocorrencias-api",
    global: "CicluzOcorrenciasApi",
    descricao: "Ocorrências: conversão entre a tela e /api/dp/ocorrencias, o áudio no aparelho e a transferência única do aparelho (bloco 08a)."
  },
  {
    nome: "ocorrencias-catalogo-api",
    global: "CicluzOcorrenciasCatalogoApi",
    descricao: "Tipos de Ocorrência: o catálogo e a escada em /api/dp/ocorrencias-catalogo, a cópia em memória e a transferência do aparelho (bloco 08c)."
  },
  {
    nome: "ocorrencias-escala-tela",
    global: "CicluzOcorrenciasEscalaTela",
    descricao: "Tipos de Ocorrência: o painel da escada por reincidência (ver e editar; só sugere a próxima medida, bloco 08c)."
  },
  {
    nome: "parametros-dp",
    global: "CicluzParametrosDp",
    descricao: "Parâmetros do DP de cada tela: as linhas, o histórico e a nova vigência, lidos e gravados em /api/dp/parametros."
  },
  {
    nome: "setor-etapas",
    global: "CicluzSetorEtapas",
    descricao: "Etapas do ciclo do produto: a janela do lugar na Estrutura e o resumo da linha (bloco 14a; só sugere)."
  },
  {
    nome: "uniformes-api",
    global: "CicluzUniformesApi",
    descricao: "Uniformes: conversão entre as telas e /api/dp/uniformes e a transferência única do aparelho (bloco 07a)."
  },
  {
    nome: "uniformes-boneco-desenho",
    global: "CicluzUniformBonecoDesenho",
    descricao: "Uniformes: o desenho do boneco (Lis e o homem), as peças que o cargo veste e as áreas de toque (bloco 07b)."
  },
  {
    nome: "uniformes-devolucao-tela",
    global: "CicluzUniformDevolucaoTela",
    descricao: "Uniformes: os campos da devolução por peça (estado, destino, motivo, contestação) e as linhas do comprovante (bloco 07c)."
  },
  {
    nome: "uniformes-epi-tela",
    global: "CicluzUniformEpiTela",
    descricao: "Uniformes: os campos do CA na peça EPI, a célula do estoque, os avisos da entrega e a linha do comprovante (bloco 07d)."
  }
];

export const fonteDe = (alvo) => `servidor/telas-site/src/pontes/${alvo.nome}.ts`;
export const destinoDe = (alvo) => `dist/dp/${alvo.nome}.js`;

export async function gerar(alvo) {
  const r = await build({
    entryPoints: [raiz(fonteDe(alvo))],
    // Fixo na raiz do repositório: a saída não muda com a pasta de onde se roda.
    absWorkingDir: raiz(""),
    bundle: true,
    write: false,
    format: "iife",
    target: "es2020",
    charset: "utf8",
    legalComments: "none",
    logLevel: "silent"
  });
  const codigo = r.outputFiles[0].text.replace(/\r\n/g, "\n").trimEnd();
  return [
    "/*",
    ` * ARQUIVO GERADO — não edite. Fonte: ${fonteDe(alvo)}`,
    " * Gerar de novo: node servidor/scripts/gerar-pecas-dp.mjs",
    ` * ${alvo.descricao}`,
    ` * Publica window.${alvo.global}.`,
    " */",
    // O esbuild abre com "use strict" (strict do tsconfig), como as peças escritas à mão faziam dentro da função.
    codigo,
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
    const destino = destinoDe(alvo);
    if (process.argv.includes("--conferir")) {
      if (ler(destino) !== novo) {
        console.error(`[dp] ${destino} está diferente da fonte. Rode: node servidor/scripts/gerar-pecas-dp.mjs`);
        diferente = true;
      } else console.info(`[dp] ${destino} igual à fonte`);
    } else {
      writeFileSync(raiz(destino), novo);
      console.info(`[dp] ${destino} gerado`);
    }
  }
  if (diferente) process.exit(1);
}
