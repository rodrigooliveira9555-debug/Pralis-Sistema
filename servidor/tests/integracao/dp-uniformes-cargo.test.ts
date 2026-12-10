import { randomBytes } from "node:crypto";
import { type Uniformes as U } from "@cicluz/shared";
import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type * as Conexao from "../../api/src/banco/conexao.ts";
import { comSessao, criarApp, criarConta, entrar } from "./ajuda.ts";

// Uniformes × cargo (DP bloco 07b, migration 0042): a entrega normal não passa do máximo do vínculo cargo × peça (tamanhos juntos,
// pelo nome do cadastro); acima disso só com o motivo e só o administrador; venda não trava; a data do termo assinado vai do dia da
// entrega até hoje, só na entrega; corrigir as peças pede termo novo; tudo na auditoria. Dados fictícios.
process.env["DADOS_PESSOAIS_CHAVE"] = randomBytes(32).toString("base64");

let app: FastifyInstance;
let pool: typeof Conexao.pool;
let empresaId = "";
let adminId = "";
let admin: string;
let editor: string;
let bia = "";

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
  tree: [{ id: "a1", name: "Operação", children: [{ id: "s1", name: "Loja", postos: [{ id: "pt-loja", cargoId: "ref:0", horarioId: "", contratacao: "clt", pagamento: "mensalista", vagas: 3 }], children: [] }] }],
  history: []
};
// Camisa em dois tamanhos (contam juntas), boné e calça (fora do vínculo).
const tipos = [
  { id: "uni-03", name: "LOJA - CAMISA P" },
  { id: "uni-04", name: "LOJA - CAMISA M" },
  { id: "uni-01", name: "LOJA - BONÉ UC" },
  { id: "uni-08", name: "LOJA - CALÇA M" }
];

type Resposta = U.GravacaoResposta & { id?: string };
const pedir = async (cookie: string, method: "GET" | "POST" | "PUT" | "DELETE", url: string, payload?: unknown) => {
  const r = await app.inject({ method, url, headers: comSessao(cookie), ...(payload ? { payload } : {}) });
  return { status: r.statusCode, corpo: r.json<{ data: Resposta; code?: string; title?: string }>() };
};
const codigo = (r: { status: number; corpo: { code?: string } }) => [r.status, r.corpo.code];
const BASE = "/api/dp/uniformes";
const lancar = (tipo: string, itens: [string, number][], extra: Partial<U.MovimentoEnvio> = {}) => ({
  tipo,
  data: "2026-12-07",
  colaboradorId: bia,
  devolucaoDe: null,
  itens: itens.map(([pecaId, quantidade]) => ({
    pecaId,
    quantidade,
    valorUnitarioCentavos: tipo === "vendido" ? 1500 : null,
    // Bloco 07c: a devolução sempre tem o estado da peça.
    ...(tipo === "devolvido" ? { estado: "usado" as const, destino: "estoque" as const } : {})
  })),
  excecaoMotivo: null,
  versao: null,
  ...extra
});

beforeAll(async () => {
  app = await criarApp();
  ({ pool } = await import("../../api/src/banco/conexao.ts"));
  const a = await criarConta("administrador");
  empresaId = a.empresaId;
  adminId = a.usuarioId;
  admin = (await entrar(app, a.email, a.senha)).cookie;
  const imp = await app.inject({
    method: "POST",
    url: "/api/documentos/importacao",
    headers: comSessao(admin),
    payload: {
      itens: [
        { chave: "cicluz-location-tree-v1", valor: JSON.stringify(arvore) },
        { chave: "cicluz-cargos-referencia-v1", valor: "{}" },
        { chave: "cicluz-uniformes-tipos-v1", valor: JSON.stringify({ version: 1, tipos }) }
      ]
    }
  });
  expect(imp.statusCode).toBe(201);
  // Quem edita pessoas, mas não é administrador.
  const c = await criarConta("usuario", a.empresaNome);
  await pool.query(`UPDATE perfis_usuarios SET acessos_configurados_em = now() WHERE usuario_id = $1`, [c.usuarioId]);
  const { rows } = await pool.query<{ id: string }>(`INSERT INTO cargos_acesso (empresa_id, nome) VALUES ($1, 'DP') RETURNING id`, [empresaId]);
  for (const p of ["pessoas_visualizar", "pessoas_editar"]) await pool.query(`INSERT INTO cargos_acesso_permissoes (cargo_id, permissao) VALUES ($1, $2)`, [rows[0]!.id, p]);
  await pool.query(`INSERT INTO usuarios_cargos_acesso (usuario_id, cargo_id) VALUES ($1, $2)`, [c.usuarioId, rows[0]!.id]);
  editor = (await entrar(app, c.email, c.senha)).cookie;
  const r = await pedir(admin, "POST", "/api/dp/colaboradores", {
    nome: "Bia Uniforme Fictícia",
    cpf: cpfDe("852963741"),
    whatsapp: "(32) 99999-0002",
    email: "",
    nascimento: "1992-04-10",
    turno: "Manhã",
    postoId: "pt-loja"
  });
  expect(r.status).toBe(201);
  bia = r.corpo.data.id!;
  await pool.query(`UPDATE colaboradores SET situacao = 'ativo' WHERE id = $1`, [bia]);
  for (const id of ["uni-01", "uni-03", "uni-04", "uni-08"])
    expect((await pedir(admin, "PUT", `${BASE}/pecas/${id}`, { estoqueInicial: 20, custoCentavos: null, vendaCentavos: 1500, versao: null })).status).toBe(200);
  // Cargo do posto (ref:0): camisa M até 2 e boné até 1.
  const v = await pedir(admin, "PUT", BASE + "/cargos", { cargos: [{ cargoChave: "ref:0", cargoNome: "FAXINEIRO", itens: [{ pecaId: "uni-04", quantidade: 2 }, { pecaId: "uni-01", quantidade: 1 }], versao: null }] });
  expect(v.status).toBe(200);
});

