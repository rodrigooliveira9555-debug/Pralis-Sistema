import { randomBytes } from "node:crypto";
import { diaNegocio, type MapaLoja } from "@cicluz/shared";
import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type * as Conexao from "../../api/src/banco/conexao.ts";
import { comSessao, criarApp, criarConta, entrar } from "./ajuda.ts";

// DES - Mapa da Loja (DP bloco 11, PROVISÓRIO): GET /api/dp/mapa-loja com a estrutura real (lugares, postos, pessoas), as ausências
// das Ocorrências e a presença simulada; sem nenhum posto, a padaria de exemplo. Dados fictícios.
process.env["DADOS_PESSOAIS_CHAVE"] = randomBytes(32).toString("base64");

let app: FastifyInstance;
let pool: typeof Conexao.pool;
let admin: string;
let empresaId: string;
let semAcesso: string;
let vazia: string;
const hoje = diaNegocio(new Date());

function cpfDe(base: string) {
  const d = base.split("").map(Number);
  const dv = (n: number) => {
    let s = 0;
    for (let i = 0; i < n; i++) s += d[i]! * (n + 1 - i);
    const r = (s * 10) % 11;
    return r === 10 ? 0 : r;
  };
  d.push(dv(9));
  d.push(dv(10));
  return d.join("");
}

const arvore = {
  tree: [
    {
      id: "a1",
      name: "Loja",
      children: [
        {
          id: "s1",
          name: "Padaria",
          postos: [{ id: "pt-padeiro", cargoId: "ref:0", horarioId: "", contratacao: "clt", pagamento: "mensalista", vagas: 2 }],
          children: []
        }
      ]
    }
  ],
  history: []
};

const ler = async (cookie: string) => {
  const r = await app.inject({ method: "GET", url: "/api/dp/mapa-loja", headers: comSessao(cookie) });
  return { status: r.statusCode, dados: r.json<{ data: MapaLoja.MapaLojaResposta }>().data };
};

async function pessoa(nome: string, cpf: string, postoId: string | null, turno: string) {
  const r = await app.inject({
    method: "POST",
    url: "/api/dp/colaboradores",
    headers: comSessao(admin),
    payload: { nome, cpf, whatsapp: "(32) 99999-0001", email: "", nascimento: "1995-04-10", turno, postoId }
  });
  expect(r.statusCode).toBe(201);
  return r.json<{ data: { id: string } }>().data.id;
}

beforeAll(async () => {
  app = await criarApp();
  ({ pool } = await import("../../api/src/banco/conexao.ts"));
  const v = await criarConta("administrador");
  vazia = (await entrar(app, v.email, v.senha)).cookie;
  const a = await criarConta("administrador");
  empresaId = a.empresaId;
  admin = (await entrar(app, a.email, a.senha)).cookie;
  const importacao = await app.inject({
    method: "POST",
    url: "/api/documentos/importacao",
    headers: comSessao(admin),
    payload: {
      itens: [
        { chave: "cicluz-location-tree-v1", valor: JSON.stringify(arvore) },
        { chave: "cicluz-cargos-referencia-v1", valor: "{}" }
      ]
    }
  });
  expect(importacao.statusCode).toBe(201);
  const s = await criarConta("usuario", a.empresaNome);
  await pool.query(`UPDATE perfis_usuarios SET acessos_configurados_em = now() WHERE usuario_id = $1`, [s.usuarioId]);
  semAcesso = (await entrar(app, s.email, s.senha)).cookie;
});

afterAll(async () => {
  await app.close();
  await pool.end();
});

describe("mapa da loja", () => {
  it("sem nenhum posto devolve a padaria de exemplo, marcada como exemplo e simulada", async () => {
    const { status, dados } = await ler(vazia);
    expect(status).toBe(200);
    expect(dados).toMatchObject({ hoje, fonte: "simulada", exemplo: true });
    expect(dados.lugares.filter((l) => l.nivel === 1).map((l) => l.nome)).toEqual(["Produção", "Atendimento", "Caixa", "Estoque e limpeza", "Gerência"]);
    expect(dados.pessoas.some((p) => p.marca === "avisou")).toBe(true);
  });

  it("com a estrutura real: escalados no posto, reservas sem posto e a ausência das Ocorrências", async () => {
    const ana = await pessoa("Ana Mapa Fictícia", cpfDe("123456781"), "pt-padeiro", "Manhã");
    const bia = await pessoa("Bia Mapa Fictícia", cpfDe("987654321"), "pt-padeiro", "Manhã");
    await pessoa("Caio Reserva Fictício", cpfDe("111222333"), null, "Tarde");
    // Ativar pela API exige exame, período de teste e Cadastro Completo; aqui basta a situação.
    await pool.query(`UPDATE colaboradores SET situacao = 'ativo' WHERE empresa_id = $1 AND id = ANY($2)`, [empresaId, [ana, bia]]);
    await pool.query(
      `INSERT INTO ocorrencias (empresa_id, id, colaborador_id, tipo, data, dias, situacao, comunicado, criado_por, atualizado_por)
       VALUES ($1, 'oc-mapa-1', $2, 'falta_justificada', $3, 1, 'registrado', true, 'teste', 'teste')`,
      [empresaId, bia, hoje]
    );
    const { status, dados } = await ler(admin);
    expect(status).toBe(200);
    expect(dados).toMatchObject({ exemplo: false, fonte: "simulada", toleranciaMin: 5 });
    expect(dados.postos).toEqual([expect.objectContaining({ id: "pt-padeiro", vagasPrevistas: 2, hoje: { entrada: null, saida: null } })]);
    const marcas = Object.fromEntries(dados.pessoas.map((p) => [p.nome, p.marca]));
    expect(marcas["Bia Mapa Fictícia"]).toBe("avisou");
    expect(["presente", "sem-entrada"]).toContain(marcas["Ana Mapa Fictícia"]);
    expect(dados.reservas).toEqual([
      { id: expect.any(String), nome: "Caio Reserva Fictício", situacao: "candidato", turno: "Tarde", whatsapp: "32999990001" }
    ]);
  });

  it("ausência cancelada não conta", async () => {
    await pool.query(`UPDATE ocorrencias SET situacao = 'cancelado' WHERE empresa_id = $1 AND id = 'oc-mapa-1'`, [empresaId]);
    const { dados } = await ler(admin);
    expect(dados.pessoas.find((p) => p.nome === "Bia Mapa Fictícia")?.marca).not.toBe("avisou");
  });

  it("quem não vê pessoas não abre o mapa", async () => {
    expect((await ler(semAcesso)).status).toBe(403);
  });
});
