import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { horaLocal } from "../../api/src/agenda/rotina.regras.ts";
import { criarApp } from "./ajuda.ts";
import { ajudaAgenda, novoId, type Conta, type Pool } from "./ajuda-agenda.ts";

// Ações programadas (P-53, 0012) que, desde a 0014 (P-58, 30/11/2026), moram nas ATIVIDADES: várias por atividade, com
// quantidade e grupo; contam só para o executor da atividade; a atividade conclui ao completar as ações e a última
// atividade conclui o compromisso. Telas do ícone de agendar escolhidas pelo administrador, e foto/áudio no chat.
// Dados fictícios.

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
const TELA = "#/saidas-mercadorias/cadastros-geral/compras-produtos";
const hoje = () => horaLocal(new Date()).data;
const somar = (dia: string, n: number) => { const d = new Date(dia + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
type Acao = { id: string; acao: string; quantidade: number; grupo: string; feitas: number };
type Atividade = { id: string; concluida: boolean; executorId: string; acoes: Acao[] };
type Resposta = { id: string; data: string; concluida: boolean; subtarefas: Atividade[] };

async function criar(c: Conta, extra: object) {
  const r = await pedir(c.cookie, "POST", "/api/agenda/compromissos", { id: novoId(), grupoId: "lista-loja", titulo: "Atualizar o mix", vinculoTela: TELA, vinculoTitulo: "MER - Produtos", ...extra });
  expect(r.statusCode, r.body).toBe(201);
  return r.json().data as Resposta;
}
/** Uma atividade com estas ações, feita pelo executor (as pessoas do compromisso precisam incluí-lo). */
const atividade = (executorId: string, acoes: object[], titulo = "Inativar produtos") => ({ subtarefas: [{ titulo, executorId, acoes }] });
const fazer = (c: Conta, acao: string, quantidade = 1, extra: object = {}) => pedir(c.cookie, "POST", "/api/agenda/acoes-de-tela", { acao, quantidade, ...extra });
const doItem = async (c: Conta, id: string) => (await agenda(c)).compromissos.find((x: { id: string }) => x.id === id) as Resposta;

describe("agenda: ações por atividade (P-58, 0014)", () => {
  it("conta só para o executor; na quantidade, a atividade e o compromisso concluem", async () => {
    const { gestor: admin, resp, fora } = await cenario();
    const t = await criar(admin, { data: hoje(), pessoas: [{ id: resp.usuarioId, ver: true }], ...atividade(resp.usuarioId, [{ acao: "produtos:excluir", quantidade: 3 }]) });
    expect(t.subtarefas[0]?.acoes[0]).toMatchObject({ acao: "produtos:excluir", quantidade: 3, grupo: "", feitas: 0 });
    // Quem não é o executor (nem o gestor) faz a ação: não conta.
    expect((await fazer(fora, "produtos:excluir")).json().data.tarefas).toEqual([]);
    expect((await fazer(admin, "produtos:excluir")).json().data.tarefas).toEqual([]);
    expect((await fazer(resp, "produtos:alterar")).json().data.tarefas).toEqual([]);
    const r1 = (await fazer(resp, "produtos:excluir", 2)).json().data.tarefas;
    expect(r1).toMatchObject([{ id: t.id, atividadeId: t.subtarefas[0]?.id, feitas: 2, quantidade: 3, concluiu: false }]);
    expect((await doItem(resp, t.id)).subtarefas[0]?.acoes[0]?.feitas).toBe(2);
    const r2 = (await fazer(resp, "produtos:excluir")).json().data.tarefas;
    expect(r2).toMatchObject([{ id: t.id, feitas: 3, quantidade: 3, concluiu: true }]);
    const fim = await doItem(admin, t.id);
    expect(fim.subtarefas[0]?.concluida).toBe(true);
    expect(fim.concluida).toBe(true);
    expect((await fazer(resp, "produtos:excluir")).json().data.tarefas).toEqual([]);
  });

  it("várias ações na mesma atividade, com grupo: cada uma conta só no seu grupo; o compromisso espera as outras atividades", async () => {
    const { gestor: admin, resp } = await cenario();
    const t = await criar(admin, {
      data: hoje(), pessoas: [{ id: resp.usuarioId, ver: true }],
      subtarefas: [
        { titulo: "Atualização do mix", executorId: resp.usuarioId, acoes: [
          { acao: "produtos:excluir", quantidade: 1, grupo: "g-confeitaria" },
          { acao: "produtos:excluir", quantidade: 1, grupo: "g-panificacao" },
          { acao: "produtos:cadastrar", quantidade: 1 }
        ] },
        { titulo: "Conferir a vitrine", executorId: resp.usuarioId }
      ]
    });
    const [a] = t.subtarefas;
    // Produto de outro grupo: não conta nas ações com grupo.
    expect((await fazer(resp, "produtos:excluir", 1, { grupo: "g-bebidas|s1" })).json().data.tarefas).toEqual([]);
    const conf = (await fazer(resp, "produtos:excluir", 1, { grupo: "g-confeitaria|s-bolos" })).json().data.tarefas;
    expect(conf).toMatchObject([{ acaoId: a?.acoes[0]?.id, feitas: 1, concluiu: false }]);
    await fazer(resp, "produtos:excluir", 1, { grupo: "g-panificacao" });
    const ult = (await fazer(resp, "produtos:cadastrar")).json().data.tarefas;
    expect(ult).toMatchObject([{ acaoId: a?.acoes[2]?.id, feitas: 1, concluiu: true }]);
    const depois = await doItem(resp, t.id);
    expect(depois.subtarefas.map((s) => s.concluida)).toEqual([true, false]);
    expect(depois.subtarefas[0]?.acoes.map((x) => x.feitas)).toEqual([1, 1, 1]);
    // Ainda falta a outra atividade: o compromisso continua aberto.
    expect(depois.concluida).toBe(false);
  });

  it("repetição: ao completar, a repetição avança e a contagem recomeça; antes do dia não conta", async () => {
    const { gestor: admin, resp } = await cenario();
    const pessoas = [{ id: resp.usuarioId, ver: true }];
    const mensal = await criar(admin, { data: hoje(), repeticao: { tipo: "mes" }, pessoas, ...atividade(resp.usuarioId, [{ acao: "produtos:excluir", quantidade: 1 }]) });
    const futura = await criar(admin, { data: somar(hoje(), 3), pessoas, ...atividade(resp.usuarioId, [{ acao: "produtos:excluir", quantidade: 1 }]) });
    const r = (await fazer(resp, "produtos:excluir")).json().data.tarefas;
    expect(r).toMatchObject([{ id: mensal.id, feitas: 1, quantidade: 1, concluiu: true }]);
    const depois = await doItem(resp, mensal.id);
    expect(depois.concluida).toBe(false);
    expect(depois.data > hoje()).toBe(true);
    expect(depois.subtarefas[0]).toMatchObject({ concluida: false });
    expect(depois.subtarefas[0]?.acoes[0]?.feitas).toBe(0);
    expect((await doItem(resp, futura.id)).subtarefas[0]?.acoes[0]?.feitas).toBe(0);
  });

  it("ação só com tela ligada; ação e quantidade inválidas são recusadas; a tela antiga não apaga as ações", async () => {
    const { gestor: admin, resp } = await cenario();
    const sem = await pedir(admin.cookie, "POST", "/api/agenda/compromissos", { id: novoId(), grupoId: "lista-loja", titulo: "Sem tela", subtarefas: [{ titulo: "X", acoes: [{ acao: "produtos:excluir", quantidade: 2 }] }] });
    expect(sem.statusCode).toBe(400);
    expect(sem.json().title).toContain("tela");
    expect((await pedir(admin.cookie, "POST", "/api/agenda/compromissos", { id: novoId(), grupoId: "lista-loja", titulo: "X", vinculoTela: TELA, subtarefas: [{ titulo: "X", acoes: [{ acao: "Produtos excluir", quantidade: 2 }] }] })).statusCode).toBe(400);
    expect((await pedir(admin.cookie, "POST", "/api/agenda/compromissos", { id: novoId(), grupoId: "lista-loja", titulo: "X", vinculoTela: TELA, subtarefas: [{ titulo: "X", acoes: [{ acao: "produtos:excluir", quantidade: 0 }] }] })).statusCode).toBe(400);
    expect((await fazer(admin, "nada")).statusCode).toBe(400);
    const t = await criar(admin, { pessoas: [{ id: resp.usuarioId, ver: true }], ...atividade(resp.usuarioId, [{ acao: "produtos:excluir", quantidade: 2 }]) });
    const velha = await pedir(admin.cookie, "PUT", `/api/agenda/compromissos/${t.id}`, { versao: 1, grupoId: "lista-loja", titulo: "Atualizar o mix", vinculoTela: TELA, vinculoTitulo: "MER - Produtos", pessoas: [{ id: resp.usuarioId, ver: true }], subtarefas: [{ id: t.subtarefas[0]?.id, titulo: "Inativar", concluida: false }] });
    expect(velha.statusCode, velha.body).toBe(200);
    expect(velha.json().data.subtarefas[0]?.acoes).toMatchObject([{ acao: "produtos:excluir", quantidade: 2 }]);
  });
});

describe("agenda: ação geral \"Salvar algo nesta tela\" (P-53, 26/11/2026)", () => {
  it("conta só para a atividade do compromisso ligado à tela em que a pessoa salvou; sem a tela é recusada", async () => {
    const { gestor: admin, resp } = await cenario();
    const OUTRA = "#/saidas-despesas/lancamentos/vz-lan-des-despesas";
    const pessoas = [{ id: resp.usuarioId, ver: true }];
    const aqui = await criar(admin, { data: hoje(), pessoas, ...atividade(resp.usuarioId, [{ acao: "tela:salvar", quantidade: 2 }]) });
    const la = await criar(admin, { data: hoje(), vinculoTela: OUTRA, vinculoTitulo: "DES - Despesas", pessoas, ...atividade(resp.usuarioId, [{ acao: "tela:salvar", quantidade: 1 }]) });
    const salvar = (tela?: string) => pedir(resp.cookie, "POST", "/api/agenda/acoes-de-tela", { acao: "tela:salvar", quantidade: 1, ...(tela ? { tela } : {}) });
    expect((await salvar()).statusCode).toBe(400);
    expect((await salvar(TELA)).json().data.tarefas).toMatchObject([{ id: aqui.id, feitas: 1, quantidade: 2, concluiu: false }]);
    expect((await salvar(TELA)).json().data.tarefas).toMatchObject([{ id: aqui.id, feitas: 2, quantidade: 2, concluiu: true }]);
    // A tarefa da outra tela continua esperando.
    const outra = await doItem(resp, la.id);
    expect(outra.concluida).toBe(false);
    expect(outra.subtarefas[0]?.acoes[0]?.feitas).toBe(0);
    expect((await salvar(OUTRA)).json().data.tarefas).toMatchObject([{ id: la.id, feitas: 1, quantidade: 1, concluiu: true }]);
  });
});

describe("agenda: telas do ícone de agendar (P-53)", () => {
  it("o administrador liga e desliga; todos leem; quem não é administrador não muda", async () => {
    const { gestor: admin, resp } = await cenario();
    expect((await pedir(resp.cookie, "GET", "/api/agenda/telas-icone")).json().data.telas).toEqual({});
    const put = await pedir(admin.cookie, "PUT", "/api/agenda/telas-icone", { tela: TELA, mostrar: false });
    expect(put.statusCode, put.body).toBe(200);
    expect((await pedir(resp.cookie, "GET", "/api/agenda/telas-icone")).json().data.telas).toEqual({ [TELA]: false });
    expect((await pedir(admin.cookie, "PUT", "/api/agenda/telas-icone", { tela: TELA, mostrar: true })).statusCode).toBe(200);
    expect((await pedir(resp.cookie, "GET", "/api/agenda/telas-icone")).json().data.telas).toEqual({ [TELA]: true });
    expect((await pedir(resp.cookie, "PUT", "/api/agenda/telas-icone", { tela: TELA, mostrar: false })).statusCode).toBe(403);
    expect((await pedir(admin.cookie, "PUT", "/api/agenda/telas-icone", { tela: "javascript:x", mostrar: false })).statusCode).toBe(400);
  });
});

describe("agenda: foto e áudio no chat do compromisso (P-53)", () => {
  it("áudio (Ogg) vira arquivo e a mensagem aponta para ele; arquivo de outro compromisso é recusado", async () => {
    const { gestor: admin, resp } = await cenario();
    const p = [{ id: resp.usuarioId, responsavel: true, concluir: true }];
    const a = await criar(admin, { titulo: "Com áudio", pessoas: p });
    const b = await criar(admin, { titulo: "Outro", pessoas: p });
    const ogg = Buffer.concat([Buffer.from("OggS"), Buffer.alloc(60, 1)]).toString("base64");
    const arq = await pedir(resp.cookie, "POST", `/api/agenda/compromissos/${a.id}/arquivos`, { nome: "audio.ogg", conteudoBase64: ogg });
    expect(arq.statusCode, arq.body).toBe(201);
    expect(arq.json().data.tipo).toBe("audio/ogg");
    const m = await pedir(resp.cookie, "POST", `/api/agenda/compromissos/${a.id}/mensagens`, { texto: "Áudio", arquivoId: arq.json().data.id });
    expect(m.statusCode, m.body).toBe(201);
    expect(m.json().data.arquivo).toMatchObject({ id: arq.json().data.id, tipo: "audio/ogg" });
    const lidas = (await pedir(admin.cookie, "GET", `/api/agenda/compromissos/${a.id}/mensagens`)).json().data.mensagens;
    expect(lidas.at(-1).arquivo).toMatchObject({ nome: "audio.ogg", tipo: "audio/ogg" });
    expect((await pedir(resp.cookie, "POST", `/api/agenda/compromissos/${b.id}/mensagens`, { texto: "Áudio", arquivoId: arq.json().data.id })).statusCode).toBe(404);
    // Extensão de áudio com conteúdo que não é áudio: recusado.
    expect((await pedir(resp.cookie, "POST", `/api/agenda/compromissos/${a.id}/arquivos`, { nome: "falso.ogg", conteudoBase64: Buffer.from("<html>oi</html>").toString("base64") })).statusCode).toBe(415);
  });
});