afterAll(async () => {
  await app.close();
  await pool.end();
});

describe("uniformes × cargo (07b)", () => {
  let entregaId = "";
  let excecaoId = "";

  it("a resposta diz quem autoriza exceção", async () => {
    expect((await pedir(admin, "GET", BASE)).corpo.data.podeAutorizarExcecao).toBe(true);
    expect((await pedir(editor, "GET", BASE)).corpo.data.podeAutorizarExcecao).toBe(false);
  });

  it("entrega até o máximo grava; os tamanhos da mesma peça contam juntos; acima trava com a mensagem", async () => {
    const r = await pedir(editor, "POST", BASE + "/movimentos", lancar("entregue", [["uni-04", 1], ["uni-03", 1]]));
    expect(r.status).toBe(201);
    entregaId = r.corpo.data.id!;
    expect(r.corpo.data.movimentos.find((m) => m.id === entregaId)).toMatchObject({ excecaoMotivo: null, termoAssinadoEm: null });
    const acima = await pedir(editor, "POST", BASE + "/movimentos", lancar("entregue", [["uni-03", 1]]));
    expect(codigo(acima)).toEqual([409, "UNIFORMES_LIMITE"]);
    expect(acima.corpo.title).toContain("Máximo 2 de LOJA - CAMISA para o cargo; já estão com o colaborador 2");
    const fora = await pedir(editor, "POST", BASE + "/movimentos", lancar("entregue", [["uni-08", 1]]));
    expect(codigo(fora)).toEqual([409, "UNIFORMES_LIMITE"]);
    expect(fora.corpo.title).toContain("LOJA - CALÇA não está no vínculo do cargo");
  });

  it("exceção: só o administrador, e só com o motivo; quem autorizou fica gravado", async () => {
    const motivo = "Camisa rasgou no forno";
    expect(codigo(await pedir(editor, "POST", BASE + "/movimentos", lancar("entregue", [["uni-03", 1]], { excecaoMotivo: motivo })))).toEqual([403, "UNIFORMES_EXCECAO"]);
    expect(codigo(await pedir(admin, "POST", BASE + "/movimentos", lancar("entregue", [["uni-03", 1]])))).toEqual([409, "UNIFORMES_LIMITE"]);
    expect((await pedir(admin, "POST", BASE + "/movimentos", lancar("entregue", [["uni-03", 1]], { excecaoMotivo: "curto" }))).status).toBe(400);
    const r = await pedir(admin, "POST", BASE + "/movimentos", lancar("entregue", [["uni-03", 1]], { excecaoMotivo: motivo }));
    expect(r.status).toBe(201);
    excecaoId = r.corpo.data.id!;
    expect(r.corpo.data.movimentos.find((m) => m.id === excecaoId)!.excecaoMotivo).toBe(motivo);
    const { rows } = await pool.query<{ excecao_por: string }>(`SELECT excecao_por FROM uniforme_movimentos WHERE empresa_id = $1 AND id = $2`, [empresaId, excecaoId]);
    expect(rows[0]!.excecao_por).toBe(adminId);
    // 0049: o banco recusa autorizador sem motivo (antes o NULL no char_length passava pelo CHECK da 0042).
    await expect(
      pool.query(`UPDATE uniforme_movimentos SET excecao_motivo = NULL WHERE empresa_id = $1 AND id = $2`, [empresaId, excecaoId])
    ).rejects.toThrow(/uniforme_movimentos_excecao_check/);
    // Dentro do máximo, o motivo enviado à toa não é guardado.
    const bone = await pedir(admin, "POST", BASE + "/movimentos", lancar("entregue", [["uni-01", 1]], { excecaoMotivo: motivo }));
    expect(bone.corpo.data.movimentos.find((m) => m.id === bone.corpo.data.id)!.excecaoMotivo).toBeNull();
    // Exceção só na entrega.
    expect((await pedir(admin, "POST", BASE + "/movimentos", lancar("vendido", [["uni-03", 1]], { excecaoMotivo: motivo }))).status).toBe(400);
  });

  it("venda não trava no máximo do cargo", async () => {
    expect((await pedir(editor, "POST", BASE + "/movimentos", lancar("vendido", [["uni-04", 1]]))).status).toBe(201);
  });

  it("termo assinado: só na entrega, do dia da entrega até hoje, com versão; desfazer volta a null", async () => {
    const venda = (await pedir(admin, "GET", BASE)).corpo.data.movimentos.find((m) => m.tipo === "vendido")!;
    expect(codigo(await pedir(editor, "POST", `${BASE}/movimentos/${venda.id}/termo`, { data: "2026-12-07", versao: venda.versao }))).toEqual([409, "UNIFORMES_TERMO"]);
    expect(codigo(await pedir(editor, "POST", `${BASE}/movimentos/${entregaId}/termo`, { data: "2026-12-01", versao: 1 }))).toEqual([409, "UNIFORMES_TERMO"]);
    const r = await pedir(editor, "POST", `${BASE}/movimentos/${entregaId}/termo`, { data: "2026-12-07", versao: 1 });
    expect(r.status).toBe(200);
    expect(r.corpo.data.movimentos.find((m) => m.id === entregaId)).toMatchObject({ termoAssinadoEm: "2026-12-07", versao: 2 });
    expect(codigo(await pedir(editor, "POST", `${BASE}/movimentos/${entregaId}/termo`, { data: null, versao: 1 }))).toEqual([409, "UNIFORMES_VERSAO"]);
  });

  it("corrigir sem mudar as peças mantém o termo; mudar as peças pede termo novo", async () => {
    const mesmo = await pedir(admin, "PUT", `${BASE}/movimentos/${entregaId}`, lancar("entregue", [["uni-04", 1], ["uni-03", 1]], { data: "2026-12-06", versao: 2 }));
    expect(mesmo.status).toBe(200);
    expect(mesmo.corpo.data.movimentos.find((m) => m.id === entregaId)).toMatchObject({ termoAssinadoEm: "2026-12-07", versao: 3 });
    const outro = await pedir(admin, "PUT", `${BASE}/movimentos/${entregaId}`, lancar("entregue", [["uni-04", 1]], { versao: 3 }));
    expect(outro.status).toBe(200);
    expect(outro.corpo.data.movimentos.find((m) => m.id === entregaId)).toMatchObject({ termoAssinadoEm: null, versao: 4 });
  });

  it("exceção e termo ficam na auditoria", async () => {
    const { rows } = await pool.query<{ motivo: string | null; depois: { excecaoMotivo?: string; termoAssinadoEm?: string } }>(
      `SELECT motivo, depois FROM auditoria WHERE empresa_id = $1 AND entidade = 'uniforme_movimento' AND entidade_id IN ($2, $3) ORDER BY id`,
      [empresaId, excecaoId, entregaId]
    );
    expect(rows.some((r) => r.depois?.excecaoMotivo === "Camisa rasgou no forno")).toBe(true);
    expect(rows.some((r) => r.motivo === "Termo de responsabilidade assinado" && r.depois?.termoAssinadoEm === "2026-12-07")).toBe(true);
  });
});

