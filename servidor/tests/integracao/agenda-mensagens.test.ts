import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { criarApp } from "./ajuda.ts";
import { ajudaAgenda, novoId, type Conta, type Pool } from "./ajuda-agenda.ts";

// Mensagens da Agenda (P-58, migration 0015; decisões do Zé de 30/11/2026): chat de cada atividade (quem vê o compromisso
// vê e escreve), aba Mensagens (grupos e chats com a última mensagem) e atividade criada pelo chat (gestor, quem edita ou,
// no chat de uma atividade, o executor dela). Dados fictícios.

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

const { cenario, pedir } = ajudaAgenda(() => app, () => pool);
type Atividade = { id: string; titulo: string; executorId: string; prazoDias: number | null; prazoHora: string };

/** Compromisso com o responsável (só vê, não edita) como executor de uma atividade e o leitor só vendo. */
async function compromisso(gestor: Conta, resp: Conta, leitor: Conta) {
  const r = await pedir(gestor.cookie, "POST", "/api/agenda/compromissos", {
    id: novoId(), grupoId: "lista-loja", titulo: "Reforma da sala", data: "2026-12-07",
    pessoas: [{ id: resp.usuarioId, ver: true }, { id: leitor.usuarioId, ver: true }],
    subtarefas: [{ titulo: "Mudar o roteador", executorId: resp.usuarioId }, { titulo: "Comprar tinta" }]
  });
  expect(r.statusCode, r.body).toBe(201);
  return r.json().data as { id: string; subtarefas: Atividade[] };
}
const chatDe = (c: string, a = "") => `/api/agenda/compromissos/${c}${a ? "/atividades/" + a : ""}`;

describe("agenda: chat de cada atividade (0015)", () => {
  it("cada atividade tem o seu chat; quem vê o compromisso escreve; não lidas por chat; atividade que não existe é 404", async () => {
    const { gestor, resp, leitor, fora } = await cenario();
    const c = await compromisso(gestor, resp, leitor);
    const [roteador] = c.subtarefas;
    const m = await pedir(leitor.cookie, "POST", chatDe(c.id, roteador!.id) + "/mensagens", { texto: "Precisa de cabo novo?" });
    expect(m.statusCode, m.body).toBe(201);
    // O chat da atividade é separado do chat do compromisso.
    expect((await pedir(resp.cookie, "GET", chatDe(c.id, roteador!.id) + "/mensagens")).json().data.mensagens.map((x: { texto: string }) => x.texto)).toEqual(["Precisa de cabo novo?"]);
    expect((await pedir(resp.cookie, "GET", chatDe(c.id) + "/mensagens")).json().data.mensagens).toEqual([]);
    const nl = (await pedir(resp.cookie, "GET", "/api/agenda/chat/nao-lidas")).json().data;
    expect(nl.naoLidas).toEqual({ [c.id]: 1 });
    expect(nl.porChat).toEqual({ [c.id + "|" + roteador!.id]: 1 });
    expect((await pedir(resp.cookie, "POST", chatDe(c.id, roteador!.id) + "/leitura", {})).statusCode).toBe(200);
    expect((await pedir(resp.cookie, "GET", "/api/agenda/chat/nao-lidas")).json().data.naoLidas).toEqual({});
    expect((await pedir(resp.cookie, "GET", chatDe(c.id, "sub-nao-existe") + "/mensagens")).statusCode).toBe(404);
    expect((await pedir(fora.cookie, "POST", chatDe(c.id, roteador!.id) + "/mensagens", { texto: "oi" })).statusCode).toBe(403);
  });
});

describe("agenda: aba Mensagens (0015)", () => {
  it("lista o grupo e os chats com mensagem (compromisso e atividade), do mais recente, com a última mensagem e as não lidas", async () => {
    const { gestor, resp, leitor } = await cenario();
    const c = await compromisso(gestor, resp, leitor);
    const [roteador] = c.subtarefas;
    await pedir(gestor.cookie, "POST", chatDe(c.id) + "/mensagens", { texto: "Começamos segunda." });
    await pedir(gestor.cookie, "POST", chatDe(c.id, roteador!.id) + "/mensagens", { texto: "O técnico vem às 9h." });
    const conversas = (await pedir(resp.cookie, "GET", "/api/agenda/mensagens/conversas")).json().data.conversas as Array<Record<string, unknown>>;
    expect(conversas.slice(0, 2)).toMatchObject([
      { tipo: "atividade", compromissoId: c.id, atividadeId: roteador!.id, titulo: "Mudar o roteador", subtitulo: "Reforma da sala", ultima: { texto: "O técnico vem às 9h." }, naoLidas: 1 },
      { tipo: "compromisso", compromissoId: c.id, atividadeId: "", titulo: "Reforma da sala", ultima: { texto: "Começamos segunda." }, naoLidas: 1 }
    ]);
    expect(conversas.some((x) => x["tipo"] === "grupo" && x["grupoId"] === "lista-loja")).toBe(true);
  });
});

describe("agenda: atividade criada pelo chat (0015)", () => {
  it("o executor da atividade cria pelo chat dela; quem só vê não cria; o executor precisa estar nas Pessoas; o aviso fica no chat", async () => {
    const { gestor, resp, leitor, fora } = await cenario();
    const c = await compromisso(gestor, resp, leitor);
    const [roteador] = c.subtarefas;
    const criar = (conta: Conta, corpo: object) => pedir(conta.cookie, "POST", chatDe(c.id) + "/atividades-pelo-chat", corpo);
    // Quem só vê, no chat do compromisso: não cria.
    expect((await criar(leitor, { titulo: "Ligar para a empresa", executorId: gestor.usuarioId })).statusCode).toBe(403);
    // Executor de fora das Pessoas: recusado.
    expect((await criar(resp, { origem: roteador!.id, titulo: "X", executorId: fora.usuarioId })).statusCode).toBe(400);
    const r = await criar(resp, { origem: roteador!.id, titulo: "Ligar para a empresa", executorId: gestor.usuarioId, prazoDias: 1, prazoHora: "10:00" });
    expect(r.statusCode, r.body).toBe(201);
    // No chat de uma atividade, o "+" cria uma SUBATIVIDADE dentro dela (P-58, 30/11/2026).
    const dentro = (r.json().data.compromisso.subtarefas as Array<Atividade & { subatividades: Atividade[] }>).find((s) => s.id === roteador!.id)!;
    expect(r.json().data.atividadeId).toBe(roteador!.id);
    expect(dentro.subatividades.find((x) => x.id === r.json().data.subatividadeId)).toMatchObject({ titulo: "Ligar para a empresa", executorId: gestor.usuarioId, prazoDias: 1, prazoHora: "10:00" });
    const msgs = (await pedir(gestor.cookie, "GET", chatDe(c.id, roteador!.id) + "/mensagens")).json().data.mensagens as Array<{ texto: string }>;
    expect(msgs.at(-1)!.texto).toMatch(/^Nova subatividade: "Ligar para a empresa" para .+ · até 08\/12 10:00$/);
    // O gestor cria pelo chat do compromisso.
    expect((await criar(gestor, { titulo: "Comprar rolo", executorId: resp.usuarioId })).statusCode).toBe(201);
  });
});
