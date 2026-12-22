// Gera contrato-antigo.json: o contrato que o site ANTIGO (dist/compras/contratos.js) monta e manda imprimir, para cada caso fictício.
// O código antigo sai do git (GABARITO_REF, padrão b6656e43 = main de 22/12/2026), então dá para gerar de novo mesmo depois de ele ser apagado.
// Uso: node servidor/tests/unidade/contrato-gerar-antigo.mjs
/* global console, process, URL, window, document, localStorage, sessionStorage */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import { abrirNavegador } from "../../../tests/navegador.mjs";
import { iniciar, SESSAO_LOCAL } from "../../../tests/servidor.mjs";
import {
  BENS,
  CASOS,
  EMPRESAS,
  HIERARQUIA,
  PRODUTOS,
} from "./contrato-casos.mjs";

const ref = process.env.GABARITO_REF || "b6656e43";
const raiz = new URL("../../../", import.meta.url);
const tipos = {
  html: "text/html; charset=utf-8",
  js: "text/javascript; charset=utf-8",
  css: "text/css; charset=utf-8",
  svg: "image/svg+xml",
};
const navegador = await abrirNavegador();
const site = await iniciar();
try {
  const ctx = await navegador.newContext();
  await ctx.addInitScript(
    ([s, h]) => {
      sessionStorage.setItem("cicluz-sync-aba", s);
      localStorage.setItem("cicluz-financial-hierarchy-v1", h);
    },
    [JSON.stringify(SESSAO_LOCAL), JSON.stringify(HIERARQUIA)],
  );
  const p = await ctx.newPage();
  await p.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());
  await p.route(/\.(html|js|css|svg)(\?.*)?$/, (r) => {
    const f = new URL(r.request().url()).pathname.slice(1);
    try {
      r.fulfill({
        contentType: tipos[f.split(".").pop()],
        body: execFileSync("git", ["show", `${ref}:dist/${f}`], {
          cwd: raiz,
          maxBuffer: 1e8,
          stdio: ["ignore", "pipe", "ignore"],
        }),
      });
    } catch {
      r.fulfill({ status: 404, body: "" });
    }
  });
  await p.goto(site.url, { waitUntil: "load" });
  await p.waitForFunction(
    () =>
      window.CicluzContratos &&
      window.CicluzComprasDados &&
      window.CicluzEmpresa &&
      window.CicluzProducaoDados,
  );
  const saida = await p.evaluate(
    ([casos, empresas, produtos, bens]) => {
      const S = window.CicluzComprasDados;
      S.dados.empresas = empresas;
      S.dados.produtos = produtos;
      const PD = window.CicluzProducaoDados;
      PD.patrimonio.dados.bens = bens;
      PD.gruposDespesa = () =>
        JSON.parse(
          localStorage.getItem("cicluz-financial-hierarchy-v1"),
        ).despesas.map((g) => ({
          id: g.id,
          nome: g.name,
          ativo: true,
          subgrupos: g.children.map((x) => ({
            id: x.id,
            nome: x.name,
            ativo: true,
          })),
        }));
      const K = window.CicluzContratos;
      const D = window.CicluzComprasDominio;
      const r = {};
      // O papel: o conteúdo é lido quando o site manda imprimir (o quadro some depois).
      let papel = "";
      const por = document.body.append.bind(document.body);
      const bloco = (x) =>
        [...x.children]
          .map(
            (n) =>
              n.tagName +
              ": " +
              n.textContent +
              (n.tagName === "OL" ? " {" + n.children.length + "}" : ""),
          )
          .join("\n");
      document.body.append = (...nos) => {
        por(...nos);
        nos.forEach((n) => {
          if (n.tagName === "IFRAME")
            n.contentWindow.print = () => {
              papel = bloco(n.contentDocument.body);
            };
        });
      };
      for (const [nome, [quem, f]] of Object.entries(casos)) {
        papel = "";
        const aviso = document.createElement("p");
        const b = K.botoesDocumento({
          lerFornecedor: () => f,
          cores: {},
          aviso,
          papel: quem,
        }).querySelectorAll("button")[0];
        b.click();
        r[nome] = {
          faltas: D.faltasDoContrato(f, quem),
          aviso: aviso.textContent,
          secoes: K.secoesContrato(f, quem),
          papel,
        };
      }
      return r;
    },
    [CASOS, EMPRESAS, PRODUTOS, BENS],
  );
  fs.writeFileSync(
    new URL("./contrato-antigo.json", import.meta.url),
    JSON.stringify(
      {
        entradas: {
          casos: CASOS,
          empresas: EMPRESAS,
          hierarquia: HIERARQUIA,
          produtos: PRODUTOS,
          bens: BENS,
        },
        saidas: saida,
      },
      null,
      1,
    ).replace(/\u00a0/g, " ") + "\n",
  );
  for (const [k, v] of Object.entries(saida))
    console.log(
      k,
      "|",
      v.secoes.length,
      "seções |",
      v.papel.length,
      "letras no papel |",
      v.aviso,
    );
} finally {
  await navegador.close();
  site.servidor.close();
}
