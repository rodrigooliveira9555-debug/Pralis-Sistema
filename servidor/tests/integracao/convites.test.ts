import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { criarApp, ORIGEM } from "./ajuda.ts";
import { ajudaAgenda, type Pool } from "./ajuda-agenda.ts";

// Link de cadastro externo do fornecedor (0023, P-29). Dados fictícios: o CNPJ e o CPF abaixo são números de exemplo
// com dígito verificador certo, não de ninguém.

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

const { logado, pedir } = ajudaAgenda(() => app, () => pool);
const publico = (method: "GET" | "POST", token: string, payload?: object) =>
  app.inject({ method, url: "/api/publico/convite", headers: { origin: ORIGEM, "x-convite-token": token }, ...(payload ? { payload } : {}) });

const CADASTRO = {
  tipoPessoa: "juridica", categorias: ["produto"], nome: "Moinho Exemplo", razaoSocial: "Moinho Exemplo Ltda", documento: "11.222.333/0001-81",
  contatoNome: "Atendente Exemplo", whatsapp: "(11) 90000-0000", email: "vendas@exemplo.invalid",
  endereco: { cep: "01000-000", logradouro: "Rua Exemplo", numero: "10", complemento: "", bairro: "Centro", cidade: "São Paulo", uf: "SP" }
};