describe("quem recebe uniforme (Marco, 07/12/2026)", () => {
  it("candidato só entra com o Período de Teste registrado; reprovado continua para devolver", async () => {
    const r = await pedir(admin, "POST", "/api/dp/colaboradores", {
      nome: "Caio Teste Fictício",
      cpf: cpfDe("963741852"),
      whatsapp: "(32) 99999-0003",
      email: "",
      nascimento: "1995-04-10",
      turno: "Manhã",
      postoId: "pt-loja"
    });
    expect(r.status).toBe(201);
    const caio = r.corpo.data.id!;
    const entrega = lancar("entregue", [["uni-01", 1]], { colaboradorId: caio });
    expect(codigo(await pedir(admin, "POST", BASE + "/movimentos", entrega))).toEqual([400, "UNIFORMES_SEM_PERIODO"]);
    await pool.query(
      `INSERT INTO colaborador_periodo_teste (empresa_id, colaborador_id, inicio, fim, criado_por) VALUES ($1, $2, '2026-12-07', '2027-01-05', 'teste')`,
      [empresaId, caio]
    );
    const ok = await pedir(admin, "POST", BASE + "/movimentos", entrega);
    expect(ok.status).toBe(201);
    await pool.query(`UPDATE colaborador_periodo_teste SET decisao = 'reprovado', decidido_por = 'teste', decidido_em = now() WHERE colaborador_id = $1`, [caio]);
    const devolve = lancar("devolvido", [["uni-01", 1]], { colaboradorId: caio, devolucaoDe: ok.corpo.data.id! });
    expect((await pedir(admin, "POST", BASE + "/movimentos", devolve)).status).toBe(201);
  });
});

