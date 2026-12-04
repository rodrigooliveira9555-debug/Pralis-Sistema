import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { formatarNomeSistema, ReajusteSalarios as R } from "@cicluz/shared";

// DES - Atualização Salários Dissídio Coletivo (DP bloco 03c): regras do reajuste e o nome do cargo igual ao do site.
// Dados fictícios.

const historico: R.AtualizacaoSalarial[] = [
  { start: "2026-01-01", note: "", values: [{ key: "ref:0", nome: "Faxineiro", valor: 1668 }] },
  { start: "2026-07-01", note: "", values: [{ key: "ref:0", nome: "Faxineiro", valor: 1700.5 }] },
  { start: "2026-07-01", note: "", values: [{ key: "ref:0", nome: "Faxineiro", valor: 1710 }] },
  { start: "2027-03-01", note: "", values: [{ key: "ref:0", nome: "Faxineiro", valor: 1800 }] }
];
const linha = (texto: string, chave = "ref:0", nome = "Faxineiro") => ({ chave, nome, texto });
const validar = (inicio: string, linhas: R.LinhaReajuste[], hoje = "2026-12-03") =>
  R.validarReajuste({ inicio, hoje, observacao: " Convenção 2027 ", historico, linhas });

describe("regras do reajuste: cópia do site", () => {
  it("arquivo gerado dist/dp/reajuste-regras.js igual à fonte", () => {
    const script = fileURLToPath(new URL("../../scripts/gerar-regras-reajuste.mjs", import.meta.url));
    expect(() => execFileSync(process.execPath, [script, "--conferir"], { stdio: "pipe" })).not.toThrow();
  });
});

describe("nome do cargo igual ao do site (formatSystemName)", () => {
  // A função do site, tirada de dist/financial-components.js, roda aqui ao lado da cópia em TypeScript.
  const fonte = fs.readFileSync(
    path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../dist/financial-components.js"),
    "utf8"
  );
  const inicio = fonte.indexOf("function formatSystemName");
  let profundidade = 0;
  let fim = fonte.indexOf("{", inicio);
  for (; fim < fonte.length; fim++) {
    if (fonte[fim] === "{") profundidade++;
    if (fonte[fim] === "}" && --profundidade === 0) break;
  }
  const doSite = new Function(`${fonte.slice(inicio, fim + 1)}; return formatSystemName;`)() as (v: unknown) => string;

  it.each([
    "FAXINEIRO",
    "OPERADOR DE CAIXA",
    "AUXILIAR DE PADEIRO E CONFEITEIRO",
    "Confeiteiro Chefe",
    "gerente DE loja",
    "Encarregado DP",
    "CATEGORIA A",
    "Turno 2M",
    "Op. de Caixa S.A",
    "Técnico em Segurança do Trabalho",
    "",
    null
  ])("%s", (nome) => {
    expect(formatarNomeSistema(nome)).toBe(doSite(nome));
  });
});

describe("reajuste coletivo", () => {
  it("salário vigente igual ao do site: mais recente com início ≤ data; empate, o último lançado", () => {
    expect(R.salarioVigente(historico, "ref:0", "Faxineiro", "2026-12-03")).toEqual({ inicio: "2026-07-01", centavos: 171000 });
    expect(R.salarioVigente(historico, "ref:0", "Faxineiro", "2026-06-30")).toEqual({ inicio: "2026-01-01", centavos: 166800 });
    expect(R.salarioVigente(historico, "ref:0", "FAXINEIRO", "2026-12-03")).toBeNull();
  });

  it("valor em reais e percentual: centavos, meio para cima, sem erro de vírgula", () => {
    expect(R.lerReais("R$ 1.759,74")).toBe(175974);
    expect(R.lerReais("1759.74")).toBe(175974);
    expect(R.lerReais("1.759,745")).toBeNull();
    expect(R.lerReais("0")).toBeNull();
    expect(R.lerPercentual("5,5")).toBe(550);
    expect(R.lerPercentual("5,55%")).toBe(555);
    expect(R.lerPercentual("0")).toBeNull();
    expect(R.lerPercentual("101")).toBeNull();
    expect(R.aplicarPercentual(166800, 550)).toBe(175974); // 1.668,00 × 1,055 = 1.759,74
    expect(R.aplicarPercentual(100001, 5000)).toBe(150002); // 1.000,01 × 1,5 = 1.500,015 → 1.500,02
    expect(R.aplicarPercentual(100003, 5000)).toBe(150005); // 1.500,045 → 1.500,05
  });

  it("monta a atualização com o motivo e só os cargos preenchidos", () => {
    const r = validar("2027-01-01", [linha("1.759,74"), linha("", "ref:1", "Padeiro")]);
    expect(r).toEqual({
      ok: true,
      atualizacao: { start: "2027-01-01", note: "Convenção 2027", values: [{ key: "ref:0", nome: "Faxineiro", valor: 1759.74 }] },
      avisos: ["Já existe atualização a partir de 01/03/2027: ela continua valendo da data dela em diante."]
    });
  });

  it("recusa data repetida, nada preenchido, valor inválido e redução; avisa retroativa", () => {
    expect(validar("2026-07-01", [linha("2000")])).toMatchObject({ ok: false, erro: expect.stringContaining("Já existe uma atualização") });
    expect(validar("", [linha("2000")])).toMatchObject({ ok: false, erro: "Informe o início da vigência." });
    expect(validar("2027-01-01", [linha(" ")])).toMatchObject({ ok: false, erro: "Preencha o novo salário de pelo menos um cargo." });
    expect(validar("2027-01-01", [linha("abc")])).toMatchObject({ ok: false, errosPorCargo: { "ref:0": expect.stringContaining("Valor inválido") } });
    // Redução: compara com o salário que vale na data de início (1.710,00 em 01/11/2026).
    const reducao = validar("2026-11-01", [linha("1.700,00")]);
    expect(reducao).toMatchObject({ ok: false, errosPorCargo: { "ref:0": expect.stringContaining("CF art. 7º, VI") } });
    expect(reducao.avisos[0]).toContain("Retroativa");
    expect(validar("2026-11-01", [linha("1.710,00")])).toMatchObject({ ok: true });
  });
});
