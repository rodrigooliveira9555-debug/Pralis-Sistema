import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { comSessao, criarApp, criarConta, entrar } from "./ajuda.ts";

// RET - Tipos de Patrimônio (migração para React, entrega 3; tabela da 0056). Dados 100% fictícios.
let app: FastifyInstance;
beforeAll(async () => {
  app = await criarApp();
});
afterAll(async () => {
  await app.close();
  const { pool } = await import("../../api/src/banco/conexao.ts");
  await pool.end();
});

type Metodo = "GET" | "POST" | "PUT" | "DELETE";
const chamar = (cookie: string, method: Metodo, url: string, payload?: unknown) =>
  app.inject({ method, url: "/api" + url, headers: comSessao(cookie), ...(payload === undefined ? {} : { payload: payload as object }) });
// RET › INVESTIMENTO com dois subgrupos que usam no patrimônio e um que não usa (como a tela de grupos grava).
const GRUPOS = {
  retiradas: [
    {
      id: "ret-g0",
      name: "INVESTIMENTO",
      active: true,
      children: [
        { id: "ret-g0s3", name: "MÁQUINAS", active: true },
        { id: "ret-g0s7", name: "INFORMÁTICA", active: true },
        { id: "ret-g0s13", name: "MATERIAL DE CONSTRUÇÃO", active: true, usaPatrimonio: false }
      ]
    },
    { id: "ret-g1", name: "OUTRO", active: true, children: [{ id: "ret-g1s0", name: "NÃO É PATRIMÔNIO", active: true }] }
  ]
};
async function empresa(documentos: Record<string, unknown> = {}, papel: "administrador" | "usuario" = "administrador") {
  const conta = await criarConta(papel);
  const { cookie } = await entrar(app, conta.email, conta.senha);
  const itens = Object.entries({ "cicluz-financial-hierarchy-v1": GRUPOS, ...documentos }).map(([chave, v]) => ({ chave, valor: JSON.stringify(v) }));
  const imp = await chamar(cookie, "POST", "/documentos/importacao", { itens });
  expect(imp.statusCode, imp.body).toBeLessThan(300);
  return { cookie, conta };
}
type Tipo = { id: string; nome: string; grupoId: string | null; ativo: boolean; usos: number };
const tipos = async (cookie: string) => (await chamar(cookie, "GET", "/patrimonio/tipos")).json().data as { tipos: Tipo[]; grupos: { id: string }[]; podeEditar: boolean };
const porNome = (lista: Tipo[], nome: string) => lista.find((t) => t.nome === nome);

