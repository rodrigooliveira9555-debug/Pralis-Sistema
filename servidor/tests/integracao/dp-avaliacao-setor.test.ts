import type { AvaliacaoSetor } from "@cicluz/shared";
import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type * as Conexao from "../../api/src/banco/conexao.ts";
import { comSessao, criarApp, criarConta, entrar } from "./ajuda.ts";

// Avaliação do setor (DP bloco 14c, 14.6 e 14.7; 0064): os 4 estados, as pendências, a manutenção aberta no bem do Patrimônio
// com o prazo escolhido e o insumo confirmado só com o pedido urgente já enviado. Dados fictícios.

let app: FastifyInstance;
let pool: typeof Conexao.pool;
let admin: { cookie: string; empresaId: string };
let leitor: string;
let semAcesso: string;
let editor: string;
let postoEditor: string;
let outraEmpresa: string;

type Resp = AvaliacaoSetor.AvaliacaoSetorResposta;
const BASE = "/api/dp/avaliacao-setor";

beforeAll(async () => {
  app = await criarApp();
  ({ pool } = await import("../../api/src/banco/conexao.ts"));
  const a = await criarConta("administrador");
  admin = { cookie: (await entrar(app, a.email, a.senha)).cookie, empresaId: a.empresaId };
  const conta = async (permissao: string | null, posto = false) => {
    const c = await criarConta("usuario", a.empresaNome);
    await pool.query(`UPDATE perfis_usuarios SET acessos_configurados_em = now() WHERE usuario_id = $1`, [c.usuarioId]);
    if (posto) await pool.query(`UPDATE perfis_usuarios SET posto_pdv = 1, posto_turno = 'manha' WHERE usuario_id = $1`, [c.usuarioId]);
    if (permissao) {
      const { rows } = await pool.query<{ id: string }>(`INSERT INTO cargos_acesso (empresa_id, nome) VALUES ($1, $2) RETURNING id`, [
        a.empresaId,
        `Teste ${c.usuarioId}`
      ]);
      await pool.query(`INSERT INTO cargos_acesso_permissoes (cargo_id, permissao) VALUES ($1, $2)`, [rows[0]!.id, permissao]);
      await pool.query(`INSERT INTO usuarios_cargos_acesso (usuario_id, cargo_id) VALUES ($1, $2)`, [c.usuarioId, rows[0]!.id]);
    }
    return (await entrar(app, c.email, c.senha)).cookie;
  };
  leitor = await conta("pessoas_visualizar");
  semAcesso = await conta(null);
  editor = await conta("pessoas_editar");
  postoEditor = await conta("pessoas_editar", true);
  const o = await criarConta("administrador");
  outraEmpresa = (await entrar(app, o.email, o.senha)).cookie;

  const e = a.empresaId;
  // Loja › Copa › Bancada; Loja › Chapa.
  await pool.query(
    `INSERT INTO locais (empresa_id, id, pai_id, nivel, ordem, nome) VALUES ($1,'loc-loja',null,1,0,'Loja'), ($1,'loc-copa','loc-loja',2,0,'Copa'),
       ($1,'loc-bancada','loc-copa',3,0,'Bancada'), ($1,'loc-chapa','loc-loja',2,1,'Chapa')`,
    [e]
  );
  await pool.query(
    `INSERT INTO patrimonio_bens (empresa_id, id, nome, situacao, local_id, dados) VALUES
       ($1,'bem-cafe','Máquina de café','ativo','loc-copa','{"manutencoes":[{"id":"m-antiga","data":"2026-01-10","tipo":"preventiva","descricao":"Revisão","situacao":"realizada"}]}'),
       ($1,'bem-faca','Faca','ativo','loc-bancada','{}'),
       ($1,'bem-baixado','Liquidificador velho','baixado','loc-copa','{}'),
       ($1,'bem-chapa','Chapa','ativo','loc-chapa','{}')`,
    [e]
  );
  await pool.query(
    `INSERT INTO produtos (empresa_id, id, codigo_interno, nome, descricao, tipo, status, liberado_compra, origem, papel_producao, situacao_ficha) VALUES
       ($1,'p-acucar','1','Açúcar','Açúcar','revenda','ativo',true,'comprado',null,null),
       ($1,'p-pao','2','Pão francês','Pão francês','transformacao','ativo',true,'fabricado','final','pendente'),
       ($1,'p-inativo','3','Guardanapo antigo','Guardanapo antigo','revenda','inativo',true,'comprado',null,null)`,
    [e]
  );
});

