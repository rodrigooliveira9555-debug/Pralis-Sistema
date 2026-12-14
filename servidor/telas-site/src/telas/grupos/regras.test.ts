import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import semente from "./semente.json";
import {
  carregarHierarquia,
  copiasDasTaxas,
  dataBR,
  faltaNaTaxa,
  groupValueKinds,
  lerCustos,
  lerMaquinas,
  lerTaxa,
  moeda,
  numero,
  percentual,
  ponteGruposVendas,
  resumoDoCusto,
  sobrepoe,
  tira,
  validarTaxas,
  type CustoNaTela,
  type Hierarquia,
  type MaquinaNaTela,
  type No,
  type Taxa,
} from "./regras.ts";

// A prova de que as regras são as da versão antiga: tests/dados/grupos-regras-pela-antiga.json guarda as entradas e as saídas do CÓDIGO
// ANTIGO (os trechos de dist/groups.js e dist/financeiro/operadoras-etapas.js rodados num vm por tests/grupos-regras-captura-antiga.cjs,
// antes da migração): a carga (cada gravação, na ordem), a ponte CicluzGruposVendas, as taxas (o que falta, o cruzamento, a validação,
// as cópias, a leitura), as máquinas, os custos e o resumo do custo. Aqui as regras novas recebem as mesmas entradas e precisam dar
// exatamente as mesmas saídas.
const NAN = (_k: string, v: unknown) => (v === "__NaN" ? NaN : v === "__undef" ? undefined : v);
const antiga = JSON.parse(
  readFileSync(new URL("../../../../../tests/dados/grupos-regras-pela-antiga.json", import.meta.url), "utf8"),
  NAN,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- gabarito gravado pela tela antiga, de formato livre
) as Record<string, any>;
const h = (v: string) => createHash("sha1").update(v).digest("hex").slice(0, 16);
const moneyNumber = (v: string) =>
  v
    ? Number(
        String(v)
          .replace(/R\$|\s|\./g, "")
          .replace(",", "."),
      )
    : 0;

describe("carga ao abrir o site (as importações de uma vez só)", () => {
  for (const caso of antiga["cargas"]) {
    it(caso.nome, () => {
      const dados: Record<string, string> = { ...caso.inicial };
      const escritas: [string, string][] = [];
      const armazem = {
        getItem: (k: string) => (k in dados ? dados[k]! : null),
        setItem: (k: string, v: string) => {
          if (caso.falhaNaChave && k === "cicluz-financial-hierarchy-v1") throw new Error("cheio");
          escritas.push([k, h(String(v))]);
          dados[k] = String(v);
        },
      };
      let n = 0;
      let erro: string | null = null;
      try {
        carregarHierarquia(armazem, {
          semente: semente as unknown as Record<string, No[]>,
          tiGroups: caso.tiGroups,
          novoId: () => "id-" + ++n,
        });
      } catch (e) {
        erro = String((e as Error).message);
      }
      expect(erro).toBe(caso.erro);
      expect(escritas).toEqual(caso.escritas);
      expect(
        Object.fromEntries(Object.entries(dados).map(([k, v]) => [k, v.length > 200 ? "sha1:" + h(v) : v])),
      ).toEqual(caso.final);
    });
  }
});

describe("window.CicluzGruposVendas", () => {
  for (const [i, caso] of antiga["pontes"].entries()) {
    it("caso " + (i + 1), () => {
      const doc: Hierarquia = JSON.parse(JSON.stringify(caso.doc));
      const escritas: [string, string][] = [];
      const gravar = () => {
        escritas.push(["cicluz-financial-hierarchy-v1", JSON.stringify(doc)]);
        return true;
      };
      const p = ponteGruposVendas(() => doc, gravar, gravar) as unknown as Record<string, (...a: unknown[]) => unknown>;
      const saidas = (caso.acoes as [string, ...unknown[]][]).map(([f, ...a]) => JSON.stringify(p[f]!(...a)));
      expect(saidas).toEqual(caso.saidas);
      expect(escritas).toEqual(caso.escritas);
      expect(JSON.stringify(doc)).toBe(caso.final);
    });
  }
});