describe("tipos de patrimônio: a cópia única do documento antigo", () => {
  it("traz os tipos com o mesmo id, completa o Anexo A só acrescentando e não traz de novo o que foi apagado", async () => {
    const patrimonio = {
      tipos: [
        { id: "tipo-velho-1", nome: "Notebook", ativo: true },
        { id: "tipo-velho-2", nome: "masseira", ativo: false, grupoId: "ret-g0s3" },
        { id: "tipo-velho-3", nome: "  Prensa   manual ", ativo: true, grupoId: "ret-g0s3" },
        { id: "tipo-repetido", nome: "NOTEBOOK", ativo: true },
        { id: "", nome: "Sem id" }
      ],
      tiposIniciais: true
    };
    const { cookie } = await empresa({ "cicluz-patrimonio-v1": patrimonio });
    const r = await tipos(cookie);
    // O que já existia vem com o mesmo id; o Notebook sem grupo ganha Informática (Anexo A); a masseira inativa continua inativa.
    expect(porNome(r.tipos, "Notebook")).toMatchObject({ id: "tipo-velho-1", grupoId: "ret-g0s7", ativo: true, usos: 0 });
    expect(porNome(r.tipos, "masseira")).toMatchObject({ id: "tipo-velho-2", grupoId: "ret-g0s3", ativo: false });
    expect(porNome(r.tipos, "Prensa manual")).toMatchObject({ id: "tipo-velho-3", grupoId: "ret-g0s3" });
    // O repetido e o sem id ficam de fora; os outros tipos do Anexo A entram uma vez (Masseira já existia: não duplica).
    expect(r.tipos.some((t) => t.id === "tipo-repetido" || t.nome === "Sem id")).toBe(false);
    expect(r.tipos.filter((t) => t.nome.toLowerCase() === "masseira")).toHaveLength(1);
    expect(porNome(r.tipos, "Forno turbo")).toMatchObject({ grupoId: "ret-g0s3", ativo: true });
    expect(r.tipos).toHaveLength(3 + 143 - 2); // 3 do documento + os 143 do Anexo A, menos Notebook e Masseira, que já existiam
    expect(r.grupos.map((g) => g.id)).toEqual(["ret-g0s7", "ret-g0s3", "ret-g0s13"]); // em ordem de nome; o grupo de fora do Investimento não entra
    expect(r.podeEditar).toBe(true);
    // Apagou um tipo sem uso: ele não volta do documento na leitura seguinte.
    expect((await chamar(cookie, "DELETE", "/patrimonio/tipos/tipo-velho-3")).statusCode).toBe(204);
    expect(porNome((await tipos(cookie)).tipos, "Prensa manual")).toBeUndefined();
  });

  it("empresa sem documento: nascem os tipos iniciais e os do Anexo A, uma vez só", async () => {
    const { cookie } = await empresa();
    const a = await tipos(cookie);
    expect(porNome(a.tipos, "Celular")).toMatchObject({ grupoId: "ret-g0s7", ativo: true });
    expect(a.tipos).toHaveLength(143);
    expect((await tipos(cookie)).tipos).toHaveLength(143);
  });
});

