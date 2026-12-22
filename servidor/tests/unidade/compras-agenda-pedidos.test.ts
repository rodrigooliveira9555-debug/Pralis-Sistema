import { describe, expect, it } from "vitest";
import { AgendaPedidos as AP, ContagemEstoque as CE } from "@cicluz/shared";

// MER - Agenda de Pedidos (migração para React, entrega 14): as regras que saíram de dist/compras/servico.js (Agendamento de pedidos) e
// telas-pedido.js, com os casos do site antigo. Dados fictícios.
let n = 0;
const ajuda = { agoraIso: "2026-12-21T12:00:00.000Z", hoje: "2026-12-21", novoId: (p: string) => p + "-" + ++n };
const prod = (id: string, x: Record<string, unknown> = {}) =>
  CE.produtoDoEstoque(
    { id, descricao: id.toUpperCase(), unidade: "UN", status: "ativo", liberadoCompra: true, grupoId: "g3", subgrupoId: "g3s0", ...x },
    { saldo: x["saldo"] ?? 0, vendas3m: x["vendas3m"] ?? 0 }
  );
const refri = prod("refri", { descricao: "REFRIGERANTE COLA 2 LT", codigoInterno: "R-10", setorEstoque: "BEBIDAS", localVenda1: "Geladeira", vendas3m: 100 });
const agua = prod("agua", { descricao: "ÁGUA MINERAL", codigoBarras: "7890000000000", setorEstoque: "Bebidas" });
const bloqueado = prod("bloq", { liberadoCompra: false });
const inativo = prod("inat", { status: "inativo" });
const pao = prod("pao", { grupoId: "g1", subgrupoId: "", localVenda1: "Balcão" });
const PRODUTOS = [refri, agua, bloqueado, inativo, pao];
const produto = (id: string) => PRODUTOS.find((p) => p.id === id);
const entrada = (x: Partial<AP.AgendaPedidoEdicao> = {}): AP.AgendaPedidoEdicao => ({
  grupoId: "g3",
  subgrupoId: "g3s0",
  produtoIds: ["refri", "agua"],
  inicio: "2026-12-22",
  hora: "08:00",
  regra: { tipo: "diaria" },
  termino: { tipo: "nunca" },
  responsavelId: "conta-ana",
  prazoHoras: 24,
  recebimentoInicio: "",
  recebimentoFim: "",
  margemPct: 10,
  ...x
});
function criada(x: Partial<AP.AgendaPedidoEdicao> = {}, doc: Record<string, unknown> = { agendas: [], ocorrencias: [], solicitacoes: [] }) {
  const r = AP.salvarAgendaNoDocumento(doc, entrada(x), null, produto, ajuda);
  if (!r.ok) throw new Error(r.erro);
  return { doc: r.doc, id: r.valor.id };
}

describe("validar o agendamento: as recusas da tela antiga, na mesma ordem", () => {
  it.each([
    [{ grupoId: "" }, "Escolha o grupo."],
    [{ produtoIds: [] }, "Marque ao menos um produto na lista."],
    [{ hora: "" }, "Informe a data e a hora do primeiro pedido."],
    [{ responsavelId: "" }, "Escolha o responsável por executar."],
    [{ prazoHoras: 0 }, "O tempo de resposta deve ficar entre 1 e 720 horas."],
    [{ prazoHoras: 721 }, "O tempo de resposta deve ficar entre 1 e 720 horas."],
    [{ recebimentoInicio: "07:00" }, "Preencha os dois horários de recebimento ou nenhum."],
    [{ recebimentoInicio: "11:00", recebimentoFim: "07:00" }, "O fim do recebimento deve ser depois do início."],
    [{ termino: { tipo: "data", data: "2026-12-01" } }, "O término não pode ser antes do início."],
    [{ produtoIds: ["agua", "agua"] }, "Um produto aparece duas vezes."],
    [{ produtoIds: ["bloq"] }, "Produto não liberado para compra: BLOQ"],
    [{ produtoIds: ["inat"] }, "Produto não liberado para compra: INAT"],
    [{ produtoIds: ["sumiu"] }, "Produto não liberado para compra: sumiu"]
  ] as const)("%j → %s", (x, mensagem) => {
    expect(AP.validarAgenda(entrada(x as Partial<AP.AgendaPedidoEdicao>), produto)?.erro).toBe(mensagem);
  });
  it("em ordem, nada a dizer; a data do primeiro pedido não fica no passado", () => {
    expect(AP.validarAgenda(entrada({ recebimentoInicio: "07:00", recebimentoFim: "11:00" }), produto)).toBeNull();
    const r = AP.salvarAgendaNoDocumento({}, entrada({ inicio: "2026-12-20" }), null, produto, ajuda);
    expect(r).toEqual({ ok: false, erro: "A data do primeiro pedido não pode estar no passado.", campo: "inicio" });
  });
});

