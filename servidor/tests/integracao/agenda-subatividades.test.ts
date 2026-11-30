import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { horaLocal } from "../../api/src/agenda/rotina.regras.ts";
import { criarApp } from "./ajuda.ts";
import { ajudaAgenda, novoId, type Conta, type Pool } from "./ajuda-agenda.ts";

// Subatividades (P-58; Zé 30/11/2026): dentro da atividade, com executor próprio ('' = o da atividade) e prazo; concluem
// o executor dela, o da atividade ou quem conclui o compromisso (sem tela, com prova); a última subatividade (com as ações
// da atividade na quantidade) conclui a atividade. Dados fictícios.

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
const PNG = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=";
const TELA = "#/saidas-mercadorias/cadastros-geral/compras-produtos";
const hoje = () => horaLocal(new Date()).data;
type Sub = { id: string; titulo: string; concluida: boolean; executorId: string; prazoDias: number | null; prazoHora: string; concluidaPor: string };
type Ativ = { id: string; titulo: string; concluida: boolean; executorId: string; subatividades: Sub[] };
type Resp = { id: string; versao: number; concluida: boolean; data: string; subtarefas: Ativ[] };

async function criar(c: Conta, extra: object) {
  const r = await pedir(c.cookie, "POST", "/api/agenda/compromissos", { id: novoId(), grupoId: "lista-loja", titulo: "Reforma da sala", ...extra });
  expect(r.statusCode, r.body).toBe(201);
  return r.json().data as Resp;
}
const marcarSa = (conta: Conta, c: Resp, a: Ativ, sa: Sub, corpo: object) =>
  pedir(conta.cookie, "PUT", `/api/agenda/compromissos/${c.id}/subtarefas/${a.id}/subatividades/${sa.id}`, corpo);