// Ficha da vaga, entrega B (0071; P-81 D3/D5, Marco 10/12/2026): o kit da vaga substitui o do cargo na trava da entrega de quem está
// no posto; "usar o kit do cargo" apaga o da vaga. Bia (pt-loja) já está com 1 boné, o máximo do cargo.
describe("kit de uniforme da vaga", () => {
  const VAGA = BASE + "/vagas/pt-loja";
  const bone = () => lancar("entregue", [["uni-01", 1]]);

  it("o kit da vaga vale no lugar do kit do cargo na trava da entrega", async () => {
    expect(codigo(await pedir(editor, "POST", BASE + "/movimentos", bone()))).toEqual([409, "UNIFORMES_LIMITE"]);
    const r = await pedir(editor, "PUT", VAGA, { itens: [{ pecaId: "uni-01", quantidade: 3 }, { pecaId: "uni-04", quantidade: 3 }], versao: null });
    expect(r.status).toBe(200);
    expect(r.corpo.data.postos).toEqual([
      expect.objectContaining({ postoId: "pt-loja", cargoChave: "ref:0", versao: 1, itens: [{ pecaId: "uni-01", quantidade: 3 }, { pecaId: "uni-04", quantidade: 3 }] })
    ]);
    expect((await pedir(editor, "POST", BASE + "/movimentos", bone())).status).toBe(201);
    // A calça continua fora (não está no kit da vaga).
    expect(codigo(await pedir(editor, "POST", BASE + "/movimentos", lancar("entregue", [["uni-08", 1]])))).toEqual([409, "UNIFORMES_LIMITE"]);
  });

  it("versão antiga, vaga que não existe e quantidade fora de 1–3 são recusadas", async () => {
    expect(codigo(await pedir(editor, "PUT", VAGA, { itens: [{ pecaId: "uni-01", quantidade: 2 }], versao: null }))).toEqual([409, "UNIFORMES_VERSAO"]);
    expect(codigo(await pedir(editor, "PUT", BASE + "/vagas/pt-sumiu", { itens: [{ pecaId: "uni-01", quantidade: 2 }], versao: null }))).toEqual([404, "UNIFORMES_VAGA_NAO_ENCONTRADA"]);
    expect((await pedir(editor, "PUT", VAGA, { itens: [{ pecaId: "uni-01", quantidade: 4 }], versao: 1 })).status).toBe(400);
    expect((await pedir(editor, "PUT", VAGA, { itens: [], versao: 1 })).status).toBe(400);
  });

  it("usar o kit do cargo apaga o da vaga e a trava volta ao máximo do cargo; tudo na auditoria", async () => {
    expect(codigo(await pedir(editor, "DELETE", VAGA + "?versao=7"))).toEqual([409, "UNIFORMES_VERSAO"]);
    const r = await pedir(editor, "DELETE", VAGA + "?versao=1");
    expect(r.status).toBe(200);
    expect(r.corpo.data.postos).toEqual([]);
    expect(codigo(await pedir(editor, "POST", BASE + "/movimentos", bone()))).toEqual([409, "UNIFORMES_LIMITE"]);
    const { rows } = await pool.query<{ acao: string }>(
      `SELECT acao FROM auditoria WHERE empresa_id = $1 AND entidade = 'uniforme_posto' AND entidade_id = 'pt-loja' ORDER BY id`,
      [empresaId]
    );
    expect(rows.map((x) => x.acao)).toEqual(["criou", "desativou"]);
  });
});