describe("link de cadastro do fornecedor (0023)", () => {
  it("quem grava no Compras gera o link; o fornecedor abre e envia uma vez; quem aprova recebe os dados e eles saem do servidor", async () => {
    const adm = await logado("administrador");
    const semCargo = await logado("usuario", adm.empresaNome);
    expect((await pedir(semCargo.cookie, "POST", "/api/convites", { canal: "whatsapp", prazo: { tipo: "dias-uteis", dias: 3 } })).statusCode).toBe(403);
    expect((await pedir(semCargo.cookie, "GET", "/api/convites")).statusCode).toBe(403);

    const c = await pedir(adm.cookie, "POST", "/api/convites", { canal: "whatsapp", prazo: { tipo: "dias-uteis", dias: 3 } });
    expect(c.statusCode, c.body).toBe(200);
    const { token, convite } = c.json().data as { token: string; convite: { id: string; expiraEm: string } };
    expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    // O token não fica no banco: só o resumo.
    const linha = (await pool.query(`SELECT token_hash FROM convites_cadastro WHERE id = $1`, [convite.id])).rows[0];
    expect(linha.token_hash).toMatch(/^[0-9a-f]{64}$/);
    expect(linha.token_hash).not.toContain(token);

    // A página pública, sem login, vê só o nome da empresa e o prazo.
    const aberto = await publico("GET", token);
    expect(aberto.statusCode, aberto.body).toBe(200);
    expect(aberto.json().data).toEqual({ tipo: "fornecedor", empresa: adm.empresaNome, expiraEm: convite.expiraEm });
    expect((await publico("GET", "x".repeat(43))).statusCode).toBe(404);
    expect((await publico("GET", "curto")).statusCode).toBe(400);

    // CNPJ com dígito errado e campo a mais: recusados. Envio certo: uma vez só.
    expect((await publico("POST", token, { ...CADASTRO, documento: "11.222.333/0001-82" })).statusCode).toBe(400);
    expect((await publico("POST", token, { ...CADASTRO, senha: "x" })).statusCode).toBe(400);
    expect((await publico("POST", token, { ...CADASTRO, tipoPessoa: "fisica", documento: "11.222.333/0001-81" })).statusCode).toBe(400);
    const enviado = await publico("POST", token, CADASTRO);
    expect(enviado.statusCode, enviado.body).toBe(200);
    expect((await publico("POST", token, CADASTRO)).statusCode).toBe(410);
    expect((await publico("GET", token)).statusCode).toBe(410);

    const fila = (await pedir(adm.cookie, "GET", "/api/convites")).json().data as Array<{ id: string; situacao: string; dados: typeof CADASTRO | null }>;
    const recebido = fila.find((x) => x.id === convite.id);
    expect(recebido).toMatchObject({ situacao: "recebido", dados: { nome: "Moinho Exemplo", documento: "11.222.333/0001-81" } });

    const ap = await pedir(adm.cookie, "POST", `/api/convites/${convite.id}/decidir`, { aprovar: true });
    expect(ap.statusCode, ap.body).toBe(200);
    expect(ap.json().data).toMatchObject({ situacao: "aprovado", dados: { nome: "Moinho Exemplo" } });
    // Segunda decisão (outro aparelho): recusada, não cria outro fornecedor.
    expect((await pedir(adm.cookie, "POST", `/api/convites/${convite.id}/decidir`, { aprovar: true })).statusCode).toBe(409);
    // Até o aparelho concluir, o aprovado fica na fila com os dados (a internet pode ter caído no meio).
    const pendente = ((await pedir(adm.cookie, "GET", "/api/convites")).json().data as Array<{ id: string; situacao: string; dados: unknown }>).find((x) => x.id === convite.id);
    expect(pendente).toMatchObject({ situacao: "aprovado", dados: { nome: "Moinho Exemplo" } });
    const fim = await pedir(adm.cookie, "POST", `/api/convites/${convite.id}/concluir`);
    expect(fim.statusCode, fim.body).toBe(200);
    expect((await pedir(adm.cookie, "POST", `/api/convites/${convite.id}/concluir`)).statusCode).toBe(200);
    const depois = (await pool.query(`SELECT situacao, dados FROM convites_cadastro WHERE id = $1`, [convite.id])).rows[0];
    expect(depois).toEqual({ situacao: "aprovado", dados: {} });
    expect(((await pedir(adm.cookie, "GET", "/api/convites")).json().data as Array<{ id: string }>).some((x) => x.id === convite.id)).toBe(false);
  });

  it("pessoa física com CPF; recusar apaga os dados; cancelar fecha o link; vencido não aceita; outra empresa não vê nem decide", async () => {
    const adm = await logado("administrador");
    const outra = await logado("administrador");
    const { token, convite } = (await pedir(adm.cookie, "POST", "/api/convites", { canal: "link", prazo: { tipo: "dias-uteis", dias: 1 } })).json().data;
    const pf = { ...CADASTRO, tipoPessoa: "fisica", razaoSocial: "", documento: "529.982.247-25" };
    expect((await publico("POST", token, pf)).statusCode).toBe(200);
    expect(((await pedir(outra.cookie, "GET", "/api/convites")).json().data as unknown[]).length).toBe(0);
    expect((await pedir(outra.cookie, "POST", `/api/convites/${convite.id}/decidir`, { aprovar: true })).statusCode).toBe(404);
    const rec = await pedir(adm.cookie, "POST", `/api/convites/${convite.id}/decidir`, { aprovar: false });
    expect(rec.json().data).toEqual({ situacao: "recusado", dados: null });
    expect((await pedir(adm.cookie, "POST", `/api/convites/${convite.id}/concluir`)).statusCode).toBe(409);
    expect((await pool.query(`SELECT dados FROM convites_cadastro WHERE id = $1`, [convite.id])).rows[0].dados).toEqual({});

    const c2 = (await pedir(adm.cookie, "POST", "/api/convites", { canal: "email", prazo: { tipo: "dias-uteis", dias: 5 } })).json().data;
    expect((await pedir(adm.cookie, "POST", `/api/convites/${c2.convite.id}/cancelar`)).statusCode).toBe(200);
    expect((await publico("GET", c2.token)).statusCode).toBe(410);
    expect((await publico("POST", c2.token, CADASTRO)).statusCode).toBe(410);

    const c3 = (await pedir(adm.cookie, "POST", "/api/convites", { canal: "sms", prazo: { tipo: "dias-uteis", dias: 1 } })).json().data;
    await pool.query(`UPDATE convites_cadastro SET expira_em = now() - interval '1 minute' WHERE id = $1`, [c3.convite.id]);
    expect((await publico("POST", c3.token, CADASTRO)).statusCode).toBe(410);
    expect(((await pedir(adm.cookie, "GET", "/api/convites")).json().data as Array<{ id: string }>).some((x) => x.id === c3.convite.id)).toBe(false);

    // Prazo no passado ou longe demais: recusado.
    expect((await pedir(adm.cookie, "POST", "/api/convites", { canal: "link", prazo: { tipo: "data", data: "2020-01-01", hora: "" } })).statusCode).toBe(400);
  });

  it("a página pública não escreve sem a origem do site e não aceita corpo grande", async () => {
    const adm = await logado("administrador");
    const { token } = (await pedir(adm.cookie, "POST", "/api/convites", { canal: "link", prazo: { tipo: "dias-uteis", dias: 1 } })).json().data;
    const fora = await app.inject({ method: "POST", url: "/api/publico/convite", headers: { origin: "https://outro.invalid", "x-convite-token": token }, payload: CADASTRO });
    expect(fora.statusCode).toBe(403);
    const grande = await publico("POST", token, { ...CADASTRO, razaoSocial: "x".repeat(40 * 1024) });
    expect(grande.statusCode).toBe(413);
    expect((await publico("POST", token, CADASTRO)).statusCode).toBe(200);
    // Sem o cabeçalho (o token no endereço não vale): recusado sem chegar ao banco.
    expect((await app.inject({ method: "GET", url: "/api/publico/convite", headers: { origin: ORIGEM } })).statusCode).toBe(400);
    expect((await app.inject({ method: "GET", url: `/api/publico/convite/${token}`, headers: { origin: ORIGEM } })).statusCode).not.toBe(200);
  });
});