describe("taxas da bandeira (regra financeira)", () => {
  it("o que falta para ficar Ativa, o cruzamento e a validação: " + antiga["taxas"].length + " conjuntos", () => {
    for (const caso of antiga["taxas"]) {
      const taxas = caso.taxas as Taxa[];
      expect(taxas.map((t) => faltaNaTaxa(t))).toEqual(caso.falta);
      expect(taxas.map((x) => taxas.map((v) => sobrepoe(x, v)))).toEqual(caso.sobrepoe);
      expect(validarTaxas(taxas)).toEqual(caso.validar);
    }
  });
  it("as cópias para outras bandeiras: " + antiga["copias"].length + " casos", () => {
    for (const caso of antiga["copias"]) {
      const bandeiras = JSON.parse(JSON.stringify(caso.bandeiras)) as No[];
      const r = copiasDasTaxas(
        (caso.linhas as { alvos: string[] | null; taxa: Taxa }[]).map((l) => ({ alvos: l.alvos, taxa: l.taxa })),
        bandeiras,
        (b) => "N:" + b.name,
      );
      expect(typeof r === "string" ? r : r.map((c) => ({ alvo: c.alvo.id, taxa: c.taxa }))).toEqual(caso.saida);
    }
  });
  it(
    "a leitura da taxa (Tarifa com R$ vira número; a ordem dos campos): " + antiga["lerTaxa"].length + " casos",
    () => {
      for (const caso of antiga["lerTaxa"]) {
        const lida = lerTaxa(caso.valores, caso.ativa, moneyNumber);
        expect(JSON.stringify(lida)).toBe(JSON.stringify(caso.saida));
      }
    },
  );
});

describe("operadora: máquinas e custos", () => {
  it("máquinas: " + antiga["maquinas"].length + " casos", () => {
    for (const caso of antiga["maquinas"]) expect(lerMaquinas(caso.linhas as MaquinaNaTela[])).toEqual(caso.saida);
  });
  it("custos (validação, faixas, cruzamento): " + antiga["custos"].length + " casos", () => {
    for (const caso of antiga["custos"]) {
      const r = lerCustos(caso.cartoes as CustoNaTela[]);
      expect(JSON.stringify(r)).toBe(JSON.stringify(caso.saida));
    }
  });
  it("resumo do custo: " + antiga["resumos"].length + " casos", () => {
    for (const caso of antiga["resumos"]) expect(resumoDoCusto(caso.custo)).toBe(caso.saida);
  });
  it("números, moeda, data e texto", () => {
    const u = antiga["unitarios"];
    for (const [v, r] of u.numero) expect(numero(v === "__undef" ? undefined : v)).toEqual(r);
    for (const [v, r] of u.percentual) expect(percentual(v)).toEqual(r);
    for (const [v, r] of u.moeda) expect(moeda(v)).toBe(r);
    for (const [v, r] of u.dataBR) expect(dataBR(v)).toBe(r);
    for (const [v, r] of u.tira) expect(tira(v)).toBe(r);
  });
});

describe("Referência de Custo (rótulos curtos, Rodrigo, 13/12/2026)", () => {
  it("só o texto muda: as chaves gravadas são as mesmas", () => {
    expect(groupValueKinds("DES")).toEqual([
      ["", "Nenhuma"],
      ["variavel/variavel", "R$ VARIÁVEL / DES - VARIÁVEL"],
      ["fixo/variavel", "R$ FIXO / DES - VARIÁVEL"],
      ["variavel/fixo", "R$ VARIÁVEL / DES - FIXO"],
      ["fixo/fixo", "R$ FIXO / DES - FIXO"],
    ]);
  });
});