describe("agenda: subatividades (P-58)", () => {
  it("grava com executor e prazo; sem executor é o da atividade; a tela antiga não apaga; tirar das Pessoas quem é executor é recusado", async () => {
    const { gestor, resp, leitor } = await cenario();
    const pessoas = [{ id: resp.usuarioId, ver: true }, { id: leitor.usuarioId, ver: true }];
    const c = await criar(gestor, { pessoas, subtarefas: [{ titulo: "Mudar o roteador", executorId: resp.usuarioId, subatividades: [{ titulo: "Ligar para a empresa", executorId: leitor.usuarioId, prazoDias: 1, prazoHora: "10:00" }, { titulo: "Comprar cabo" }] }] });
    const [a] = c.subtarefas;
    expect(a!.subatividades[0]).toMatchObject({ titulo: "Ligar para a empresa", executorId: leitor.usuarioId, prazoDias: 1, prazoHora: "10:00", concluida: false });
    expect(a!.subatividades[1]).toMatchObject({ titulo: "Comprar cabo", executorId: resp.usuarioId });
    const velha = await pedir(gestor.cookie, "PUT", `/api/agenda/compromissos/${c.id}`, { versao: 1, grupoId: "lista-loja", titulo: "Reforma da sala", pessoas, subtarefas: [{ id: a!.id, titulo: "Mudar o roteador", concluida: false }] });
    expect(velha.statusCode, velha.body).toBe(200);
    expect((velha.json().data as Resp).subtarefas[0]!.subatividades.map((x) => x.titulo)).toEqual(["Ligar para a empresa", "Comprar cabo"]);
    const sem = await pedir(gestor.cookie, "PUT", `/api/agenda/compromissos/${c.id}`, { versao: 2, grupoId: "lista-loja", titulo: "Reforma da sala", pessoas: [{ id: resp.usuarioId, ver: true }], subtarefas: [{ id: a!.id, titulo: "Mudar o roteador", concluida: false }] });
    expect(sem.statusCode).toBe(400);
    expect(sem.json().title).toContain("Ligar para a empresa");
  });

  it("concluem o executor dela, o da atividade ou quem conclui; sem tela pede prova; a última conclui a atividade e o compromisso", async () => {
    const { gestor, resp, leitor, fora } = await cenario();
    const c = await criar(gestor, { pessoas: [{ id: resp.usuarioId, ver: true }, { id: leitor.usuarioId, ver: true }], subtarefas: [{ titulo: "Mudar o roteador", executorId: resp.usuarioId, subatividades: [{ titulo: "Ligar para a empresa", executorId: leitor.usuarioId }, { titulo: "Comprar cabo" }] }] });
    const a = c.subtarefas[0]!;
    const [ligar, cabo] = a.subatividades;
    // Quem está fora do compromisso nem o vê (404, não revela que existe).
    expect((await marcarSa(fora, c, a, ligar!, { concluida: true })).statusCode).toBe(404);
    const semProva = await marcarSa(leitor, c, a, ligar!, { concluida: true });
    expect(semProva.statusCode).toBe(400);
    expect(semProva.json().title).toContain("prove");
    const arq = await pedir(leitor.cookie, "POST", `/api/agenda/compromissos/${c.id}/arquivos`, { nome: "feito.png", conteudoBase64: PNG });
    expect(arq.statusCode, arq.body).toBe(201);
    const r1 = await marcarSa(leitor, c, a, ligar!, { concluida: true, provaArquivoId: arq.json().data.id });
    expect(r1.statusCode, r1.body).toBe(200);
    expect((r1.json().data as Resp).subtarefas[0]).toMatchObject({ concluida: false, subatividades: [{ concluida: true, concluidaPor: leitor.usuarioId }, { concluida: false }] });
    // O executor da atividade conclui a outra subatividade: era a última — a atividade e o compromisso concluem.
    const arq2 = await pedir(resp.cookie, "POST", `/api/agenda/compromissos/${c.id}/arquivos`, { nome: "cabo.png", conteudoBase64: PNG });
    const r2 = await marcarSa(resp, c, a, cabo!, { concluida: true, provaArquivoId: arq2.json().data.id });
    expect(r2.statusCode, r2.body).toBe(200);
    expect(r2.json().data).toMatchObject({ concluida: true, subtarefas: [{ concluida: true }] });
  });

  it("com ações: a atividade só conclui quando as ações chegam na quantidade E as subatividades terminam; a repetição zera tudo", async () => {
    const { gestor, resp } = await cenario();
    const c = await criar(gestor, {
      data: hoje(), repeticao: { tipo: "semana" }, vinculoTela: TELA, vinculoTitulo: "MER - Produtos", pessoas: [{ id: resp.usuarioId, ver: true }],
      subtarefas: [{ titulo: "Atualizar o mix", executorId: resp.usuarioId, acoes: [{ acao: "produtos:excluir", quantidade: 1 }], subatividades: [{ titulo: "Avisar a loja" }] }]
    });
    const a = c.subtarefas[0]!;
    const feita = (await pedir(resp.cookie, "POST", "/api/agenda/acoes-de-tela", { acao: "produtos:excluir", quantidade: 1 })).json().data.tarefas;
    expect(feita).toMatchObject([{ id: c.id, feitas: 1, concluiu: false }]);
    // Com tela ligada, a subatividade conclui sem prova; era o que faltava: a atividade (e o compromisso, que repete) concluem.
    const r = await marcarSa(resp, c, a, a.subatividades[0]!, { concluida: true });
    expect(r.statusCode, r.body).toBe(200);
    const depois = r.json().data as Resp;
    expect(depois.data > hoje()).toBe(true);
    expect(depois.subtarefas[0]).toMatchObject({ concluida: false, subatividades: [{ concluida: false }] });
    const copia = (await agenda(gestor)).compromissos.find((x: { origemId: string }) => x.origemId === c.id) as Resp;
    expect(copia.subtarefas[0]).toMatchObject({ concluida: true, subatividades: [{ concluida: true }] });
  });

  it("fornecedor ou prestador ligado à atividade (P-58 (d)): pelo id, sem o campo fica, tipo sem id = nenhum, formato ruim é recusado", async () => {
    const { gestor } = await cenario();
    const c = await criar(gestor, { subtarefas: [{ titulo: "Consertar o forno", terceiroTipo: "prestador", terceiroId: "prest-123" }, { titulo: "Comprar a peça", terceiroTipo: "fornecedor", terceiroId: "" }] });
    expect(c.subtarefas[0]).toMatchObject({ terceiroTipo: "prestador", terceiroId: "prest-123" });
    expect(c.subtarefas[1]).toMatchObject({ terceiroTipo: "", terceiroId: "" });
    const velha = await pedir(gestor.cookie, "PUT", `/api/agenda/compromissos/${c.id}`, { versao: c.versao, grupoId: "lista-loja", titulo: "Reforma da sala", subtarefas: c.subtarefas.map((s) => ({ id: s.id, titulo: s.titulo })) });
    expect(velha.statusCode, velha.body).toBe(200);
    expect((velha.json().data as Resp).subtarefas[0]).toMatchObject({ terceiroTipo: "prestador", terceiroId: "prest-123" });
    const ruim = await pedir(gestor.cookie, "PUT", `/api/agenda/compromissos/${c.id}`, { versao: c.versao + 1, grupoId: "lista-loja", titulo: "Reforma da sala", subtarefas: [{ id: c.subtarefas[0]!.id, titulo: "x", terceiroTipo: "cliente", terceiroId: "a b" }] });
    expect(ruim.statusCode).toBe(400);
  });
});
