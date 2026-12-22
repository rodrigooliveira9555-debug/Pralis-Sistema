import { describe, expect, it } from "vitest";
import { AJUDAS, ARQUIVOS_DAS_AJUDAS, ajudaPara, normalizar } from "./registro.ts";
import type { AjudaDaTela } from "./tipos.ts";

// O registro da ajuda (o "?"): cada arquivo de ./telas/ no formato combinado, sem tela repetida nem link quebrado.

const TELAS_DO_DP = [
  "simples-colaborador",
  "completo-colaborador",
  "cadastro-colaborador",
  "admissao",
  "periodo-teste",
  "demissao",
  "despesas-colaboradores",
  "cargos",
  "dissidio",
  "plano-cargos",
  "area-setor",
  "ficha-cargos",
  "quadro-lotacao",
  "horario-escala",
  "organograma",
  "exames",
  "exames-resultado",
  "tipos-exame",
  "vinculacao-rapida",
  "exames-relatorio",
  "tipos-uniforme",
  "uniformes-estoque",
  "uniformes-entrega",
  "tipos-ocorrencia",
  "ocorrencias",
  "ponto",
  "mapa-loja",
  "pgr",
  "capacitacao",
  "avaliacao-setor",
];

const frases = (t: string) => t.split(/(?<=[.!?])\s+(?=[A-ZÁÉÍÓÚÂÊÔÃÕÇ“"])/).filter(Boolean).length;

describe("registro da ajuda das telas", () => {
  it("tem a ajuda de todas as telas do DP, uma por arquivo, com id = nome do arquivo", () => {
    expect([...ARQUIVOS_DAS_AJUDAS].sort()).toEqual(AJUDAS.map((a) => a.id).sort());
    for (const id of TELAS_DO_DP)
      expect(
        AJUDAS.some((a) => a.id === id),
        id,
      ).toBe(true);
  });

  it.each(AJUDAS.map((a) => [a.id, a] as const))("%s segue o formato", (_id, a) => {
    expect(a.rota).toMatch(/^#\/[a-z0-9-]+\/[a-z0-9-]+(\/[a-z0-9-]+)?$/);
    expect(a.vistas.length).toBeGreaterThan(0);
    expect(frases(a.serve), "Para que serve: 2 a 3 frases").toBeGreaterThanOrEqual(2);
    expect(frases(a.serve), "Para que serve: 2 a 3 frases").toBeLessThanOrEqual(3);
    expect(a.passos.length).toBeGreaterThanOrEqual(2);
    expect(a.dicas.length).toBeGreaterThanOrEqual(1);
    for (const t of [a.serve, ...a.passos, ...a.dicas]) {
      expect(t, "texto sem quebra de linha nem HTML").not.toMatch(/[\n<>]/);
      expect(t.trim(), "frase termina com ponto").toMatch(/[.!?]$/);
    }
    for (const id of a.ligadas) {
      expect(id, "tela ligada não é ela mesma").not.toBe(a.id);
      expect(
        AJUDAS.some((x) => x.id === id),
        "tela ligada existe: " + id,
      ).toBe(true);
    }
  });

  it("nenhuma view + título cai em duas ajudas", () => {
    const chaves = AJUDAS.flatMap((a) => a.vistas.map((v) => v.id + "|" + normalizar(v.titulo ?? "*")));
    expect(new Set(chaves).size).toBe(chaves.length);
  });

  it("acha a ajuda pela view e, na view dividida, pelo título", () => {
    const lista: AjudaDaTela[] = [
      { ...base, id: "a", vistas: [{ id: "uniforms-view", titulo: "DES - Uniformes" }] },
      { ...base, id: "b", vistas: [{ id: "uniforms-view", titulo: "DES - Uniformes Entrega (-) Recebimento (+)" }] },
      { ...base, id: "c", vistas: [{ id: "sector-view", titulo: "DES - Área / Setor" }] },
      { ...base, id: "d", vistas: [{ id: "trial-view" }] },
    ];
    expect(ajudaPara("uniforms-view", "DES - Uniformes", lista)?.id).toBe("a");
    expect(ajudaPara("uniforms-view", "des - uniformes entrega (-) recebimento (+)", lista)?.id).toBe("b");
    expect(ajudaPara("sector-view", "DES -  Area / Setor", lista)?.id).toBe("c");
    expect(ajudaPara("sector-view", "Cadastros Geral Colaboradores", lista)).toBeNull();
    expect(ajudaPara("trial-view", "Qualquer título", lista)?.id).toBe("d");
    expect(ajudaPara("outra-view", "DES - Uniformes", lista)).toBeNull();
  });
});

const base: AjudaDaTela = {
  id: "",
  nome: "X",
  rota: "#/a/b",
  vistas: [],
  serve: "Um. Dois.",
  passos: [],
  dicas: [],
  ligadas: [],
};
