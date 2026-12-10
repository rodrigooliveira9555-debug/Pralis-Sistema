import type { FastifyInstance } from "fastify";
import type { PainelDoDia, ProdutoDoEstoqueNoDia } from "@cicluz/shared";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { comSessao, criarApp, criarConta, entrar } from "./ajuda.ts";
import { criarFabricado } from "./fabricado.ts";

// Estoque de horário no dia a dia (P-76, 0045): entrada da produção, puxada da loja e sobra no fim da janela. Dados 100% fictícios.
let app: FastifyInstance;

beforeAll(async () => {
  app = await criarApp();
});

afterAll(async () => {
  await app.close();
  const { pool } = await import("../../api/src/banco/conexao.ts");
  await pool.end();
});

const GRUPOS = {
  mercadorias: [
    { id: "g10", name: "FAB. PRÓPRIA PROD FINAL", papelProducao: "final", active: true, icon: 0, children: [] },
    { id: "g11", name: "FAB. PRÓPRIA PROD BASE", papelProducao: "base", active: true, icon: 0, children: [] }
  ],
  despesas: [], vendas: [], retiradas: [], "tipos-venda": [], bandeiras: [], operadoras: []
};
const DIA = "2026-12-08";

/** Empresa com o forno, a assadeira (30 pães), os estoques Pães 1 (6h–9h, sobra para o próximo) e Pães 2 (9h–12h) e o pão ligado aos dois. */
async function padaria(sobraPaes2: "perda" | "proximo" = "perda") {
  const admin = await criarConta("administrador");
  const { cookie } = await entrar(app, admin.email, admin.senha);
  const chamar = (method: "GET" | "POST" | "PUT", url: string, payload?: unknown) =>
    app.inject({ method, url: "/api" + url, headers: comSessao(cookie), ...(payload === undefined ? {} : { payload: payload as object }) });
  await chamar("POST", "/documentos/importacao", { itens: [{ chave: "cicluz-financial-hierarchy-v1", valor: JSON.stringify(GRUPOS) }] });
  const assa = (await chamar("POST", "/patrimonio/tipos-processo", { nome: "Assa" })).json().data;
  const bem = (id: string, extra: Record<string, unknown>) =>
    chamar("POST", "/patrimonio/bens", { id, numero: null, nome: id, categoria: "MAC", situacao: "ativo", localId: null, processoIds: [], utensilioIds: [], dados: {}, ...extra });
  await bem("bem-assadeira", { categoria: "UTS", nome: "ASSADEIRA 58X68" });
  await bem("bem-forno", { nome: "FORNO", processoIds: [assa.id], utensilioIds: ["bem-assadeira"], dados: { usadoNaProducao: true, energia: "gas", consumoGas: { valor: 1, unidade: "kg/h" }, ciclos: [{ tipo: "discreto", unidade: "UTS", utensilioId: "bem-assadeira", maximo: 4 }] } });
  const estoque = (nome: string, janelaInicio: string, janelaFim: string, regraSobra: string) =>
    chamar("POST", "/estoques-horario", { nome, janelaInicio, janelaFim, forma: "manual", regraSobra, ativo: true }).then((r) => r.json().data);
  const paes1 = await estoque("Pães 1", "06:00", "09:00", "proximo");
  const paes2 = await estoque("Pães 2", "09:00", "12:00", sobraPaes2);
  const pao = (await criarFabricado(chamar, {
    nome: "Pão de sal", papel: "final", processoId: assa.id, equipamentoId: "bem-forno", utensilios: [{ utensilioId: "bem-assadeira", quantidade: 30 }],
    minimo: 30, utensilioPadraoId: "bem-assadeira", multiplo: true, modelo: "estoque_horario",
    estoquesHorario: [{ estoqueId: paes1.id, quantidadePadrao: null, horarioLimite: null }, { estoqueId: paes2.id, quantidadePadrao: null, horarioLimite: null }]
  })).r.json().data;
  const painel = async (): Promise<PainelDoDia> => (await chamar("GET", `/estoques-horario/dia?data=${DIA}`)).json().data;
  const doPao = (p: PainelDoDia, estoqueId: string): ProdutoDoEstoqueNoDia =>
    p.estoques.find((e) => e.estoqueId === estoqueId)!.produtos.find((x) => x.produtoId === pao.id)!;
  return { chamar, paes1, paes2, pao, painel, doPao };
}