describe("salvar, editar e mudar datas no documento", () => {
  it("cria com o formato de sempre e sem mexer no resto do documento", () => {
    const { doc, id } = criada({}, { agendas: [], pedidos: [{ id: "ped-1" }] });
    expect(doc["pedidos"]).toEqual([{ id: "ped-1" }]);
    expect(AP.agendasDoDocumento(doc)).toEqual([
      expect.objectContaining({ id, status: "ativa", grupoId: "g3", produtoIds: ["refri", "agua"], inicio: "2026-12-22", excecoes: {}, criadaEm: ajuda.agoraIso })
    ]);
  });
  it("editar sem 'a partir de' (ou até o início) muda a série inteira; com data depois, divide a série", () => {
    const { doc, id } = criada();
    const mesma = AP.salvarAgendaNoDocumento(doc, entrada({ hora: "09:00" }), id, produto, { ...ajuda, hoje: "2026-12-21" });
    expect(mesma.ok && AP.agendasDoDocumento(mesma.doc).map((a) => [a.id, a.hora])).toEqual([[id, "09:00"]]);
    const dividida = AP.salvarAgendaNoDocumento(doc, entrada({ hora: "10:00", aPartirDe: "2026-12-25" }), id, produto, ajuda);
    if (!dividida.ok) throw new Error(dividida.erro);
    expect(AP.agendasDoDocumento(dividida.doc).map((a) => [a.id, a.inicio, a.hora, a.termino, a.serieAnteriorId ?? ""])).toEqual([
      [id, "2026-12-22", "08:00", { tipo: "data", data: "2026-12-24" }, ""],
      [dividida.valor.id, "2026-12-25", "10:00", { tipo: "nunca" }, id]
    ]);
    expect(AP.salvarAgendaNoDocumento(doc, entrada(), "nao-existe", produto, ajuda)).toMatchObject({ ok: false, erro: "Este agendamento não existe mais." });
  });
  it("mover e excluir uma data; encerrar a série", () => {
    const { doc, id } = criada();
    const movida = AP.moverDataNoDocumento(doc, id, "2026-12-23", "2026-12-23", "10:30");
    if (!movida.ok) throw new Error(movida.erro);
    const cancelada = AP.cancelarDataNoDocumento(movida.doc, id, "2026-12-24");
    if (!cancelada.ok) throw new Error(cancelada.erro);
    const agora = { data: "2026-12-21", hora: "12:00" };
    const [a] = AP.agendasDoDocumento(cancelada.doc);
    expect(AP.proximasDatas(a!, [], agora, 3).map((o) => [o.data, o.hora, o.movida])).toEqual([
      ["2026-12-22", "08:00", false],
      ["2026-12-23", "10:30", true],
      ["2026-12-25", "08:00", false]
    ]);
    const encerrada = AP.encerrarAgendaNoDocumento(cancelada.doc, id);
    expect(encerrada.ok && AP.agendasDoDocumento(encerrada.doc)[0]!.status).toBe("encerrada");
    if (!encerrada.ok) return;
    expect(AP.encerrarAgendaNoDocumento(encerrada.doc, id)).toMatchObject({ ok: false });
    expect(AP.moverDataNoDocumento(doc, id, "2026-12-23", "", "")).toMatchObject({ ok: false, erro: "Informe a nova data e a nova hora." });
  });
});

