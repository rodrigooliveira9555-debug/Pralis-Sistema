import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { horaLocal } from "../../api/src/agenda/rotina.regras.ts";
import { criarApp } from "./ajuda.ts";
import { ajudaAgenda, novoId, type Pool } from "./ajuda-agenda.ts";

// P-97, entrega 8.3: a Agenda das telas novas (GET /api/agenda/tela). O mesmo filtro do aviso do site antigo (servidor/telas-site/src/base/agenda/rotina.ts):
// as tarefas abertas ligadas à tela, de hoje ou atrasadas, que a pessoa pode concluir; as listas para agendar; o ícone ligado ou não.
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

const { cenario, pedir } = ajudaAgenda(() => app, () => pool);
const TELA = "#/saidas-mercadorias/lancamentos-producao/producao-mapa";
const hoje = () => horaLocal(new Date()).data;
const somar = (dia: string, n: number) => {
  const d = new Date(dia + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

describe("a Agenda da tela (telas novas)", () => {
  it("só as tarefas abertas desta tela, de hoje ou atrasadas; o ícone e as listas", async () => {
    const { gestor, fora } = await cenario();
    const criar = async (extra: object) => {
      const r = await pedir(gestor.cookie, "POST", "/api/agenda/compromissos", { id: novoId(), grupoId: "lista-loja", titulo: "Conferir o mapa", vinculoTela: TELA, vinculoTitulo: "MER - Mapa de Produção", ...extra });
      expect(r.statusCode, r.body).toBe(201);
      return r.json().data as { id: string };
    };
    const deHoje = await criar({ titulo: "Hoje", data: hoje() });
    await criar({ titulo: "Atrasada", data: somar(hoje(), -2) });
    await criar({ titulo: "Amanhã", data: somar(hoje(), 1) });
    await criar({ titulo: "Outra tela", data: hoje(), vinculoTela: "#/saidas-mercadorias/lancamentos-producao/producao-pedidos" });
    const ler = async (cookie: string) => {
      const r = await pedir(cookie, "GET", "/api/agenda/tela?endereco=" + encodeURIComponent(TELA));
      expect(r.statusCode, r.body).toBe(200);
      return r.json().data as { tarefas: { id: string; titulo: string; atrasada: boolean; podeConcluir: boolean }[]; listas: { id: string }[]; iconeLigado: boolean; noServidor: boolean };
    };
    const d = await ler(gestor.cookie);
    expect([d.noServidor, d.iconeLigado]).toEqual([true, true]);
    expect(d.tarefas.map((t) => [t.titulo, t.atrasada, t.podeConcluir]).sort()).toEqual([["Atrasada", true, true], ["Hoje", false, true]]);
    expect(d.listas.map((l) => l.id)).toContain("lista-loja");
    // Concluída: sai do aviso.
    expect((await pedir(gestor.cookie, "POST", `/api/agenda/compromissos/${deHoje.id}/conclusao`, { concluida: true })).statusCode).toBe(200);
    expect((await ler(gestor.cookie)).tarefas.map((t) => t.titulo)).toEqual(["Atrasada"]);
    // Quem não vê a tarefa não recebe nada dela.
    expect((await ler(fora.cookie)).tarefas).toEqual([]);
    // O administrador desliga o ícone desta tela: a tela fica sem o ícone.
    expect((await pedir(gestor.cookie, "PUT", "/api/agenda/telas-icone", { tela: TELA, mostrar: false })).statusCode).toBe(200);
    expect((await ler(gestor.cookie)).iconeLigado).toBe(false);
    // Endereço que não é de tela: recusa.
    expect((await pedir(gestor.cookie, "GET", "/api/agenda/tela?endereco=" + encodeURIComponent("javascript:x"))).statusCode).toBe(400);
  });
});
