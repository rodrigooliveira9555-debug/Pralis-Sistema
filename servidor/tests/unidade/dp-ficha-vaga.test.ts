import { describe, expect, it } from "vitest";
import { ExamesCargo as X, RotinaSetor as RS, Uniformes as U } from "@cicluz/shared";
import { membrosDoModelo, vagasComRotina } from "../../api/src/agenda/rotina-area.regras.ts";

// Ficha da vaga, entrega B (0071; P-81 D3/D4, Marco 10/12/2026): o item da vaga substitui o do cargo enquanto o posto for do cargo
// para o qual foi gravado — exames, kit de uniforme e rotina na Agenda. Dados fictícios.

describe("ficha da vaga: exames que valem", () => {
  const doCargo = { cargoChave: "cx", periodicidadeMeses: 12 };
  const daVaga = { cargoChave: "cx", periodicidadeMeses: 6 };

  it("os da vaga valem no lugar dos do cargo", () => {
    expect(X.examesQueValem(doCargo, daVaga, "cx")).toBe(daVaga);
  });

  it("sem os da vaga, valem os do cargo; sem nenhum, nada", () => {
    expect(X.examesQueValem(doCargo, null, "cx")).toBe(doCargo);
    expect(X.examesQueValem(null, null, "cx")).toBeNull();
  });

  it("gravados para outro cargo (o posto mudou de cargo): não valem", () => {
    expect(X.examesQueValem(doCargo, { cargoChave: "outro", periodicidadeMeses: 3 }, "cx")).toBe(doCargo);
    expect(X.examesQueValem(doCargo, daVaga, null)).toBe(doCargo);
  });
});

describe("ficha da vaga: kit de uniforme que vale", () => {
  const C = U.Cargo;
  const refs = { cx: { jobName: "OPERADOR DE CAIXA", items: [{ uniformId: "uni-01", quantity: 2 }] } };
  const vagas = { "pt-1": { cargoChave: "cx", items: [{ uniformId: "uni-01", quantity: 3 }] } };

  it("quem está na vaga com kit próprio recebe o kit da vaga", () => {
    const v = C.vinculoDaPessoa(refs, vagas, "pt-1", "cx", null);
    expect(v?.key).toBe("vaga:pt-1");
    expect(v?.items).toEqual([{ uniformId: "uni-01", quantity: 3 }]);
    expect(v?.jobName).toBe("OPERADOR DE CAIXA");
  });

  it("outra vaga, sem vaga ou kit de outro cargo: vale o kit do cargo", () => {
    expect(C.vinculoDaPessoa(refs, vagas, "pt-2", "cx", null)?.key).toBe("cx");
    expect(C.vinculoDaPessoa(refs, vagas, null, "cx", null)?.key).toBe("cx");
    expect(C.vinculoDaPessoa(refs, vagas, "pt-1", "outro", null)).toBeNull();
  });
});

describe("ficha da vaga: quem recebe a rotina na Agenda", () => {
  const locais = [
    { id: "loja", paiId: null },
    { id: "caixa", paiId: "loja" },
    { id: "loja-b", paiId: null },
    { id: "caixa-b", paiId: "loja-b" },
  ];
  const contas = [
    { usuarioId: "ana", areaIds: ["caixa"], cargoId: "cx", postoId: "pt-1", postoCargoId: "cx" },
    { usuarioId: "bia", areaIds: ["caixa"], cargoId: "cx", postoId: "pt-2", postoCargoId: "cx" },
    { usuarioId: "caio", areaIds: ["caixa"], cargoId: "cx", postoId: null, postoCargoId: null },
  ];
  const doCargo = { areaId: "caixa", rotinaCargoIds: ["cx"], rotinaPostoId: null, vinculoRef: RS.vinculoDaRotina("cx", "caixa") };
  const daVaga = { areaId: "caixa", rotinaCargoIds: ["cx"], rotinaPostoId: "pt-1", vinculoRef: RS.vinculoDaRotinaDaVaga("pt-1", "caixa") };
  const vagas = vagasComRotina([doCargo, daVaga]);

  it("a rotina da vaga vai só para quem está no posto", () => {
    expect([...membrosDoModelo(daVaga, locais, contas, vagas)!]).toEqual(["ana"]);
  });

  it("a rotina do cargo deixa de fora quem está numa vaga com rotina própria", () => {
    expect([...membrosDoModelo(doCargo, locais, contas, vagas)!].sort()).toEqual(["bia", "caio"]);
    expect([...membrosDoModelo(doCargo, locais, contas, [])!].sort()).toEqual(["ana", "bia", "caio"]);
  });

  it("o posto mudou de cargo: a rotina da vaga não vale e a pessoa volta à rotina do cargo novo", () => {
    const mudou = contas.map((c) => (c.usuarioId === "ana" ? { ...c, cargoId: "rp", postoCargoId: "rp" } : c));
    expect([...membrosDoModelo(daVaga, locais, mudou, vagas)!]).toEqual([]);
    const doRepositor = { ...doCargo, rotinaCargoIds: ["rp"], vinculoRef: RS.vinculoDaRotina("rp", "caixa") };
    expect([...membrosDoModelo(doRepositor, locais, mudou, vagas)!]).toEqual(["ana"]);
  });

  it("sai da rotina do cargo só no setor da vaga: a do cargo em outra loja continua", () => {
    const duasLojas = contas.map((c) => (c.usuarioId === "ana" ? { ...c, areaIds: ["caixa", "caixa-b"] } : c));
    const lojaB = { ...doCargo, areaId: "caixa-b", vinculoRef: RS.vinculoDaRotina("cx", "caixa-b") };
    expect([...membrosDoModelo(lojaB, locais, duasLojas, vagas)!]).toEqual(["ana"]);
    expect([...membrosDoModelo(doCargo, locais, duasLojas, vagas)!].sort()).toEqual(["bia", "caio"]);
  });

  it("rotina feita à mão na Agenda (não é a do cargo da ficha) segue a área inteira", () => {
    const aMao = { areaId: "caixa", rotinaCargoIds: [], rotinaPostoId: null, vinculoRef: null };
    expect([...membrosDoModelo(aMao, locais, contas, vagas)!].sort()).toEqual(["ana", "bia", "caio"]);
  });

  it("área que não existe mais: congela (null)", () => {
    expect(membrosDoModelo({ ...daVaga, areaId: "sumiu" }, locais, contas, vagas)).toBeNull();
  });

  it("o vínculo da vaga não se confunde com o do cargo", () => {
    expect(RS.ehRotinaDoCargo(doCargo.vinculoRef)).toBe(true);
    expect(RS.ehRotinaDoCargo(daVaga.vinculoRef)).toBe(false);
    expect(daVaga.vinculoRef.startsWith(RS.prefixoDaVaga("pt-1"))).toBe(true);
    expect(RS.tituloDaRotinaDaVaga(" Operador de Caixa ", "Loja › Caixa · Manhã")).toBe("Rotina de Operador de Caixa · Loja › Caixa · Manhã");
  });
});