describe("o agendador", () => {
  it("as datas que chegaram viram ocorrência + solicitação sem quantidade, uma vez só; a que virou pedido não muda", () => {
    const { doc, id } = criada();
    expect(AP.processarNoDocumento(doc, { data: "2026-12-22", hora: "07:59" }, ajuda).novos).toEqual([]);
    const r = AP.processarNoDocumento(doc, { data: "2026-12-23", hora: "08:00" }, ajuda);
    expect(r.novos.map((x) => [x.agendaId, x.data, x.hora, x.responsavelId])).toEqual([
      [id, "2026-12-22", "08:00", "conta-ana"],
      [id, "2026-12-23", "08:00", "conta-ana"]
    ]);
    const ocs = AP.ocorrenciasDoDocumento(r.doc);
    expect(ocs.map((o) => [o.previsto, o.situacao])).toEqual([
      ["2026-12-22", "aguardando_conferencia"],
      ["2026-12-23", "aguardando_conferencia"]
    ]);
    expect(r.doc["solicitacoes"]).toEqual(
      r.novos.map((x) => ({ id: x.solicitacaoId, origem: "agendamento", agendaId: id, grupoId: "g3", status: "rascunho", itens: [], criadaEm: ajuda.agoraIso, responsavelId: "conta-ana" }))
    );
    expect(AP.processarNoDocumento(r.doc, { data: "2026-12-23", hora: "09:00" }, ajuda).novos).toEqual([]);
    expect(AP.cancelarDataNoDocumento(r.doc, id, "2026-12-22")).toMatchObject({ ok: false, erro: "Esta data já virou pedido e não pode ser cancelada." });
    expect(AP.moverDataNoDocumento(r.doc, id, "2026-12-23", "2026-12-30", "08:00")).toMatchObject({ ok: false, erro: "Esta data já virou pedido." });
    // As próximas datas pulam as que já viraram pedido.
    expect(AP.proximasDatas(AP.agendasDoDocumento(r.doc)[0]!, ocs, { data: "2026-12-23", hora: "09:00" }, 2).map((o) => o.data)).toEqual(["2026-12-24", "2026-12-25"]);
  });
  it("'Gerar o pedido agora' cria a data escolhida antes da hora; a encerrada não gera; a data antiga com hora no previsto é a mesma", () => {
    const { doc, id } = criada();
    const r = AP.processarNoDocumento(doc, { data: "2026-12-21", hora: "12:00" }, ajuda, { agendaId: id, previsto: "2026-12-24" });
    expect(r.novos.map((x) => x.data)).toEqual(["2026-12-24"]);
    const comHora = { ...doc, ocorrencias: [{ id: "oc-velha", agendaId: id, previsto: "2026-12-22T08:00", data: "2026-12-22", hora: "08:00", situacao: "enviada", solicitacaoId: "s" }] };
    expect(AP.processarNoDocumento(comHora, { data: "2026-12-22", hora: "09:00" }, ajuda).novos).toEqual([]);
    const enc = AP.encerrarAgendaNoDocumento(doc, id);
    if (!enc.ok) throw new Error(enc.erro);
    expect(AP.processarNoDocumento(enc.doc, { data: "2026-12-30", hora: "09:00" }, ajuda).novos).toEqual([]);
  });
});

describe("a lista de produtos da tela", () => {
  it("só os liberados e ativos, pelo grupo, pelos filtros e pela busca sem acento, pelo nome ou pelo código", () => {
    const f = { grupoId: "g3", subgrupoId: "g3s0" };
    expect(AP.produtosListados(PRODUTOS, f).map((p) => p.id)).toEqual(["refri", "agua"]);
    expect(AP.produtosListados(PRODUTOS, { ...f, busca: "agua" }).map((p) => p.id)).toEqual(["agua"]);
    expect(AP.produtosListados(PRODUTOS, { ...f, busca: "r-10" }).map((p) => p.id)).toEqual(["refri"]);
    expect(AP.produtosListados(PRODUTOS, { ...f, busca: "78900" }).map((p) => p.id)).toEqual(["agua"]);
    expect(AP.produtosListados(PRODUTOS, { ...f, setor: "bebidas" }).map((p) => p.id)).toEqual(["refri", "agua"]);
    expect(AP.produtosListados(PRODUTOS, { ...f, localVenda: "geladeira" }).map((p) => p.id)).toEqual(["refri"]);
    expect(AP.produtosListados(PRODUTOS, {}).map((p) => p.id)).toEqual(["refri", "agua", "pao"]);
    expect(AP.bolinhasDosProdutos(PRODUTOS).get("refri")).toContain("vende");
  });
  it("o nome do grupo e do subgrupo pelo id", () => {
    const h = { mercadorias: [{ id: "g3", name: "BEBIDAS", children: [{ id: "g3s0", name: "REFRIGERANTES" }] }] };
    expect([AP.nomeDoGrupo(h, "g3"), AP.nomeDoGrupo(h, "g3", "g3s0"), AP.nomeDoGrupo(h, "x"), AP.nomeDoGrupo(null, "g3")]).toEqual(["BEBIDAS", "BEBIDAS › REFRIGERANTES", "", ""]);
  });
});
