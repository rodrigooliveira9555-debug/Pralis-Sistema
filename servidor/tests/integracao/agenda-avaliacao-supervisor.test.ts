import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { horaLocal } from "../../api/src/agenda/rotina.regras.ts";
import { criarApp } from "./ajuda.ts";
import { ajudaAgenda, novoId, type Conta, type Pool } from "./ajuda-agenda.ts";

// Avaliação da execução pelo supervisor (0017, P-58; Rodrigo 27/11/2026: "o supervisor apenas avalia a execução e fiscaliza
// o prazo e detalhes"): depois de feita a atividade, cada supervisor dá uma nota ao executor; registrada não muda; o gestor
// vê todas e o supervisor a dele; na repetição a nota fica com o retrato da volta. Dados fictícios.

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
const TELA = "#/saidas-mercadorias/cadastros-geral/produtos";
const hoje = () => horaLocal(new Date()).data;
type Nota = { atividadeId?: string; avaliadoId: string; porId: string; papel: string; valor: number; comentario: string };
type Resp = { id: string; origemId: string; subtarefas: Array<{ id: string; concluida: boolean }>; avaliacao: { tipo: string; notas: Nota[] } };

async function criar(c: Conta, extra: object) {
  const r = await pedir(c.cookie, "POST", "/api/agenda/compromissos", { id: novoId(), grupoId: "lista-loja", titulo: "Conferir o estoque", vinculoTela: TELA, vinculoTitulo: "Produtos", ...extra });
  expect(r.statusCode, r.body).toBe(201);
  return r.json().data as Resp;
}
const avaliar = (c: Conta, id: string, corpo: object) => pedir(c.cookie, "POST", `/api/agenda/compromissos/${id}/avaliacoes`, corpo);
const doItem = async (c: Conta, id: string) => ((await agenda(c)).compromissos as Resp[]).find((x) => x.id === id)!;

