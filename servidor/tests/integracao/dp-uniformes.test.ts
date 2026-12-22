import { randomBytes } from "node:crypto";
import { type Uniformes as U } from "@cicluz/shared";
import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type * as Conexao from "../../api/src/banco/conexao.ts";
import { comSessao, criarApp, criarConta, entrar } from "./ajuda.ts";

// Uniformes no servidor (DP bloco 07a, migration 0041): peça (estoque inicial, custo, venda), lançamentos, compras e o vínculo cargo ×
// peça gravam com versão; o saldo é conferido com as regras da tela (nunca negativo, devolução nunca acima do retirado); lançamento e
// compra só se cancelam; ler é de quem vê pessoas, gravar de quem edita; só a própria empresa; a transferência do aparelho é do
// administrador e não repete o que já existe; tudo na auditoria. Dados fictícios.
process.env["DADOS_PESSOAIS_CHAVE"] = randomBytes(32).toString("base64");

let app: FastifyInstance;
let pool: typeof Conexao.pool;
let empresaId = "";
let admin: string;
let leitor: string;
let semAcesso: string;
let outraEmpresa: string;
let ana = "";

function cpfDe(base: string) {
  const d = base.split("").map(Number);
  const dv = (n: number) => {
    let s = 0;
    for (let i = 0; i < n; i++) s += d[i]! * (n + 1 - i);
    const r = (s * 10) % 11;
    return r === 10 ? 0 : r;
  };
  d.push(dv(9));
  d.push(dv(10));
  return d.join("");
}

const arvore = {
  tree: [
    {
      id: "a1",
      name: "Operação",
      children: [
        { id: "s1", name: "Loja", postos: [{ id: "pt-loja", cargoId: "ref:0", horarioId: "", contratacao: "clt", pagamento: "mensalista", vagas: 3 }], children: [] }
      ]
    }
  ],
  history: []
};

async function comCargo(empresaNome: string, permissoes: string[]) {
  const c = await criarConta("usuario", empresaNome);
  await pool.query(`UPDATE perfis_usuarios SET acessos_configurados_em = now() WHERE usuario_id = $1`, [c.usuarioId]);
  const { rows } = await pool.query<{ id: string }>(`INSERT INTO cargos_acesso (empresa_id, nome) VALUES ($1, $2) RETURNING id`, [
    empresaId,
    "Cargo " + (permissoes.join(" ") || "vazio")
  ]);
  for (const p of permissoes) await pool.query(`INSERT INTO cargos_acesso_permissoes (cargo_id, permissao) VALUES ($1, $2)`, [rows[0]!.id, p]);
  await pool.query(`INSERT INTO usuarios_cargos_acesso (usuario_id, cargo_id) VALUES ($1, $2)`, [c.usuarioId, rows[0]!.id]);
  return (await entrar(app, c.email, c.senha)).cookie;
}

type Resposta = U.GravacaoResposta & Partial<U.ImportacaoResposta> & { id?: string };
const pedir = async (cookie: string, method: "GET" | "POST" | "PUT", url: string, payload?: unknown) => {
  const r = await app.inject({ method, url, headers: comSessao(cookie), ...(payload ? { payload } : {}) });
  return { status: r.statusCode, corpo: r.json<{ data: Resposta; code?: string }>() };
};
const codigo = (r: { status: number; corpo: { code?: string } }) => [r.status, r.corpo.code];
const BASE = "/api/dp/uniformes";
const entrega = (quantidade: number, extra: Partial<U.MovimentoEnvio> = {}) => ({
  tipo: "entregue",
  data: "2026-12-07",
  colaboradorId: ana,
  devolucaoDe: null,
  itens: [{ pecaId: "uni-05", quantidade, valorUnitarioCentavos: null }],
  versao: null,
  ...extra
});