describe("tipos de patrimônio no servidor", () => {
  it("cria e edita com as regras de antes: nome obrigatório, até 60 letras, sem repetir (maiúscula e acento não contam) e grupo do Investimento", async () => {
    const { cookie } = await empresa({ "cicluz-patrimonio-v1": { tipos: [], tiposIniciais: true, tiposAnexoA: true } });
    expect((await tipos(cookie)).tipos).toEqual([]);
    const criado = await chamar(cookie, "POST", "/patrimonio/tipos", { nome: "  Câmera   térmica ", grupoId: "ret-g0s7", ativo: true });
    expect(criado.statusCode).toBe(201);
    const c = criado.json().data as Tipo;
    expect([c.id.startsWith("tipo-"), c.nome, c.grupoId, c.ativo, c.usos]).toEqual([true, "Câmera térmica", "ret-g0s7", true, 0]);
    const casos: [Record<string, unknown>, number, string | undefined][] = [
      [{ nome: "CAMERA TERMICA" }, 400, "nome"],
      [{ nome: "x".repeat(61) }, 400, undefined],
      [{ nome: "   " }, 400, undefined],
      [{ nome: "Outro", grupoId: "ret-g1s0" }, 400, "grupoId"],
      [{ nome: "Outro", grupoId: "" }, 400, undefined]
    ];
    for (const [extra, status, campo] of casos) {
      const r = await chamar(cookie, "POST", "/patrimonio/tipos", { nome: "Outro", grupoId: "ret-g0s3", ativo: true, ...extra });
      expect(r.statusCode, JSON.stringify(extra)).toBe(status);
      if (campo) expect(r.json().details?.campo).toBe(campo);
    }
    const editado = await chamar(cookie, "PUT", `/patrimonio/tipos/${c.id}`, { nome: "Câmera Térmica", grupoId: "ret-g0s3", ativo: false });
    expect([editado.statusCode, editado.json().data.nome, editado.json().data.grupoId, editado.json().data.ativo]).toEqual([200, "Câmera Térmica", "ret-g0s3", false]);
    const outro = (await chamar(cookie, "POST", "/patrimonio/tipos", { nome: "Tablet", grupoId: "ret-g0s7", ativo: true })).json().data as Tipo;
    const repetido = await chamar(cookie, "PUT", `/patrimonio/tipos/${outro.id}`, { nome: "câmera térmica", grupoId: "ret-g0s7", ativo: true });
    expect([repetido.statusCode, repetido.json().details?.campo]).toEqual([400, "nome"]);
    expect((await chamar(cookie, "PUT", "/patrimonio/tipos/tipo-nao-existe", { nome: "X", grupoId: "ret-g0s7", ativo: true })).statusCode).toBe(404);
  });

  it("tipo em uso por um bem (da tabela ou ainda do documento) não se exclui; sem uso, exclui", async () => {
    const doc = { tipos: [{ id: "tipo-doc", nome: "Divisora", ativo: true, grupoId: "ret-g0s3" }], tiposIniciais: true, tiposAnexoA: true, bens: [{ id: "bem-doc", nome: "DIVISORA", tipoId: "tipo-doc" }] };
    const { cookie } = await empresa({ "cicluz-patrimonio-v1": doc });
    expect(porNome((await tipos(cookie)).tipos, "Divisora")?.usos).toBe(1);
    const noDoc = await chamar(cookie, "DELETE", "/patrimonio/tipos/tipo-doc");
    expect([noDoc.statusCode, noDoc.json().title]).toEqual([400, "Este tipo está em 1 patrimônio. Inative-o em vez de excluir."]);
    const novo = (await chamar(cookie, "POST", "/patrimonio/tipos", { nome: "Batedeira", grupoId: "ret-g0s3", ativo: true })).json().data as Tipo;
    const bem = { id: "bem-tab", numero: null, nome: "BATEDEIRA", categoria: "MAC", situacao: "ativo", localId: null, processoIds: [], utensilioIds: [], dados: { tipoId: novo.id } };
    expect((await chamar(cookie, "POST", "/patrimonio/bens", bem)).statusCode).toBe(201);
    expect(porNome((await tipos(cookie)).tipos, "Batedeira")?.usos).toBe(1);
    expect((await chamar(cookie, "DELETE", `/patrimonio/tipos/${novo.id}`)).statusCode).toBe(400);
    // Inativar continua possível; um tipo sem uso sai.
    expect((await chamar(cookie, "PUT", `/patrimonio/tipos/${novo.id}`, { nome: "Batedeira", grupoId: "ret-g0s3", ativo: false })).json().data.ativo).toBe(false);
    const livre = (await chamar(cookie, "POST", "/patrimonio/tipos", { nome: "Cilindro", grupoId: "ret-g0s3", ativo: true })).json().data as Tipo;
    expect((await chamar(cookie, "DELETE", `/patrimonio/tipos/${livre.id}`)).statusCode).toBe(204);
  });

  it("a conta do caixa só vê; o grupo que o tipo já tinha continua valendo mesmo fora da lista", async () => {
    const { pool } = await import("../../api/src/banco/conexao.ts");
    const doc = { tipos: [{ id: "tipo-antigo", nome: "Vitrine antiga", ativo: true, grupoId: "ret-g0s99" }], tiposIniciais: true, tiposAnexoA: true };
    const { cookie, conta } = await empresa({ "cicluz-patrimonio-v1": doc });
    // Editar sem trocar o grupo antigo (que não existe mais) vale; trocar para um grupo que não existe, não.
    expect((await chamar(cookie, "PUT", "/patrimonio/tipos/tipo-antigo", { nome: "Vitrine velha", grupoId: "ret-g0s99", ativo: true })).statusCode).toBe(200);
    const caixa = await criarConta("usuario", conta.empresaNome);
    await pool.query(`UPDATE perfis_usuarios SET posto_pdv = 1, posto_turno = 'manha' WHERE usuario_id = $1`, [caixa.usuarioId]);
    const { cookie: doCaixa } = await entrar(app, caixa.email, caixa.senha);
    const vista = await tipos(doCaixa);
    expect([vista.podeEditar, vista.tipos.map((t) => t.nome)]).toEqual([false, ["Vitrine velha"]]);
    const tentou = await chamar(doCaixa, "POST", "/patrimonio/tipos", { nome: "Outro", grupoId: "ret-g0s3", ativo: true });
    expect([tentou.statusCode, tentou.json().code]).toEqual([403, "POSTO_SO_LE"]);
  });
});
