import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { comSessao, criarApp, criarConta, entrar } from "./ajuda.ts";

// CNT - Transferências (0110): a Nova Transferência grava no servidor (P-48), em centavos, com as regras do esboço.
let app: FastifyInstance;
beforeAll(async () => {
  app = await criarApp();
});
afterAll(async () => {
  await app.close();
  const { pool } = await import("../../api/src/banco/conexao.ts");
  await pool.end();
});

async function empresaPronta() {
  const admin = await criarConta("administrador");
  const { cookie } = await entrar(app, admin.email, admin.senha);
  await app.inject({
    method: "POST",
    url: "/api/documentos/importacao",
    headers: comSessao(cookie),
    payload: {
      itens: [
        { chave: "cicluz-ti-groups-v1", valor: JSON.stringify({ contas: ["CNT Cofre", "CNT Caixa 1", "CNT Caixa 2", "CNT Antiga"] }) },
        { chave: "cicluz-ti-account-details-v1", valor: JSON.stringify({ "CNT Antiga": { status: "INATIVA" } }) }
      ]
    }
  });
  return { ...admin, cookie };
}
const base = () => ({
  data: "2026-12-22",
  valorCentavos: 5125,
  notasCentavos: 5000,
  moedasCentavos: 125,
  origem: "CNT Cofre",
  destinos: ["CNT Caixa 1"],
  lacreDestino: { comLacre: true, lacreNumero: "001" },
  retornos: [
    { comLacre: true, lacreNumero: "002" },
    { comLacre: false, lacreNumero: null }
  ],
  aceite: { modo: "ambos", dias: 1, horas: "04:30" },
  observacao: "Troco fictício"
});
const lancar = (cookie: string, payload: Record<string, unknown>) =>
  app.inject({ method: "POST", url: "/api/transferencias", headers: comSessao(cookie), payload });

describe("CNT - Transferências", () => {
  it("grava e devolve tudo: centavos, notas e moedas, lacres, retornos, aceite", async () => {
    const { cookie } = await empresaPronta();
    const r = await lancar(cookie, base());
    expect(r.statusCode).toBe(201);
    expect(r.json().data).toMatchObject(base());
    const lista = await app.inject({ method: "GET", url: "/api/transferencias", headers: comSessao(cookie) });
    expect(lista.json().data.transferencias).toHaveLength(1);
    expect(lista.json().data.podeLancar).toBe(true);
  });

  it("vários destinos na ordem escolhida, com a grafia do cadastro", async () => {
    const { cookie } = await empresaPronta();
    const r = await lancar(cookie, { ...base(), destinos: ["cnt caixa 2", "CNT Caixa 1"] });
    expect(r.statusCode).toBe(201);
    expect(r.json().data.destinos).toEqual(["CNT Caixa 2", "CNT Caixa 1"]);
  });

  it.each([
    ["origem igual ao destino", { destinos: ["CNT Cofre"] }],
    ["notas + moedas diferente do valor", { moedasCentavos: 100 }],
    ["valor zero", { valorCentavos: 0, notasCentavos: 0, moedasCentavos: 0 }],
    ["centavos quebrados", { valorCentavos: 10.5 }],
    ["lacres repetidos", { retornos: [{ comLacre: true, lacreNumero: "001" }] }],
    ["com lacre sem o número", { lacreDestino: { comLacre: true, lacreNumero: null } }],
    ["aceite de 366 dias", { aceite: { modo: "dias", dias: 366, horas: null } }],
    ["conta que não existe", { origem: "CNT Inventada" }],
    ["conta inativa", { destinos: ["CNT Antiga"] }]
  ])("recusa %s e não grava", async (_nome, parte) => {
    const { cookie } = await empresaPronta();
    const r = await lancar(cookie, { ...base(), ...parte });
    expect(r.statusCode).toBeGreaterThanOrEqual(400);
    expect(r.statusCode).toBeLessThan(500);
    const lista = await app.inject({ method: "GET", url: "/api/transferencias", headers: comSessao(cookie) });
    expect(lista.json().data.transferencias).toEqual([]);
  });

  it("uma empresa não vê a transferência da outra; sem sessão, 401", async () => {
    const a = await empresaPronta();
    const b = await empresaPronta();
    const id = (await lancar(a.cookie, base())).json().data.id as string;
    const alheia = await app.inject({ method: "GET", url: `/api/transferencias/${id}`, headers: comSessao(b.cookie) });
    expect(alheia.statusCode).toBe(404);
    expect((await app.inject({ method: "GET", url: "/api/transferencias" })).statusCode).toBe(401);
  });

  it("sem a permissão de lançar transferência, 403", async () => {
    const comum = await criarConta("usuario");
    // Conta já configurada e sem cargo: sem acesso (a conta de antes dos cargos tem o acesso antigo, PERMISSOES_SEM_CARGO).
    const { pool } = await import("../../api/src/banco/conexao.ts");
    await pool.query("update perfis_usuarios set acessos_configurados_em = now() where usuario_id = $1", [comum.usuarioId]);
    const { cookie } = await entrar(app, comum.email, comum.senha);
    expect((await lancar(cookie, base())).statusCode).toBe(403);
  });
});