beforeAll(async () => {
  app = await criarApp();
  ({ pool } = await import("../../api/src/banco/conexao.ts"));
  const a = await criarConta("administrador");
  empresaId = a.empresaId;
  admin = (await entrar(app, a.email, a.senha)).cookie;
  const importacao = await app.inject({
    method: "POST",
    url: "/api/documentos/importacao",
    headers: comSessao(admin),
    payload: {
      itens: [
        { chave: "cicluz-location-tree-v1", valor: JSON.stringify(arvore) },
        { chave: "cicluz-cargos-referencia-v1", valor: "{}" },
        { chave: "cicluz-cargos-v1", valor: JSON.stringify([{ id: "cg-chap", nome: "CHAPEIRO FICTÍCIO", cbo: "5135-05" }]) },
        { chave: "cicluz-uniformes-tipos-v1", valor: JSON.stringify({ version: 1, tipos: [{ id: "uni-05", name: "CAMISA M FICTÍCIA" }] }) }
      ]
    }
  });
  expect(importacao.statusCode).toBe(201);
  leitor = await comCargo(a.empresaNome, ["pessoas_visualizar"]);
  semAcesso = await comCargo(a.empresaNome, []);
  const o = await criarConta("administrador");
  outraEmpresa = (await entrar(app, o.email, o.senha)).cookie;
  const r = await pedir(admin, "POST", "/api/dp/colaboradores", {
    nome: "Ana Uniforme Fictícia",
    cpf: cpfDe("741852963"),
    whatsapp: "(32) 99999-0001",
    email: "",
    nascimento: "1990-04-10",
    turno: "Manhã",
    postoId: "pt-loja"
  });
  expect(r.status).toBe(201);
  ana = r.corpo.data.id!;
  // Colaboradora já admitida: candidato sem período de teste não recebe uniforme (07/12/2026, ver dp-uniformes-cargo.test.ts).
  await pool.query(`UPDATE colaboradores SET situacao = 'ativo' WHERE id = $1`, [ana]);
});

afterAll(async () => {
  await app.close();
  await pool.end();
});

