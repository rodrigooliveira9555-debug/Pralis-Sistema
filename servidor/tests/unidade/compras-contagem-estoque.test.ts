import { describe, expect, it } from "vitest";
import { ContagemEstoque as CE } from "@cicluz/shared";

// MER - Contagem de Estoque e o estoque por produto (migração para React, entrega 13): as regras que saíram de dist/compras/servico.js
// (Conferências de estoque) e telas-recebimento.js, com os casos que tests/compras-regras-navegador.mjs conferia no site antigo.
const ajuda = { agoraIso: "2026-12-21T12:00:00.000Z", hoje: "2026-12-21", novoId: (p: string) => p + "-novo" };
const prod = (id: string, x: Record<string, unknown> = {}) =>
  CE.produtoDoEstoque({ id, descricao: id.toUpperCase(), unidade: "UN", status: "ativo", grupoId: "g3", subgrupoId: "g3s0", ...x }, { saldo: x["saldo"] ?? 0, vendas3m: x["vendas3m"] ?? 0 });
const coca = prod("coca", { descricao: "REFRIGERANTE COLA 2 LT", saldo: 18, custo: "49.20", qtdEmbalagem: 6, setorEstoque: "BEBIDAS", vendas3m: 100 });
const agua = prod("agua", { saldo: 5, custo: 12, qtdEmbalagem: 12, setorEstoque: "Bebidas" });
const pao = prod("pao", { grupoId: "g1", subgrupoId: "", saldo: 30, localVenda1: "Balcão" });
const PRODUTOS = [coca, agua, pao];
const entrada = (x: Partial<CE.AgendaConferenciaEntrada> = {}): CE.AgendaConferenciaEntrada => ({
  filtro: { grupoId: "g3", subgrupoId: "g3s0", area: "", setor: "", localVenda: "", ranking: [] },
  responsavelId: "conta-ana",
  inicio: "2026-12-22",
  hora: "07:00",
  regra: { tipo: "nunca" },
  termino: { tipo: "nunca" },
  orientacao: "",
  ...x
});

/** Agenda + conferência gerada já (como o "Gerar a contagem agora"). */
function gerada() {
  const a = CE.salvarAgendaNoDocumento({ produtos: [{ id: "coca", saldo: 18 }] }, entrada(), null, PRODUTOS, ajuda);
  if (!a.ok) throw new Error(a.erro);
  const r = CE.processarNoDocumento(a.doc, PRODUTOS, { data: "2026-12-21", hora: "12:00" }, ajuda, { agendaId: a.valor.id, previsto: "2026-12-22" });
  return { doc: r.doc, id: CE.conferenciasDoDocumento(r.doc)[0]!.id, criadas: r.criadas };
}
const conf = (doc: Record<string, unknown>, id: string) => CE.conferenciasDoDocumento(doc).find((c) => c.id === id)!;
const custo = (id: string) => PRODUTOS.find((p) => p.id === id)?.custoUnitario ?? 0;