describe("agenda: avaliação da execução pelo supervisor (0017)", () => {
  it("só depois de feita; só o supervisor; o executor não se avalia; registrada não muda; quem vê o quê", async () => {
    const { gestor, resp, leitor, fora } = await cenario();
    const pessoas = [{ id: resp.usuarioId, ver: true }, { id: leitor.usuarioId, ver: true }, { id: fora.usuarioId, ver: true }];
    const c = await criar(gestor, { pessoas, subtarefas: [{ titulo: "Contar a prateleira", executorId: resp.usuarioId, supervisorIds: [leitor.usuarioId, resp.usuarioId] }] });
    const a = c.subtarefas[0]!;
    // Antes de feita: recusa.
    expect((await avaliar(leitor, c.id, { atividadeId: a.id, valor: 5 })).statusCode).toBe(400);
    expect((await pedir(resp.cookie, "PUT", `/api/agenda/compromissos/${c.id}/subtarefas/${a.id}`, { concluida: true })).statusCode).toBe(200);
    // Quem não é supervisor: 403 (o executor nunca é supervisor da própria atividade). Nota fora da escala: 400.
    expect((await avaliar(fora, c.id, { atividadeId: a.id, valor: 5 })).statusCode).toBe(403);
    expect((await avaliar(resp, c.id, { atividadeId: a.id, valor: 5 })).statusCode).toBe(403);
    expect((await avaliar(leitor, c.id, { atividadeId: a.id, valor: 9 })).statusCode).toBe(400);
    // Sem avaliação no compromisso, a nota é em estrelas (1 a 5).
    const r = await avaliar(leitor, c.id, { atividadeId: a.id, valor: 4, comentario: "Contou tudo, faltou etiquetar." });
    expect(r.statusCode, r.body).toBe(201);
    expect((r.json().data as Resp).avaliacao.notas).toMatchObject([{ atividadeId: a.id, avaliadoId: resp.usuarioId, porId: leitor.usuarioId, papel: "supervisor", valor: 4 }]);
    expect((await avaliar(leitor, c.id, { atividadeId: a.id, valor: 5 })).statusCode).toBe(409);
    const tipo = ((await pool.query(`SELECT tipo FROM agenda_avaliacoes WHERE compromisso_id = $1`, [c.id])).rows as Array<{ tipo: string }>)[0]?.tipo;
    expect(tipo).toBe("estrelas");
    // O gestor vê a nota; o executor e quem só vê, não.
    expect((await doItem(gestor, c.id)).avaliacao.notas).toHaveLength(1);
    expect((await doItem(resp, c.id)).avaliacao.notas).toHaveLength(0);
    expect((await doItem(fora, c.id)).avaliacao.notas).toHaveLength(0);
  });

  it("na repetição, avalia na ocorrência concluída; a nota do supervisor não ocupa o lugar da do gestor", async () => {
    const { gestor, resp, leitor } = await cenario();
    const pessoas = [{ id: resp.usuarioId, ver: true, responsavel: true }, { id: leitor.usuarioId, ver: true }];
    const c = await criar(gestor, { pessoas, data: hoje(), repeticao: { tipo: "semana" }, avaliacaoTipo: "nps", subtarefas: [{ titulo: "Contar", executorId: resp.usuarioId, supervisorIds: [leitor.usuarioId] }, { titulo: "Conferir" }] });
    const [a, b] = c.subtarefas;
    expect((await pedir(resp.cookie, "PUT", `/api/agenda/compromissos/${c.id}/subtarefas/${a!.id}`, { concluida: true })).statusCode).toBe(200);
    // No compromisso que repete, as atividades voltam a zero a cada volta: a nota espera o retrato da ocorrência.
    const cedo = await avaliar(leitor, c.id, { atividadeId: a!.id, valor: 9 });
    expect(cedo.statusCode).toBe(400);
    expect(cedo.json().title).toContain("ocorrência concluída");
    const fim = await pedir(gestor.cookie, "PUT", `/api/agenda/compromissos/${c.id}/subtarefas/${b!.id}`, { concluida: true });
    expect(fim.statusCode, fim.body).toBe(200);
    const retrato = ((await agenda(gestor)).compromissos as Resp[]).find((x) => x.origemId === c.id)!;
    const r = await avaliar(leitor, retrato.id, { atividadeId: a!.id, valor: 9 });
    expect(r.statusCode, r.body).toBe(201);
    expect((r.json().data as Resp).avaliacao.notas).toMatchObject([{ atividadeId: a!.id, papel: "supervisor", valor: 9 }]);
    // O gestor ainda avalia o responsável no retrato.
    const g = await avaliar(gestor, retrato.id, { avaliadoId: resp.usuarioId, valor: 8 });
    expect(g.statusCode, g.body).toBe(201);
  });

  it("nota do gestor ao fornecedor/prestador (0021): só o gestor, depois de feita, uma vez; todos que veem o compromisso veem a nota", async () => {
    const { gestor, resp, leitor } = await cenario();
    const pessoas = [{ id: resp.usuarioId, ver: true }, { id: leitor.usuarioId, ver: true }];
    const c = await criar(gestor, { pessoas, subtarefas: [{ titulo: "Consertar o forno", executorId: resp.usuarioId, terceiroTipo: "prestador", terceiroId: "prest-forno" }, { titulo: "Limpar" }] });
    const [a, b] = c.subtarefas;
    const nota = (conta: typeof gestor, atividadeId: string, valor: number) => pedir(conta.cookie, "POST", `/api/agenda/compromissos/${c.id}/avaliacoes-terceiro`, { atividadeId, valor, comentario: "Chegou no horário." });
    expect((await nota(gestor, a!.id, 5)).statusCode).toBe(400); // antes de feita
    expect((await pedir(resp.cookie, "PUT", `/api/agenda/compromissos/${c.id}/subtarefas/${a!.id}`, { concluida: true })).statusCode).toBe(200);
    expect((await nota(resp, a!.id, 5)).statusCode).toBe(403); // só o gestor
    expect((await nota(gestor, b!.id, 5)).statusCode).toBe(400); // sem fornecedor/prestador
    expect((await nota(gestor, a!.id, 9)).statusCode).toBe(400); // fora da escala (estrelas)
    const r = await nota(gestor, a!.id, 4);
    expect(r.statusCode, r.body).toBe(201);
    expect((r.json().data as { subtarefas: Array<{ avaliacaoTerceiro: unknown }> }).subtarefas[0]!.avaliacaoTerceiro).toMatchObject({ terceiroTipo: "prestador", terceiroId: "prest-forno", tipo: "estrelas", valor: 4, porId: gestor.usuarioId });
    expect((await nota(gestor, a!.id, 5)).statusCode).toBe(409); // não muda
    const doLeitor = ((await agenda(leitor)).compromissos as Array<{ id: string; subtarefas: Array<{ avaliacaoTerceiro: { valor: number } | null }> }>).find((x) => x.id === c.id)!;
    expect(doLeitor.subtarefas[0]!.avaliacaoTerceiro).toMatchObject({ valor: 4 });
  });
});