describe("uniformes no servidor", () => {
  let entregaId = "";
  let devolucaoId = "";

  it("começa vazio; ler é de quem vê pessoas, gravar de quem edita", async () => {
    const r = await pedir(admin, "GET", BASE);
    expect(r.status).toBe(200);
    expect(r.corpo.data).toMatchObject({ podeEditar: true, pecas: [], cargos: [], movimentos: [], compras: [] });
    expect((await pedir(leitor, "GET", BASE)).corpo.data.podeEditar).toBe(false);
    expect((await pedir(leitor, "POST", BASE + "/movimentos", entrega(1))).status).toBe(403);
    expect(codigo(await pedir(semAcesso, "GET", BASE))).toEqual([403, "UNIFORMES_SEM_ACESSO"]);
  });

  it("peça grava estoque inicial, custo e venda com versão", async () => {
    const r = await pedir(admin, "PUT", BASE + "/pecas/uni-05", { estoqueInicial: 5, custoCentavos: 1250, vendaCentavos: 3990, versao: null });
    expect(r.status).toBe(200);
    expect(r.corpo.data.pecas).toEqual([
      { pecaId: "uni-05", estoqueInicial: 5, custoCentavos: 1250, vendaCentavos: 3990, caNumero: null, caValidade: null, estoqueMinimo: null, versao: 1 }
    ]);
    expect(codigo(await pedir(admin, "PUT", BASE + "/pecas/uni-05", { estoqueInicial: 5, custoCentavos: null, vendaCentavos: null, versao: null }))).toEqual([
      409,
      "UNIFORMES_VERSAO"
    ]);
    expect((await pedir(admin, "PUT", BASE + "/pecas/camisa", { estoqueInicial: 1, custoCentavos: null, vendaCentavos: null, versao: null })).status).toBe(404);
  });

  it("peça grava o estoque mínimo (11/12/2026): vazio = sem mínimo, ausente mantém, negativo recusa", async () => {
    const peca = async () => (await pedir(admin, "GET", BASE)).corpo.data.pecas.find((p: { pecaId: string }) => p.pecaId === "uni-09");
    const base = { estoqueInicial: 4, custoCentavos: null, vendaCentavos: null };
    expect((await pedir(admin, "PUT", BASE + "/pecas/uni-09", { ...base, estoqueMinimo: 2, versao: null })).status).toBe(200);
    expect(await peca()).toMatchObject({ estoqueInicial: 4, estoqueMinimo: 2, versao: 1 });
    // Tela antiga em cache (sem o campo): o mínimo gravado fica.
    expect((await pedir(admin, "PUT", BASE + "/pecas/uni-09", { ...base, estoqueInicial: 5, versao: 1 })).status).toBe(200);
    expect(await peca()).toMatchObject({ estoqueInicial: 5, estoqueMinimo: 2, versao: 2 });
    expect((await pedir(admin, "PUT", BASE + "/pecas/uni-09", { ...base, estoqueMinimo: -1, versao: 2 })).status).toBe(400);
    expect((await pedir(admin, "PUT", BASE + "/pecas/uni-09", { ...base, estoqueMinimo: 1.5, versao: 2 })).status).toBe(400);
    // null apaga: sem mínimo, sem aviso.
    expect((await pedir(admin, "PUT", BASE + "/pecas/uni-09", { ...base, estoqueMinimo: null, versao: 2 })).status).toBe(200);
    expect(await peca()).toMatchObject({ estoqueMinimo: null, versao: 3 });
  });

  it("entrega grava com o nome e o cargo da pessoa; saldo insuficiente e pessoa inexistente são recusados", async () => {
    const r = await pedir(admin, "POST", BASE + "/movimentos", entrega(3));
    expect(r.status).toBe(201);
    entregaId = r.corpo.data.id!;
    const m = r.corpo.data.movimentos.find((x) => x.id === entregaId)!;
    expect(m).toMatchObject({ tipo: "entregue", colaboradorId: ana, colaboradorNome: "Ana Uniforme Fictícia", situacao: "ativo", versao: 1 });
    expect(typeof m.cargoNome).toBe("string");
    const semSaldo = await pedir(admin, "POST", BASE + "/movimentos", entrega(3));
    expect(codigo(semSaldo)).toEqual([409, "UNIFORMES_SALDO"]);
    expect((semSaldo.corpo as unknown as { title: string }).title).toContain("CAMISA M FICTÍCIA");
    expect(codigo(await pedir(admin, "POST", BASE + "/movimentos", entrega(1, { colaboradorId: "nao-existe" })))).toEqual([404, "COLABORADOR_NAO_ENCONTRADO"]);
    expect((await pedir(admin, "POST", BASE + "/movimentos", entrega(1, { tipo: "vendido" }))).status).toBe(400);
  });

  it("corrigir confere a versão e marca corrigido", async () => {
    const r = await pedir(admin, "PUT", `${BASE}/movimentos/${entregaId}`, entrega(2, { versao: 1 }));
    expect(r.status).toBe(200);
    expect(r.corpo.data.movimentos.find((x) => x.id === entregaId)).toMatchObject({ situacao: "corrigido", versao: 2, itens: [{ pecaId: "uni-05", quantidade: 2, valorUnitarioCentavos: null }] });
    expect(codigo(await pedir(admin, "PUT", `${BASE}/movimentos/${entregaId}`, entrega(1, { versao: 1 })))).toEqual([409, "UNIFORMES_VERSAO"]);
  });

  it("devolução não passa do retirado; a retirada com devolução não se cancela; estoque inicial não deixa o saldo negativo", async () => {
    const devolver = (quantidade: number) =>
      entrega(quantidade, {
        tipo: "devolvido",
        devolucaoDe: entregaId,
        itens: [{ pecaId: "uni-05", quantidade, valorUnitarioCentavos: null, estado: "usado", destino: "estoque", motivo: null, contestacao: null }]
      });
    expect(codigo(await pedir(admin, "POST", BASE + "/movimentos", devolver(3)))).toEqual([409, "UNIFORMES_SALDO"]);
    const r = await pedir(admin, "POST", BASE + "/movimentos", devolver(1));
    expect(r.status).toBe(201);
    devolucaoId = r.corpo.data.id!;
    expect(codigo(await pedir(admin, "POST", `${BASE}/movimentos/${entregaId}/cancelar`, { versao: 2 }))).toEqual([409, "UNIFORMES_SALDO"]);
    // Saldo: 5 − 2 + 1 = 4. Estoque inicial 0 deixaria −1.
    expect(codigo(await pedir(admin, "PUT", BASE + "/pecas/uni-05", { estoqueInicial: 0, custoCentavos: 1250, vendaCentavos: 3990, versao: 1 }))).toEqual([
      409,
      "UNIFORMES_SALDO"
    ]);
  });

  it("cancelar mantém o registro como cancelado e libera o saldo", async () => {
    const r = await pedir(admin, "POST", `${BASE}/movimentos/${devolucaoId}/cancelar`, { versao: 1 });
    expect(r.status).toBe(200);
    expect(r.corpo.data.movimentos.find((x) => x.id === devolucaoId)).toMatchObject({ situacao: "cancelado", versao: 2 });
    expect((await pedir(admin, "POST", `${BASE}/movimentos/${entregaId}/cancelar`, { versao: 2 })).status).toBe(200);
    expect((await pedir(admin, "GET", BASE)).corpo.data.movimentos.map((m) => m.situacao).sort()).toEqual(["cancelado", "cancelado"]);
  });

  it("compra entra no saldo e só se cancela", async () => {
    const r = await pedir(admin, "POST", BASE + "/compras", {
      data: "2026-12-07",
      fornecedorId: "f1",
      fornecedorNome: "Fornecedor Fictício",
      whatsapp: "32999990001",
      itens: [{ pecaId: "uni-05", quantidade: 4, valorUnitarioCentavos: 2500 }],
      versao: null
    });
    expect(r.status).toBe(201);
    const compraId = r.corpo.data.id!;
    expect((await pedir(admin, "POST", BASE + "/movimentos", entrega(9))).status).toBe(201);
    expect(codigo(await pedir(admin, "POST", `${BASE}/compras/${compraId}/cancelar`, { versao: 1 }))).toEqual([409, "UNIFORMES_SALDO"]);
  });

  it("vínculo cargo × peça grava com versão, de 1 a 3, só para cargo cadastrado", async () => {
    const cargo = (itens: { pecaId: string; quantidade: number }[], versao: number | null, cargoChave = "ref:0") => ({
      cargos: [{ cargoChave, cargoNome: "FAXINEIRO", itens, versao }]
    });
    const r = await pedir(admin, "PUT", BASE + "/cargos", cargo([{ pecaId: "uni-05", quantidade: 2 }], null));
    expect(r.status).toBe(200);
    expect(r.corpo.data.cargos[0]).toMatchObject({ cargoChave: "ref:0", itens: [{ pecaId: "uni-05", quantidade: 2 }], versao: 1 });
    expect(codigo(await pedir(admin, "PUT", BASE + "/cargos", cargo([], null)))).toEqual([409, "UNIFORMES_VERSAO"]);
    expect((await pedir(admin, "PUT", BASE + "/cargos", cargo([{ pecaId: "uni-05", quantidade: 4 }], 1))).status).toBe(400);
    expect(codigo(await pedir(admin, "PUT", BASE + "/cargos", cargo([], null, "ref:9999")))).toEqual([404, "UNIFORMES_NAO_ENCONTRADO"]);
    const vazio = await pedir(admin, "PUT", BASE + "/cargos", cargo([], 1));
    expect(vazio.corpo.data.cargos[0]).toMatchObject({ itens: [], versao: 2 });
  });

  it("o cargo cadastrado, sem kit, recebe o vínculo pela chave do site; o que não existe é recusado pelo nome", async () => {
    const cargo = (nome: string) => ({
      cargos: [{ cargoChave: "custom:" + JSON.stringify([nome, "5135-05"]), cargoNome: nome, itens: [{ pecaId: "uni-05", quantidade: 1 }], versao: null }]
    });
    const r = await pedir(admin, "PUT", BASE + "/cargos", cargo("Chapeiro Fictício"));
    expect(r.status).toBe(200);
    expect(r.corpo.data.cargos.find((c) => c.cargoChave.startsWith("custom:"))).toMatchObject({ cargoNome: "CHAPEIRO FICTÍCIO", versao: 1 });
    expect(codigo(await pedir(admin, "PUT", BASE + "/cargos", cargo("Inventado")))).toEqual([404, "UNIFORMES_NAO_ENCONTRADO"]);
  });

  it("outra empresa não vê nem mexe", async () => {
    expect((await pedir(outraEmpresa, "GET", BASE)).corpo.data.movimentos).toEqual([]);
    expect(codigo(await pedir(outraEmpresa, "POST", `${BASE}/movimentos/${entregaId}/cancelar`, { versao: 3 }))).toEqual([404, "UNIFORMES_NAO_ENCONTRADO"]);
  });

  it("transferência do aparelho: só o administrador, pessoa desconhecida fica pelo nome, não repete o que já existe", async () => {
    const corpo = {
      movimentos: [
        {
          id: "antigo-1",
          tipo: "entregue",
          data: "2026-11-04",
          colaboradorId: "demo-colab-01",
          colaboradorNome: "Pessoa Antiga Fictícia",
          cargoNome: "BALCONISTA",
          devolucaoDe: null,
          situacao: "ativo",
          itens: [{ pecaId: "uni-01", quantidade: 1, valorUnitarioCentavos: null }]
        }
      ],
      compras: [],
      pecas: [
        { pecaId: "uni-01", estoqueInicial: 3, vendaCentavos: null },
        { pecaId: "uni-05", estoqueInicial: 99, vendaCentavos: null }
      ],
      cargos: []
    };
    expect(codigo(await pedir(leitor, "POST", BASE + "/importacao", corpo))).toEqual([403, "UNIFORMES_SEM_ACESSO"]);
    const r = await pedir(admin, "POST", BASE + "/importacao", corpo);
    expect(r.status).toBe(200);
    expect(r.corpo.data).toMatchObject({ recebidos: { movimentos: 1, compras: 0, pecas: 1, cargos: 0 }, jaExistiam: 1, semColaborador: 1 });
    expect(r.corpo.data.movimentos.find((m) => m.id === "antigo-1")).toMatchObject({ colaboradorId: null, colaboradorNome: "Pessoa Antiga Fictícia" });
    expect(r.corpo.data.pecas.find((p) => p.pecaId === "uni-05")!.estoqueInicial).toBe(5);
    const deNovo = await pedir(admin, "POST", BASE + "/importacao", corpo);
    expect(deNovo.corpo.data).toMatchObject({ recebidos: { movimentos: 0, compras: 0, pecas: 0, cargos: 0 }, jaExistiam: 3 });
  });

  it("cada gravação fica na auditoria", async () => {
    const { rows } = await pool.query<{ acao: string }>(
      `SELECT acao FROM auditoria WHERE empresa_id = $1 AND entidade = 'uniforme_movimento' AND entidade_id = $2 ORDER BY id`,
      [empresaId, entregaId]
    );
    expect(rows.map((r) => r.acao)).toEqual(["criou", "alterou", "desativou"]);
    const { rows: outras } = await pool.query<{ entidade: string }>(
      `SELECT DISTINCT entidade FROM auditoria WHERE empresa_id = $1 AND entidade LIKE 'uniforme%' ORDER BY entidade`,
      [empresaId]
    );
    expect(outras.map((r) => r.entidade)).toEqual(["uniforme_cargo", "uniforme_compra", "uniforme_movimento", "uniforme_peca", "uniformes"]);
  });
});