describe("contagem de estoque: regras", () => {
  it("o recorte: grupo, setor sem olhar acento e maiúscula, local de venda e ranking", () => {
    expect(CE.produtosDoRecorte(PRODUTOS, { grupoId: "g3", subgrupoId: "g3s0" }).map((p) => p.id)).toEqual(["coca", "agua"]);
    expect(CE.produtosDoRecorte(PRODUTOS, { setor: "bebidas" }).map((p) => p.id)).toEqual(["coca", "agua"]);
    expect(CE.produtosDoRecorte(PRODUTOS, { localVenda: "BALCAO" }).map((p) => p.id)).toEqual(["pao"]);
    expect(CE.produtosDoRecorte(PRODUTOS, { ranking: ["vende"] }).map((p) => p.id)).toEqual(["coca"]);
    expect(CE.textoDoRecorte({ grupoId: "g3", subgrupoId: "g3s0", ranking: ["vende", "lucro"] }, () => "BEBIDAS › REFRI")).toBe("BEBIDAS › REFRI · Mais vendidos, Mais lucro");
    expect(CE.textoDoRecorte({}, () => "")).toBe("Estoque todo");
  });

  it("agendar: quem conta, data no passado e recorte vazio são recusados", () => {
    expect(CE.salvarAgendaNoDocumento({}, entrada({ responsavelId: "" }), null, PRODUTOS, ajuda)).toMatchObject({ ok: false, erro: "Escolha quem conta." });
    expect(CE.salvarAgendaNoDocumento({}, entrada({ inicio: "2026-12-20" }), null, PRODUTOS, ajuda)).toMatchObject({ ok: false, erro: "A primeira conferência não pode estar no passado." });
    expect(CE.salvarAgendaNoDocumento({}, entrada({ filtro: { ...entrada().filtro, grupoId: "nada" } }), null, PRODUTOS, ajuda)).toMatchObject({ ok: false, erro: "Nenhum produto ativo neste recorte." });
    const r = CE.salvarAgendaNoDocumento({ outra: 1 }, entrada(), null, PRODUTOS, ajuda);
    expect(r.ok && CE.agendasDoDocumento(r.doc)[0]).toMatchObject({ id: "ca-novo", status: "ativa", responsavelId: "conta-ana", inicio: "2026-12-22" });
    expect(r.ok && r.doc["outra"]).toBe(1);
    // Editar mantém a data passada (a primeira já pode ter acontecido) e encerrar tira das ativas.
    const e = r.ok ? CE.salvarAgendaNoDocumento(r.doc, entrada({ inicio: "2026-12-01", hora: "08:00" }), "ca-novo", PRODUTOS, ajuda) : null;
    expect(e?.ok && CE.agendasDoDocumento(e.doc)[0]?.hora).toBe("08:00");
    const fim = e?.ok ? CE.encerrarAgendaNoDocumento(e.doc, "ca-novo") : null;
    expect(fim?.ok && CE.agendasDoDocumento(fim.doc)[0]?.status).toBe("encerrada");
  });

  it("o agendador congela o saldo, cria só o que venceu e não cria a mesma data duas vezes", () => {
    const g = gerada();
    expect(g.criadas).toBe(1);
    expect(conf(g.doc, g.id).itens).toEqual([
      { produtoId: "coca", saldoSistema: 18, contado: null },
      { produtoId: "agua", saldoSistema: 5, contado: null }
    ]);
    // A mesma data de novo não nasce; e antes da hora a agenda diária não cria nada.
    const a = CE.agendasDoDocumento(g.doc)[0]!;
    expect(CE.processarNoDocumento(g.doc, PRODUTOS, { data: "2026-12-22", hora: "08:00" }, ajuda).criadas).toBe(0);
    const diaria = CE.salvarAgendaNoDocumento({}, entrada({ regra: { tipo: "diaria" } }), null, PRODUTOS, ajuda);
    const d = diaria.ok ? diaria.doc : {};
    expect(CE.processarNoDocumento(d, PRODUTOS, { data: "2026-12-22", hora: "06:59" }, ajuda).criadas).toBe(0);
    expect(CE.processarNoDocumento(d, PRODUTOS, { data: "2026-12-23", hora: "07:00" }, ajuda).criadas).toBe(2);
    expect(CE.proximasConferencias(a, CE.conferenciasDoDocumento(g.doc), { data: "2026-12-21", hora: "12:00" })).toEqual([]);
  });

  it("contagem cega: guardar não conclui, negativo é recusado, o histórico guarda cada número e só o que não bateu é recontado", () => {
    const g = gerada();
    const guardada = CE.salvarContagemNoDocumento(g.doc, g.id, { valores: { coca: 15 }, motivos: {}, concluir: false }, (id) => id, ajuda);
    expect(guardada.ok && guardada.valor.resultado).toBe("salva");
    const doc1 = guardada.ok ? guardada.doc : {};
    expect(conf(doc1, g.id).status).toBe("agendada");
    expect(CE.salvarContagemNoDocumento(doc1, g.id, { valores: { coca: -1 }, motivos: {}, concluir: false }, () => "REFRIGERANTE COLA 2 LT", ajuda)).toMatchObject({
      ok: false,
      erro: "Quantidade inválida em REFRIGERANTE COLA 2 LT."
    });
    expect(CE.salvarContagemNoDocumento(doc1, g.id, { valores: {}, motivos: {}, concluir: true }, (id) => id, ajuda)).toMatchObject({ erro: "Conte todos os produtos para concluir (faltam 1)." });
    const r = CE.salvarContagemNoDocumento(doc1, g.id, { valores: { coca: 16, agua: 5 }, motivos: {}, concluir: true }, (id) => id, ajuda);
    expect(r.ok && r.valor).toEqual({ resultado: "recontagem", recontar: 1 });
    const c = conf(r.ok ? r.doc : {}, g.id);
    expect(c.status).toBe("recontagem");
    expect(c.itens.find((i) => i.produtoId === "coca")?.historico?.map((h) => h.valor)).toEqual([15, 16]);
    expect(c.itens.filter((i) => i.recontar).map((i) => i.produtoId)).toEqual(["coca"]);
  });

  it("a tela não recebe o saldo enquanto se conta; na recontagem, nem a 1ª contagem", () => {
    const g = gerada();
    const naTela = CE.conferenciaParaTela(conf(g.doc, g.id), undefined, custo);
    expect(JSON.stringify(naTela)).not.toContain("saldoSistema");
    expect(naTela.paraContar).toEqual([
      { produtoId: "coca", valor: null, motivo: "" },
      { produtoId: "agua", valor: null, motivo: "" }
    ]);
    const r = CE.salvarContagemNoDocumento(g.doc, g.id, { valores: { coca: 16, agua: 5 }, motivos: {}, concluir: true }, (id) => id, ajuda);
    const recontar = CE.conferenciaParaTela(conf(r.ok ? r.doc : {}, g.id), undefined, custo);
    expect(recontar.paraContar).toEqual([{ produtoId: "coca", valor: null, motivo: "" }]);
    expect(JSON.stringify(recontar)).not.toMatch(/saldoSistema|historico|"16"|:16/);
  });

  it("recontagem diferente pede motivo; concluída, o resumo vale −R$ 16,40 e outra pessoa aprova e ajusta o estoque", () => {
    const g = gerada();
    const r1 = CE.salvarContagemNoDocumento(g.doc, g.id, { valores: { coca: 16, agua: 5 }, motivos: {}, concluir: true }, (id) => id, ajuda);
    const doc1 = r1.ok ? r1.doc : {};
    expect(CE.salvarContagemNoDocumento(doc1, g.id, { valores: { coca: 16 }, motivos: {}, concluir: true }, () => "REFRIGERANTE COLA 2 LT", ajuda)).toMatchObject({
      erro: "A recontagem continua diferente do sistema. Explique o motivo de: REFRIGERANTE COLA 2 LT."
    });
    const r2 = CE.salvarContagemNoDocumento(doc1, g.id, { valores: { coca: 16 }, motivos: { coca: "Duas garrafas quebradas" }, concluir: true }, (id) => id, ajuda);
    expect(r2.ok && r2.valor.resultado).toBe("concluida");
    const doc2 = r2.ok ? r2.doc : {};
    const res = CE.resumoConferencia(conf(doc2, g.id), custo);
    // 2 Cocas a menos × (49,20 ÷ 6) = −16,40.
    expect([res.divergentes.length, res.faltasCentavos, res.liquidoCentavos]).toEqual([1, -1640, -1640]);
    const o = { custoUnitario: custo, conferente: "Ana (teste)", decididaPor: "u-1", ...ajuda };
    expect(CE.aprovarNoDocumento(doc2, g.id, "conta-ana", o)).toMatchObject({ ok: false, erro: "Quem contou não pode aprovar a própria conferência." });
    expect(CE.aprovarNoDocumento(doc2, g.id, "", o)).toMatchObject({ ok: false, erro: "Escolha quem aprova." });
    // Entrou mais 1 Coca depois da contagem: a diferença vale sobre o saldo atual (19 − 2 = 17).
    const comEntrada = { ...doc2, produtos: [{ id: "coca", saldo: 19 }] };
    const ap = CE.aprovarNoDocumento(comEntrada, g.id, "conta-rodrigo", o);
    expect(ap.ok && ap.valor).toEqual({ ajustados: 1 });
    const doc3 = ap.ok ? ap.doc : {};
    expect((doc3["produtos"] as { id: string; saldo: number }[]).find((p) => p.id === "coca")?.saldo).toBe(17);
    expect((doc3["movimentos"] as Record<string, unknown>[]).map((m) => [m["produtoId"], m["tipo"], m["entrada"], m["saldoAnterior"], m["saldoPosterior"], m["aprovadorId"], m["motivo"], m["conferente"]])).toEqual([
      ["coca", "ajuste_conferencia", -2, 19, 17, "conta-rodrigo", "Duas garrafas quebradas", "Ana (teste)"]
    ]);
    expect(conf(doc3, g.id)).toMatchObject({ status: "aprovada", aprovadorId: "conta-rodrigo", resultado: { faltas: -16.4, sobras: 0, liquido: -16.4 } });
    expect(CE.aprovarNoDocumento(doc3, g.id, "conta-rodrigo", o)).toMatchObject({ erro: "Só a conferência concluída e ainda não aprovada pode ser decidida." });
    // O extrato conta de onde veio o ajuste.
    expect(CE.extratoDoDocumento(doc3, {}, CE.dataLonga)[0]?.origem).toBe("ajuste da conferência de 22/12/26 (Duas garrafas quebradas)");
  });

  it("recusar: motivo obrigatório, o estoque não muda e não há movimento", () => {
    const g = gerada();
    const r1 = CE.salvarContagemNoDocumento(g.doc, g.id, { valores: { coca: 19, agua: 6 }, motivos: {}, concluir: true }, (id) => id, ajuda);
    const r2 = r1.ok ? CE.salvarContagemNoDocumento(r1.doc, g.id, { valores: { coca: 19, agua: 6 }, motivos: { coca: "Sobra", agua: "Sobra" }, concluir: true }, (id) => id, ajuda) : null;
    const doc = r2?.ok ? r2.doc : {};
    const o = { agoraIso: ajuda.agoraIso, decididaPor: "u-1" };
    expect(CE.recusarNoDocumento(doc, g.id, "conta-jose", " ", o)).toMatchObject({ ok: false, erro: "Explique por que a conferência foi recusada." });
    const r = CE.recusarNoDocumento(doc, g.id, "conta-jose", "Contagem feita fora do horário", o);
    expect(r.ok && conf(r.doc, g.id)).toMatchObject({ status: "recusada", motivoRecusa: "Contagem feita fora do horário" });
    expect(r.ok && r.doc["produtos"]).toEqual(doc["produtos"]);
    expect(r.ok && (r.doc["movimentos"] ?? [])).toEqual([]);
  });

  it("o estoque: situação, dá para completar e o extrato filtrado do mais novo para o mais velho", () => {
    expect([CE.situacaoEstoque(5, null, null), CE.situacaoEstoque(5, 5, 20), CE.situacaoEstoque(20, 5, 20), CE.situacaoEstoque(10, 5, 20)]).toEqual(["sem_faixa", "no_minimo", "no_maximo", "regular"]);
    expect([CE.daParaCompletar({ saldo: 10, estoqueMax: 20 }), CE.daParaCompletar({ saldo: 20, estoqueMax: 20 }), CE.daParaCompletar({ saldo: 1, estoqueMax: null })]).toEqual([true, false, false]);
    const doc = {
      pedidos: [{ id: "ped-1", numero: 41 }],
      movimentos: [
        { id: "m1", em: "2026-12-10T10:00:00Z", produtoId: "coca", tipo: "recebimento_compra", pedidoId: "ped-1", entrada: 12, saldoAnterior: 6, saldoPosterior: 18, conferente: "Ana" },
        { id: "m2", em: "2026-12-15T10:00:00Z", produtoId: "pao", tipo: "consumo_producao", ordemNumero: 7, entrada: -2, saldoAnterior: 30, saldoPosterior: 28, conferente: "Produção" },
        { id: "m3", em: "2026-12-16T10:00:00Z", produtoId: "coca", tipo: "saida_abastecimento", producaoPedidoNumero: 3, entrada: -1, saldoAnterior: 18, saldoPosterior: 17, conferente: "Produção" }
      ]
    };
    expect(CE.extratoDoDocumento(doc, {}, CE.dataLonga).map((m) => m.id)).toEqual(["m3", "m2", "m1"]);
    expect(CE.extratoDoDocumento(doc, { produtoId: "coca", ate: "2026-12-15" }, CE.dataLonga).map((m) => [m.id, m.origem])).toEqual([["m1", "pedido nº 41"]]);
    expect(CE.extratoDoDocumento(doc, { de: "2026-12-15", ate: "2026-12-15" }, CE.dataLonga)[0]?.origem).toBe("consumo da produção (ordem nº 7)");
  });
});
