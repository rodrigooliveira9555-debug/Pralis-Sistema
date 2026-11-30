import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { criarApp } from "./ajuda.ts";
import { ajudaAgenda, novoId, type Pool } from "./ajuda-agenda.ts";

// Perfis comportamentais (0019, P-67): características da empresa por traço, perfil de cada pessoa, quem combina com a
// atividade e o perfil pedido pela atividade da Agenda. Dados fictícios.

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
type Perfis = { podeEditar: boolean; caracteristicas: Array<{ id: string; traco: string; nome: string; ativa: boolean }>; pessoas: Array<{ usuarioId: string; niveis: Record<string, number>; caracteristicaIds: string[] }> };
const CARACTERISTICAS = [
  { id: "car-foco", traco: "execucao", nome: "Foco no resultado" },
  { id: "car-ritmo", traco: "execucao", nome: "Mantém o ritmo" },
  { id: "car-ideias", traco: "criatividade", nome: "Traz ideias novas" }
];

describe("perfis comportamentais (0019)", () => {
  it("o administrador cadastra características e o perfil das pessoas; quem não edita vê só o seu e não muda; nada se apaga", async () => {
    const { gestor, resp, leitor } = await cenario();
    // Conta já configurada sem cargo (sem "gerenciar pessoas"): não muda perfis.
    await pool.query(`UPDATE perfis_usuarios SET acessos_configurados_em = now() WHERE usuario_id = $1`, [resp.usuarioId]);
    expect((await pedir(resp.cookie, "PUT", "/api/perfis/caracteristicas", { caracteristicas: CARACTERISTICAS })).statusCode).toBe(403);
    const r = await pedir(gestor.cookie, "PUT", "/api/perfis/caracteristicas", { caracteristicas: CARACTERISTICAS });
    expect(r.statusCode, r.body).toBe(200);
    expect((r.json().data as Perfis).caracteristicas.map((c) => c.nome)).toEqual(["Foco no resultado", "Mantém o ritmo", "Traz ideias novas"]);
    // Nome repetido no mesmo traço e troca de traço: recusados. Tirar da lista = inativa (nada se apaga).
    expect((await pedir(gestor.cookie, "PUT", "/api/perfis/caracteristicas", { caracteristicas: [...CARACTERISTICAS, { id: "car-x", traco: "execucao", nome: "foco no resultado" }] })).statusCode).toBe(400);
    expect((await pedir(gestor.cookie, "PUT", "/api/perfis/caracteristicas", { caracteristicas: [{ ...CARACTERISTICAS[0], traco: "conexao" }] })).statusCode).toBe(400);
    const menos = await pedir(gestor.cookie, "PUT", "/api/perfis/caracteristicas", { caracteristicas: CARACTERISTICAS.slice(0, 2) });
    expect((menos.json().data as Perfis).caracteristicas.find((c) => c.id === "car-ideias")).toMatchObject({ ativa: false });

    const p = await pedir(gestor.cookie, "PUT", `/api/perfis/pessoas/${resp.usuarioId}`, { niveis: { execucao: 5, criatividade: 2 }, caracteristicaIds: ["car-foco"] });
    expect(p.statusCode, p.body).toBe(200);
    expect((await pedir(gestor.cookie, "PUT", `/api/perfis/pessoas/${resp.usuarioId}`, { niveis: { execucao: 9 } })).statusCode).toBe(400);
    expect((await pedir(gestor.cookie, "PUT", `/api/perfis/pessoas/${resp.usuarioId}`, { caracteristicaIds: ["car-inexistente"] })).statusCode).toBe(400);
    expect((await pedir(resp.cookie, "PUT", `/api/perfis/pessoas/${resp.usuarioId}`, { niveis: { execucao: 1 } })).statusCode).toBe(403);
    // Quem não edita vê só o próprio perfil.
    const dele = (await pedir(resp.cookie, "GET", "/api/perfis")).json().data as Perfis;
    expect(dele.podeEditar).toBe(false);
    expect(dele.pessoas.map((x) => x.usuarioId)).toEqual([resp.usuarioId]);
    expect(dele.pessoas[0]).toMatchObject({ niveis: { execucao: 5, criatividade: 2, conexao: 0 }, caracteristicaIds: ["car-foco"] });
    expect(((await pedir(gestor.cookie, "GET", "/api/perfis")).json().data as Perfis).pessoas.map((x) => x.usuarioId)).toEqual(expect.arrayContaining([gestor.usuarioId, resp.usuarioId, leitor.usuarioId]));
  });

  it("sugere quem combina (só a nota sai) e a atividade da Agenda guarda o perfil que pede", async () => {
    const { gestor, resp, leitor } = await cenario();
    await pedir(gestor.cookie, "PUT", "/api/perfis/caracteristicas", { caracteristicas: CARACTERISTICAS });
    await pedir(gestor.cookie, "PUT", `/api/perfis/pessoas/${resp.usuarioId}`, { niveis: { execucao: 5 }, caracteristicaIds: ["car-foco", "car-ritmo"] });
    await pedir(gestor.cookie, "PUT", `/api/perfis/pessoas/${leitor.usuarioId}`, { niveis: { execucao: 1 }, caracteristicaIds: [] });
    const s = await pedir(leitor.cookie, "POST", "/api/perfis/sugestao", { caracteristicaIds: ["car-foco", "car-ritmo"], candidatos: [leitor.usuarioId, resp.usuarioId, gestor.usuarioId] });
    expect(s.statusCode, s.body).toBe(200);
    expect(s.json().data).toEqual([
      { usuarioId: resp.usuarioId, pontos: 100, caracteristicas: 2, deCaracteristicas: 2 },
      { usuarioId: leitor.usuarioId, pontos: 8, caracteristicas: 0, deCaracteristicas: 2 },
      { usuarioId: gestor.usuarioId, pontos: 0, caracteristicas: 0, deCaracteristicas: 2 }
    ]);
    expect(Object.keys(s.json().data[0])).not.toContain("niveis");

    const c = await pedir(gestor.cookie, "POST", "/api/agenda/compromissos", {
      id: novoId(), grupoId: "lista-loja", titulo: "Organizar o estoque",
      subtarefas: [{ titulo: "Contar", perfilTracos: ["execucao", "planejamento"], perfilCaracteristicas: ["car-foco"] }]
    });
    expect(c.statusCode, c.body).toBe(201);
    const a = c.json().data.subtarefas[0];
    expect(a).toMatchObject({ perfilTracos: ["execucao", "planejamento"], perfilCaracteristicas: ["car-foco"] });
    // Sem o campo (tela antiga), fica; traço fora da lista é recusado.
    const velha = await pedir(gestor.cookie, "PUT", `/api/agenda/compromissos/${c.json().data.id}`, { versao: 1, grupoId: "lista-loja", titulo: "Organizar o estoque", subtarefas: [{ id: a.id, titulo: "Contar" }] });
    expect(velha.json().data.subtarefas[0]).toMatchObject({ perfilTracos: ["execucao", "planejamento"] });
    expect((await pedir(gestor.cookie, "PUT", `/api/agenda/compromissos/${c.json().data.id}`, { versao: 2, grupoId: "lista-loja", titulo: "x", subtarefas: [{ id: a.id, titulo: "Contar", perfilTracos: ["paciencia"] }] })).statusCode).toBe(400);
  });
});
