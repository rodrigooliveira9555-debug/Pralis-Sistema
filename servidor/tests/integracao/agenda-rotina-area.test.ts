import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { horaLocal } from "../../api/src/agenda/rotina.regras.ts";
import { idDaCopia } from "../../api/src/agenda/rotina-area.service.ts";
import { criarApp } from "./ajuda.ts";
import { ajudaAgenda, novoId, type Conta, type Pool } from "./ajuda-agenda.ts";

// Rotina por área (0016, P-58; Zé 30/11/2026): o modelo vai para cada pessoa da área e das subáreas como uma cópia.
// Defesas do pré-mortem: sair e voltar reativa a mesma cópia; o modelo não conclui nem conta ação; a cópia não se edita;
// a propagação preserva o estado; área fora do cadastro congela; leitura sem mudança não sobe a versão. Dados fictícios.

let app: FastifyInstance;
let pool: Pool;

beforeAll(async () => {
  app = await criarApp();
  ({ pool } = await import("../../api/src/banco/conexao.ts"));
});

afterAll(async () => {
  await app.close();
  await pool.end();
});

const { cenario, pedir, agenda } = ajudaAgenda(() => app, () => pool);
const hoje = () => horaLocal(new Date()).data;
const somar = (dia: string, n: number) => { const d = new Date(dia + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
type Ativ = { id: string; titulo: string; executorId: string; concluida: boolean };
type Resp = { id: string; titulo: string; data: string; versao: number; concluida: boolean; rotinaArea: boolean; rotinaModeloId: string; rotinaPessoas: number; subtarefas: Ativ[]; pessoas: Array<{ id: string; responsavel: boolean }> };

/** Áreas fictícias (Loja › Padaria; Financeiro) e os colaboradores ligados às contas: resp na Padaria, leitor no Financeiro. */
async function areas(gestor: Conta, resp: Conta, leitor: Conta) {
  const q = (sql: string, v: unknown[]) => pool.query(sql, v);
  const e = gestor.empresaId;
  await q(`INSERT INTO locais (empresa_id, id, pai_id, nivel, ordem, nome, tipo) VALUES ($1,'area-loja',NULL,1,0,'Loja','area'), ($1,'setor-padaria','area-loja',2,0,'Padaria','setor'), ($1,'area-fin',NULL,1,1,'Financeiro','area')`, [e]); // tipo obrigatório desde a 0024 (P-72)
  await q(`INSERT INTO colaboradores_acesso (id, empresa_id, nome, cargo_id, area_ids, ativo) VALUES ($2,$1,'Pessoa Um','ref:1',ARRAY['setor-padaria'],true), ($3,$1,'Pessoa Dois','ref:1',ARRAY['area-fin'],true)`, [e, "col-" + resp.usuarioId, "col-" + leitor.usuarioId]);
  // Conta ligada a colaborador só entra com cargo e permissão no Acesso por Tela (0009).
  const config = JSON.stringify({ telas: { "vz-lan-vnd---vendas": ["lan", "ver"] }, acoes: [] });
  await q(`INSERT INTO acessos_por_tela (empresa_id, chave, config) VALUES ($1,'area:setor-padaria',$2), ($1,'area:area-fin',$2)`, [e, config]);
  await q(`UPDATE perfis_usuarios SET colaborador_id = 'col-' || usuario_id WHERE usuario_id IN ($1,$2)`, [resp.usuarioId, leitor.usuarioId]);
  return (areaIds: string[], quem: Conta) => q(`UPDATE colaboradores_acesso SET area_ids = $1 WHERE id = $2`, [areaIds, "col-" + quem.usuarioId]);
}
async function modelo(gestor: Conta, extra: object = {}) {
  const r = await pedir(gestor.cookie, "POST", "/api/agenda/compromissos", {
    id: novoId(), grupoId: "lista-loja", titulo: "Conferir a vitrine", data: hoje(), repeticao: { tipo: "dia" }, areaId: "area-loja", rotinaArea: true,
    subtarefas: [{ titulo: "Limpar o vidro" }], ...extra
  });
  expect(r.statusCode, r.body).toBe(201);
  return r.json().data as Resp;
}
const doItem = async (c: Conta, id: string) => ((await agenda(c)).compromissos as Resp[]).find((x) => x.id === id);
const versao = async (c: Conta) => (await agenda(c)).estado.versao as number;

describe("agenda: rotina por área (0016)", () => {
  it("cada pessoa da área e das subáreas recebe a sua cópia; quem é de outra área não; o modelo conta as cópias", async () => {
    const { gestor, resp, leitor } = await cenario();
    await areas(gestor, resp, leitor);
    const m = await modelo(gestor);
    expect(m).toMatchObject({ rotinaArea: true, rotinaModeloId: "" });
    const lida = await pedir(resp.cookie, "GET", "/api/agenda");
    expect(lida.statusCode, lida.body).toBe(200);
    const copia = await doItem(resp, idDaCopia(m.id, resp.usuarioId));
    expect(copia).toMatchObject({ titulo: "Conferir a vitrine", rotinaArea: false, rotinaModeloId: m.id, data: hoje() });
    expect(copia!.pessoas.find((p) => p.id === resp.usuarioId)).toMatchObject({ responsavel: true });
    expect(copia!.subtarefas[0]).toMatchObject({ titulo: "Limpar o vidro", executorId: resp.usuarioId });
    expect(((await agenda(leitor)).compromissos as Resp[]).some((x) => x.rotinaModeloId === m.id)).toBe(false);
    expect((await doItem(gestor, m.id))!.rotinaPessoas).toBe(1);
    // Ler de novo sem mudança não sobe a versão (não grava a cada leitura).
    const v1 = await versao(gestor);
    expect(await versao(gestor)).toBe(v1);
  });

  it("o modelo não conclui nem conta ação; a cópia não se edita; só o administrador ou quem gerencia pessoas marca rotina", async () => {
    const { gestor, resp, leitor, fora } = await cenario();
    await areas(gestor, resp, leitor);
    const m = await modelo(gestor, { vinculoTela: "#/saidas-mercadorias/cadastros-geral/compras-produtos", vinculoTitulo: "MER - Produtos", subtarefas: [{ titulo: "Inativar", acoes: [{ acao: "produtos:excluir", quantidade: 1 }] }] });
    expect((await pedir(gestor.cookie, "POST", `/api/agenda/compromissos/${m.id}/conclusao`, { concluida: true, ocorrencia: hoje() })).statusCode).toBe(400);
    expect((await pedir(gestor.cookie, "POST", "/api/agenda/acoes-de-tela", { acao: "produtos:excluir", quantidade: 1 })).json().data.tarefas).toEqual([]);
    const idCopia = idDaCopia(m.id, resp.usuarioId);
    await agenda(gestor);
    const copia = (await doItem(gestor, idCopia))!;
    const edita = await pedir(gestor.cookie, "PUT", `/api/agenda/compromissos/${idCopia}`, { versao: copia.versao, grupoId: "lista-loja", titulo: "Outro" });
    expect(edita.statusCode).toBe(400);
    expect(edita.json().title).toContain("modelo");
    // A ação feita pelo executor conta na cópia dele.
    expect((await pedir(resp.cookie, "POST", "/api/agenda/acoes-de-tela", { acao: "produtos:excluir", quantidade: 1 })).json().data.tarefas).toMatchObject([{ id: idCopia, concluiu: true }]);
    // Conta já configurada sem cargo (sem "gerenciar pessoas"): não marca rotina.
    await pool.query(`UPDATE perfis_usuarios SET acessos_configurados_em = now() WHERE usuario_id = $1`, [fora.usuarioId]);
    const semPermissao = await pedir(fora.cookie, "POST", "/api/agenda/compromissos", { id: novoId(), grupoId: "lista-loja", titulo: "X", areaId: "area-loja", rotinaArea: true });
    expect(semPermissao.statusCode).toBe(403);
  });

  it("mudar o modelo atualiza a cópia sem apagar o que já andou; sair esconde e voltar reativa a mesma cópia, a partir de hoje", async () => {
    const { gestor, resp, leitor } = await cenario();
    const mover = await areas(gestor, resp, leitor);
    const m = await modelo(gestor);
    const idCopia = idDaCopia(m.id, resp.usuarioId);
    await agenda(gestor);
    // A pessoa conclui a ocorrência de hoje: a cópia anda para amanhã.
    expect((await pedir(resp.cookie, "POST", `/api/agenda/compromissos/${idCopia}/conclusao`, { concluida: true, ocorrencia: hoje() })).statusCode).toBe(200);
    const antes = (await doItem(resp, idCopia))!;
    expect(antes.data).toBe(somar(hoje(), 1));
    const editado = await pedir(gestor.cookie, "PUT", `/api/agenda/compromissos/${m.id}`, { versao: m.versao, grupoId: "lista-loja", titulo: "Conferir a vitrine e o balcão", data: hoje(), repeticao: { tipo: "dia" }, areaId: "area-loja", rotinaArea: true, subtarefas: [{ id: m.subtarefas[0]!.id, titulo: "Limpar o vidro" }] });
    expect(editado.statusCode, editado.body).toBe(200);
    const depois = (await doItem(resp, idCopia))!;
    expect(depois).toMatchObject({ titulo: "Conferir a vitrine e o balcão", data: somar(hoje(), 1) });
    // Sai da área: a cópia aberta some; o retrato do que fez fica.
    await mover(["area-fin"], resp);
    await agenda(gestor);
    expect(await doItem(resp, idCopia)).toBeUndefined();
    expect(((await agenda(resp)).compromissos as Resp[]).some((x) => x.rotinaModeloId === m.id && x.concluida)).toBe(true);
    // Volta: a MESMA cópia reativa (uma só), começando hoje; a leitura responde normal.
    await mover(["setor-padaria"], resp);
    const g = await pedir(gestor.cookie, "GET", "/api/agenda");
    expect(g.statusCode).toBe(200);
    const abertas = ((await agenda(resp)).compromissos as Resp[]).filter((x) => x.rotinaModeloId === m.id && !x.concluida);
    expect(abertas.map((x) => x.id)).toEqual([idCopia]);
    expect(abertas[0]!.data).toBe(hoje());
  });

  it("área fora do cadastro congela; excluir o modelo esconde as cópias abertas", async () => {
    const { gestor, resp, leitor } = await cenario();
    await areas(gestor, resp, leitor);
    const fantasma = await modelo(gestor, { areaId: "area-que-nao-existe" });
    expect((await doItem(gestor, fantasma.id))!.rotinaPessoas).toBe(0);
    const m = await modelo(gestor);
    const idCopia = idDaCopia(m.id, resp.usuarioId);
    await agenda(gestor);
    expect(await doItem(resp, idCopia)).toBeDefined();
    const atual = (await doItem(gestor, m.id))!;
    expect((await pedir(gestor.cookie, "DELETE", `/api/agenda/compromissos/${m.id}?versao=${atual.versao}`)).statusCode).toBe(200);
    expect(await doItem(resp, idCopia)).toBeUndefined();
  });

  it("rotina por área e cargo (0021): com cargos, só recebe quem tem um deles; mudar os cargos no modelo tira a cópia de quem saiu", async () => {
    const { gestor, resp, leitor } = await cenario();
    await areas(gestor, resp, leitor);
    // O leitor também na Padaria, com outro cargo.
    await pool.query(`UPDATE colaboradores_acesso SET area_ids = ARRAY['setor-padaria'], cargo_id = 'ref:2' WHERE id = $1`, ["col-" + leitor.usuarioId]);
    await pool.query(`INSERT INTO acessos_por_tela (empresa_id, chave, config) VALUES ($1, 'cargo:setor-padaria|ref:2', '{"telas":{"vz-lan-vnd---vendas":["ver"]},"acoes":[]}') ON CONFLICT DO NOTHING`, [gestor.empresaId]);
    const m = await modelo(gestor, { rotinaCargoIds: ["ref:1"] });
    expect(m.rotinaCargoIds).toEqual(["ref:1"]);
    await agenda(gestor);
    expect(await doItem(resp, idDaCopia(m.id, resp.usuarioId))).toBeDefined();
    expect(((await agenda(leitor)).compromissos as Resp[]).some((x) => x.rotinaModeloId === m.id)).toBe(false);
    // Sem cargo escolhido: todos da área (os dois).
    const atual = (await doItem(gestor, m.id))!;
    const todos = await pedir(gestor.cookie, "PUT", `/api/agenda/compromissos/${m.id}`, { versao: atual.versao, grupoId: "lista-loja", titulo: "Conferir a vitrine", data: hoje(), repeticao: { tipo: "dia" }, areaId: "area-loja", rotinaArea: true, rotinaCargoIds: [], subtarefas: atual.subtarefas.map((s) => ({ id: s.id, titulo: s.titulo })) });
    expect(todos.statusCode, todos.body).toBe(200);
    expect((await doItem(gestor, m.id))!.rotinaPessoas).toBe(2);
    // Só o cargo do leitor: a cópia da Pessoa Um sai (mudança de propósito no modelo, a trava não segura).
    const v2 = (await doItem(gestor, m.id))!;
    const so2 = await pedir(gestor.cookie, "PUT", `/api/agenda/compromissos/${m.id}`, { versao: v2.versao, grupoId: "lista-loja", titulo: "Conferir a vitrine", data: hoje(), repeticao: { tipo: "dia" }, areaId: "area-loja", rotinaArea: true, rotinaCargoIds: ["ref:2"], subtarefas: v2.subtarefas.map((s) => ({ id: s.id, titulo: s.titulo })) });
    expect(so2.statusCode, so2.body).toBe(200);
    expect(await doItem(resp, idDaCopia(m.id, resp.usuarioId))).toBeUndefined();
    expect(await doItem(leitor, idDaCopia(m.id, leitor.usuarioId))).toBeDefined();
  });
});