afterAll(async () => {
  await app.close();
  await pool.end();
});

const pedir = async <T = Resp>(cookie: string, method: "GET" | "POST", url: string, payload?: object) => {
  const r = await app.inject({ method, url, headers: comSessao(cookie), ...(payload ? { payload } : {}) });
  return { status: r.statusCode, corpo: r.json<{ data: T; code?: string; title?: string }>() };
};

const bem = (bemId: string | null, estado: string, extra: object = {}) => ({
  tipo: "bem",
  bemId,
  nome: "",
  estado,
  motivo: null,
  detalhe: "",
  sugestao: "",
  ...extra
});

describe("avaliação do setor (0064)", () => {
  it("lista o setor com os bens dele e dos lugares de baixo, sem o baixado nem os de outro setor", async () => {
    const r = await pedir<AvaliacaoSetor.SetorParaAvaliar>(leitor, "GET", `${BASE}/setores/loc-copa`);
    expect(r.status).toBe(200);
    expect(r.corpo.data.bens.map((b) => b.id)).toEqual(["bem-faca", "bem-cafe"]);
    const geral = await pedir(leitor, "GET", BASE);
    expect(geral.corpo.data.insumos.map((p) => p.id)).toEqual(["p-acucar"]);
    expect(geral.corpo.data.podeEditar).toBe(false);
    expect(geral.corpo.data.pendencias).toEqual([]);
  });

  it("quem não vê pessoas não avalia; outra empresa não enxerga o setor", async () => {
    expect((await pedir(semAcesso, "GET", BASE)).status).toBe(403);
    expect((await pedir(outraEmpresa, "GET", `${BASE}/setores/loc-copa`)).status).toBe(404);
  });

  it("grava os 4 estados e o insumo; só o que não funciona vira pendência", async () => {
    const r = await pedir<{ id: string; pendentes: number }>(leitor, "POST", BASE, {
      localId: "loc-copa",
      observacao: "Avaliação da manhã",
      itens: [
        bem("bem-faca", "funciona"),
        bem("bem-cafe", "parcial", { motivo: "falta_peca", detalhe: "Sem o bico de vapor", sugestao: "Comprar o bico" }),
        bem(null, "faltando", { nome: "Amolador" }),
        bem(null, "faltando", { nome: "Pano de prato" }),
        { tipo: "insumo", produtoId: "p-acucar", quantidade: 3, detalhe: "Acabou o de 1 kg" }
      ]
    });
    expect(r.status).toBe(201);
    expect(r.corpo.data.pendentes).toBe(4);
    // Ordena aqui, não no banco: a ordem com acento depende da collation do Postgres da CI.
    const { rows } = await pool.query<{ nome: string; situacao: string }>(`SELECT nome, situacao FROM dp_avaliacoes_setor_itens WHERE avaliacao_id = $1`, [
      r.corpo.data.id
    ]);
    expect(Object.fromEntries(rows.map((x) => [x.nome, x.situacao]))).toEqual({
      Açúcar: "pendente",
      Amolador: "pendente",
      "Pano de prato": "pendente",
      Faca: "ok",
      "Máquina de café": "pendente"
    });
  });

  it("recusa bem de outro setor, bem baixado, produto fabricado e parcial sem motivo", async () => {
    const envio = (itens: object[]) => pedir(leitor, "POST", BASE, { localId: "loc-copa", observacao: "", itens });
    expect((await envio([bem("bem-chapa", "funciona")])).status).toBe(400);
    expect((await envio([bem("bem-baixado", "funciona")])).status).toBe(400);
    expect((await envio([{ tipo: "insumo", produtoId: "p-pao", quantidade: 1, detalhe: "" }])).status).toBe(400);
    const r = await envio([bem("bem-cafe", "parcial")]);
    expect(r.status).toBe(400);
    expect(r.corpo.title).toContain("Escolha o motivo");
  });

  it("o DP vê as pendências; quem só vê pessoas não confirma", async () => {
    const r = await pedir(admin.cookie, "GET", BASE);
    expect(r.corpo.data.podeEditar).toBe(true);
    expect(new Set(r.corpo.data.pendencias.map((p) => p.nome))).toEqual(new Set(["Amolador", "Açúcar", "Máquina de café", "Pano de prato"]));
    const cafe = r.corpo.data.pendencias.find((p) => p.nome === "Máquina de café")!;
    expect(cafe.setor).toBe("Copa");
    expect((await pedir(leitor, "POST", `${BASE}/itens/${cafe.id}/confirmar`, { prazo: "2099-01-01", solicitacaoRef: null })).status).toBe(403);
  });

  it("confirmar o bem parcial abre a manutenção corretiva agendada no Patrimônio, com o prazo", async () => {
    const lista = (await pedir(admin.cookie, "GET", BASE)).corpo.data.pendencias;
    const cafe = lista.find((p) => p.nome === "Máquina de café")!;
    expect((await pedir(admin.cookie, "POST", `${BASE}/itens/${cafe.id}/confirmar`, { prazo: "2020-01-01", solicitacaoRef: null })).status).toBe(400);
    const r = await pedir(admin.cookie, "POST", `${BASE}/itens/${cafe.id}/confirmar`, { prazo: "2099-01-01", solicitacaoRef: null });
    expect(r.status).toBe(200);
    const feito = r.corpo.data.pendencias.find((p) => p.id === cafe.id)!;
    expect(feito.situacao).toBe("confirmada");
    expect(feito.prazo).toBe("2099-01-01");
    expect(feito.manutencaoSituacao).toBe("agendada");
    const { rows } = await pool.query<{ dados: { manutencoes: Record<string, unknown>[] }; versao: number }>(
      `SELECT dados, versao FROM patrimonio_bens WHERE empresa_id = $1 AND id = 'bem-cafe'`,
      [admin.empresaId]
    );
    expect(rows[0]!.versao).toBe(2);
    expect(rows[0]!.dados.manutencoes).toHaveLength(2);
    expect(rows[0]!.dados.manutencoes[1]).toMatchObject({
      id: feito.manutencaoId,
      data: "2099-01-01",
      tipo: "corretiva",
      situacao: "agendada",
      pecas: "Sem o bico de vapor"
    });
    // Confirmar de novo: já decidida.
    expect((await pedir(admin.cookie, "POST", `${BASE}/itens/${cafe.id}/confirmar`, { prazo: "2099-01-01", solicitacaoRef: null })).status).toBe(409);
  });

  it("quem edita pessoas (sem ser admin) decide: insumo só com a referência do pedido urgente; faltando vira aquisição com prazo; descarte pede motivo", async () => {
    const lista = (await pedir(editor, "GET", BASE)).corpo.data.pendencias;
    const acucar = lista.find((p) => p.nome === "Açúcar")!;
    const amolador = lista.find((p) => p.nome === "Amolador")!;
    const pano = lista.find((p) => p.nome === "Pano de prato")!;
    expect((await pedir(editor, "POST", `${BASE}/itens/${acucar.id}/confirmar`, { prazo: null, solicitacaoRef: null })).status).toBe(400);
    const r = await pedir(editor, "POST", `${BASE}/itens/${acucar.id}/confirmar`, { prazo: null, solicitacaoRef: "rod-123" });
    expect(r.status).toBe(200);
    expect(r.corpo.data.pendencias.find((p) => p.id === acucar.id)).toMatchObject({ situacao: "confirmada", solicitacaoRef: "rod-123", prazo: null });
    // Faltando: aquisição com prazo, sem manutenção nem bem tocado.
    const a = await pedir(editor, "POST", `${BASE}/itens/${amolador.id}/confirmar`, { prazo: "2099-02-01", solicitacaoRef: null });
    expect(a.status).toBe(200);
    expect(a.corpo.data.pendencias.find((p) => p.id === amolador.id)).toMatchObject({ situacao: "confirmada", prazo: "2099-02-01", manutencaoId: null });
    expect((await pedir(editor, "POST", `${BASE}/itens/${pano.id}/descartar`, { motivo: "" })).status).toBe(400);
    const d = await pedir(editor, "POST", `${BASE}/itens/${pano.id}/descartar`, { motivo: "Já temos um na Chapa" });
    expect(d.status).toBe(200);
    expect(d.corpo.data.pendencias.some((p) => p.id === pano.id)).toBe(false);
    // Já confirmada não se descarta.
    expect((await pedir(editor, "POST", `${BASE}/itens/${amolador.id}/descartar`, { motivo: "Mudou de ideia" })).status).toBe(409);
    const { rows } = await pool.query(`SELECT acao, entidade FROM auditoria WHERE empresa_id = $1 AND entidade LIKE 'dp_avaliacoes_setor%' ORDER BY em`, [
      admin.empresaId
    ]);
    expect(rows.length).toBeGreaterThanOrEqual(4);
  });

  it("sem sessão é 401; outra empresa não decide item daqui; quantidade com mais de 3 casas é recusada", async () => {
    expect((await app.inject({ method: "GET", url: BASE })).statusCode).toBe(401);
    const insumo = (quantidade: number) =>
      pedir(leitor, "POST", BASE, { localId: "loc-copa", observacao: "", itens: [{ tipo: "insumo", produtoId: "p-acucar", quantidade, detalhe: "" }] });
    expect((await insumo(0.0001)).status).toBe(400);
    expect((await insumo(1.2345)).status).toBe(400);
    expect((await insumo(0.25)).status).toBe(201);
    const alvo = (await pedir(admin.cookie, "GET", BASE)).corpo.data.pendencias.find((p) => p.situacao === "pendente")!;
    expect((await pedir(outraEmpresa, "POST", `${BASE}/itens/${alvo.id}/confirmar`, { prazo: null, solicitacaoRef: "rod-x" })).status).toBe(404);
    expect((await pedir(outraEmpresa, "POST", `${BASE}/itens/${alvo.id}/descartar`, { motivo: "Não é nosso" })).status).toBe(404);
    expect((await pedir(outraEmpresa, "POST", BASE, { localId: "loc-copa", observacao: "", itens: [bem("bem-faca", "funciona")] })).status).toBe(404);
  });

  it("bem parado: a conta do caixa não abre manutenção; duas confirmações juntas abrem uma só", async () => {
    const r = await pedir<{ id: string; pendentes: number }>(leitor, "POST", BASE, {
      localId: "loc-chapa",
      observacao: "",
      itens: [bem("bem-chapa", "nao_funciona", { motivo: "limpeza_manutencao" })]
    });
    expect(r.status).toBe(201);
    const chapa = (await pedir(admin.cookie, "GET", BASE)).corpo.data.pendencias.find((p) => p.nome === "Chapa" && p.situacao === "pendente")!;
    const corpo = { prazo: "2099-03-01", solicitacaoRef: null };
    const posto = await pedir(postoEditor, "POST", `${BASE}/itens/${chapa.id}/confirmar`, corpo);
    expect(posto.status).toBe(403);
    expect(posto.corpo.code).toBe("POSTO_SO_LE");
    const juntas = await Promise.all([
      pedir(admin.cookie, "POST", `${BASE}/itens/${chapa.id}/confirmar`, corpo),
      pedir(editor, "POST", `${BASE}/itens/${chapa.id}/confirmar`, corpo)
    ]);
    expect(juntas.map((x) => x.status).sort()).toEqual([200, 409]);
    const { rows } = await pool.query<{ dados: { manutencoes: { situacao: string }[] } }>(
      `SELECT dados FROM patrimonio_bens WHERE empresa_id = $1 AND id = 'bem-chapa'`,
      [admin.empresaId]
    );
    expect(rows[0]!.dados.manutencoes).toHaveLength(1);
    expect(rows[0]!.dados.manutencoes[0]!.situacao).toBe("agendada");
  });

  it("bem baixado depois da avaliação não recebe manutenção", async () => {
    const r = await pedir<{ id: string; pendentes: number }>(leitor, "POST", BASE, {
      localId: "loc-copa",
      observacao: "",
      itens: [bem("bem-faca", "nao_funciona", { motivo: "defeito_desgaste" })]
    });
    expect(r.status).toBe(201);
    await pool.query(`UPDATE patrimonio_bens SET situacao = 'baixado' WHERE empresa_id = $1 AND id = 'bem-faca'`, [admin.empresaId]);
    const faca = (await pedir(admin.cookie, "GET", BASE)).corpo.data.pendencias.find((p) => p.nome === "Faca" && p.situacao === "pendente")!;
    const c = await pedir(admin.cookie, "POST", `${BASE}/itens/${faca.id}/confirmar`, { prazo: "2099-01-01", solicitacaoRef: null });
    expect(c.status).toBe(404);
    const { rows } = await pool.query<{ dados: { manutencoes?: unknown[] } }>(`SELECT dados FROM patrimonio_bens WHERE empresa_id = $1 AND id = 'bem-faca'`, [
      admin.empresaId
    ]);
    expect(rows[0]!.dados.manutencoes ?? []).toHaveLength(0);
  });
});