describe("estoque de horário no dia a dia (P-76)", () => {
  it("o pedido abastecido entra uma vez só; a loja puxa até o saldo; o painel diz o utensílio e o próximo estoque", async () => {
    const { chamar, paes1, paes2, pao, painel, doPao } = await padaria();
    const entrada = { data: DIA, estoqueId: paes1.id, produtoId: pao.id, quantidade: 60, origemId: "pp-1" };
    expect((await chamar("POST", "/estoques-horario/dia/entrada", entrada)).json().data).toEqual({ entrou: true });
    expect((await chamar("POST", "/estoques-horario/dia/entrada", entrada)).json().data).toEqual({ entrou: false });
    let p = doPao(await painel(), paes1.id);
    expect([p.entrou, p.saldo, p.utensilio, p.proximo]).toEqual([60, 60, { nome: "ASSADEIRA 58X68", quantidade: 30 }, { estoqueId: paes2.id, nome: "Pães 2" }]);
    const puxou = await chamar("POST", "/estoques-horario/dia/puxar", { data: DIA, estoqueId: paes1.id, produtoId: pao.id, quantidade: 30 });
    expect(puxou.statusCode).toBe(200);
    p = doPao(puxou.json().data, paes1.id);
    expect([p.puxado, p.saldo]).toEqual([30, 30]);
    const demais = await chamar("POST", "/estoques-horario/dia/puxar", { data: DIA, estoqueId: paes1.id, produtoId: pao.id, quantidade: 40 });
    expect([demais.statusCode, demais.json().title]).toEqual([400, "Só há 30 no estoque Pães 1."]);
  });

  it("fim da janela: a contagem vale, a sobra passa para o próximo, a janela fecha uma vez só; sem próximo, quem lança escolhe", async () => {
    const { chamar, paes1, paes2, pao, painel, doPao } = await padaria("proximo");
    await chamar("POST", "/estoques-horario/dia/entrada", { data: DIA, estoqueId: paes1.id, produtoId: pao.id, quantidade: 60, origemId: "pp-1" });
    await chamar("POST", "/estoques-horario/dia/puxar", { data: DIA, estoqueId: paes1.id, produtoId: pao.id, quantidade: 30 });
    // Sem a contagem de quem tem saldo, não fecha.
    const semContagem = await chamar("POST", "/estoques-horario/dia/fechar", { data: DIA, estoqueId: paes1.id, sobras: [] });
    expect([semContagem.statusCode, semContagem.json().title]).toEqual([400, "Informe a sobra de: PÃO DE SAL."]);
    // Contou 25 (o sistema dizia 30): a diferença fica registrada e os 25 vão para Pães 2.
    const fechou = await chamar("POST", "/estoques-horario/dia/fechar", { data: DIA, estoqueId: paes1.id, sobras: [{ produtoId: pao.id, contado: 25 }] });
    expect(fechou.statusCode).toBe(200);
    const depois = fechou.json().data;
    expect([doPao(depois, paes1.id).saldo, doPao(depois, paes2.id).saldo, doPao(depois, paes2.id).entrou]).toEqual([0, 25, 25]);
    expect(depois.estoques.find((e: { estoqueId: string }) => e.estoqueId === paes1.id).fechado).not.toBeNull();
    // Fechada: não fecha de novo nem puxa mais dela.
    expect((await chamar("POST", "/estoques-horario/dia/fechar", { data: DIA, estoqueId: paes1.id, sobras: [] })).json().code).toBe("JANELA_FECHADA");
    expect((await chamar("POST", "/estoques-horario/dia/puxar", { data: DIA, estoqueId: paes1.id, produtoId: pao.id, quantidade: 1 })).json().code).toBe("JANELA_FECHADA");
    // Pães 2 também passa para o próximo, mas não há próximo hoje: o sistema não decide sozinho.
    const sem = await chamar("POST", "/estoques-horario/dia/fechar", { data: DIA, estoqueId: paes2.id, sobras: [{ produtoId: pao.id, contado: 25 }] });
    expect([sem.statusCode, sem.json().title]).toEqual([400, "Não há próximo estoque hoje para PÃO DE SAL: escolha reaproveitamento ou perda."]);
    const reaproveitou = await chamar("POST", "/estoques-horario/dia/fechar", { data: DIA, estoqueId: paes2.id, sobras: [{ produtoId: pao.id, contado: 25, semProximo: "reaproveitamento" }] });
    expect([reaproveitou.statusCode, doPao(reaproveitou.json().data, paes2.id).saldo]).toEqual([200, 0]);
    expect(doPao(await painel(), paes2.id).proximo).toBeNull();
  });

  it("outro dia começa zerado; dia em formato errado é recusado", async () => {
    const { chamar, paes1, pao } = await padaria();
    await chamar("POST", "/estoques-horario/dia/entrada", { data: DIA, estoqueId: paes1.id, produtoId: pao.id, quantidade: 60, origemId: "pp-1" });
    const outro = (await chamar("GET", "/estoques-horario/dia?data=2026-12-09")).json().data;
    expect(outro.estoques.find((e: { estoqueId: string }) => e.estoqueId === paes1.id).produtos[0].saldo).toBe(0);
    expect((await chamar("GET", "/estoques-horario/dia?data=08/12/2026")).statusCode).toBe(400);
  });
});
