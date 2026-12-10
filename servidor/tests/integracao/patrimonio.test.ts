import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PatrimonioDominio } from "@cicluz/shared";
import { comSessao, criarApp, criarConta, entrar } from "./ajuda.ts";

// Patrimônio no servidor (passo 2 da Ficha do Produto, migration 0024). Dados 100% fictícios.
let app: FastifyInstance;

beforeAll(async () => {
  app = await criarApp();
});

afterAll(async () => {
  await app.close();
  const { pool } = await import("../../api/src/banco/conexao.ts");
  await pool.end();
});

async function sessao(papel: "administrador" | "usuario" = "administrador", empresa?: string) {
  const conta = await criarConta(papel, empresa);
  const { cookie } = await entrar(app, conta.email, conta.senha);
  return { conta, cookie };
}

const chamar = (cookie: string, method: "GET" | "POST" | "PUT" | "DELETE", url: string, payload?: unknown) =>
  app.inject({ method, url: "/api/patrimonio" + url, headers: comSessao(cookie), ...(payload === undefined ? {} : { payload: payload as object }) });

// Corpo do bem sem o id (edição) e com o id (criação e transferência).
const campos = (id: string, extra: Record<string, unknown> = {}) => ({
  numero: null, nome: "BEM " + id, categoria: "MAC", situacao: "ativo", localId: null, processoIds: [], utensilioIds: [], dados: {}, ...extra
});
const bem = (id: string, extra: Record<string, unknown> = {}) => ({ id, ...campos(id, extra) });

describe("patrimônio no servidor", () => {
  it("caixa ligado à conta: o administrador grava; a conta que é só do caixa só vê", async () => {
    const { pool } = await import("../../api/src/banco/conexao.ts");
    const comCaixa = async (papel: "administrador" | "usuario") => {
      const { conta, cookie } = await sessao(papel);
      await pool.query(`UPDATE perfis_usuarios SET posto_pdv = 1, posto_turno = 'manha' WHERE usuario_id = $1`, [conta.usuarioId]);
      return cookie;
    };
    expect((await chamar(await comCaixa("administrador"), "POST", "/tipos-processo", { nome: "Assa" })).statusCode).toBe(201);
    const caixa = await chamar(await comCaixa("usuario"), "POST", "/tipos-processo", { nome: "Frita" });
    expect([caixa.statusCode, caixa.json().code]).toEqual([403, "POSTO_SO_LE"]);
  });

  it("tipos de processo: cria, não repete o nome (sem diferenciar maiúscula) e renomeia", async () => {
    const { cookie } = await sessao();
    const r = await chamar(cookie, "POST", "/tipos-processo", { nome: "  Assa  " });
    expect(r.statusCode).toBe(201);
    const assa = r.json().data;
    expect([assa.nome, assa.ativo, assa.usos]).toEqual(["Assa", true, 0]);
    expect((await chamar(cookie, "POST", "/tipos-processo", { nome: "ASSA" })).statusCode).toBe(409);
    // "Assar" já vem na carga inicial do catálogo (empresa nova): o mesmo nome é recusado.
    expect((await chamar(cookie, "PUT", `/tipos-processo/${assa.id}`, { nome: "assar", ativo: true })).statusCode).toBe(409);
    const ren = await chamar(cookie, "PUT", `/tipos-processo/${assa.id}`, { nome: "Assar pães", ativo: false });
    expect([ren.json().data.nome, ren.json().data.ativo]).toEqual(["Assar pães", false]);
  });

  it("catálogo de processos (A1): empresa nova já tem os 19 da carga inicial, na ordem da produção, e o acrescentado vem depois", async () => {
    const { cookie } = await sessao();
    await chamar(cookie, "POST", "/tipos-processo", { nome: "Glaciar" });
    const tipos = (await chamar(cookie, "GET", "/tipos-processo")).json().data as { id: string; nome: string; ativo: boolean; fichasTecnicas: number }[];
    expect(tipos.map((t) => t.nome)).toEqual([
      "Pré-pesar", "Separar bases", "Picar", "Temperar", "Misturar", "Dividir", "Modelar", "Fermentar", "Refogar", "Cozinhar",
      "Assar", "Fritar", "Aquecer", "Resfriar", "Porcionar", "Montar", "Decorar", "Embalar", "Armazenar", "Glaciar"
    ]);
    expect(tipos.slice(0, 19).map((t) => t.id)).toEqual(PatrimonioDominio.PROCESSOS_INICIAIS.map(([id]) => id));
    expect(tipos.every((t) => t.ativo && t.fichasTecnicas === 0)).toBe(true);
    // O resumo do Patrimônio (que o site antigo lê) vem na mesma ordem.
    const resumo = (await chamar(cookie, "GET", "/resumo")).json().data;
    expect(resumo.tiposProcesso.map((t: { nome: string }) => t.nome)).toEqual(tipos.map((t) => t.nome));
  });

  it("migration 0067: a carga inicial é a mesma lista do código, não duplica nome que a empresa já tem e não muda o que existe", async () => {
    const { readFileSync } = await import("node:fs");
    const sqlCarga = readFileSync(new URL("../../db/migrations/0067_processos_catalogo.sql", import.meta.url), "utf8");
    const doSql = [...sqlCarga.matchAll(/\('(proc-[\w-]+)', '([^']+)'\)/g)].map((m) => [m[1], m[2]]);
    expect(doSql).toEqual(PatrimonioDominio.PROCESSOS_INICIAIS.map(([id, nome]) => [id, nome]));
    // Roda a carga de novo numa empresa que já tem "ASSAR" (outro id, inativo) e "Glaciar": nada muda, nada duplica.
    const { conta, cookie } = await sessao();
    const { pool } = await import("../../api/src/banco/conexao.ts");
    await pool.query(`DELETE FROM tipos_processo WHERE empresa_id = $1`, [conta.empresaId]);
    const assar = (await chamar(cookie, "POST", "/tipos-processo", { nome: "ASSAR", ativo: false })).json().data;
    await chamar(cookie, "POST", "/tipos-processo", { nome: "Glaciar" });
    await pool.query(sqlCarga);
    const tipos = (await chamar(cookie, "GET", "/tipos-processo")).json().data as { id: string; nome: string; ativo: boolean }[];
    expect(tipos).toHaveLength(20);
    expect(tipos.filter((t) => t.nome.toLowerCase() === "assar")).toEqual([expect.objectContaining({ id: assar.id, nome: "ASSAR", ativo: false })]);
    await pool.query(sqlCarga);
    expect((await chamar(cookie, "GET", "/tipos-processo")).json().data).toHaveLength(20);
  });

  it("equipamento com processos e utensílios: grava os vínculos em tabela e devolve no resumo", async () => {
    const { cookie } = await sessao();
    const assa = (await chamar(cookie, "POST", "/tipos-processo", { nome: "Assa" })).json().data;
    expect((await chamar(cookie, "POST", "/bens", bem("bem-assadeira", { categoria: "UTS", nome: "ASSADEIRA 70X60" }))).statusCode).toBe(201);
    const forno = await chamar(cookie, "POST", "/bens", bem("bem-forno", { nome: "FORNO TURBO", numero: "PAT-000001", processoIds: [assa.id], utensilioIds: ["bem-assadeira"], dados: { ciclos: [{ tipo: "discreto", unidade: "UN", maximo: 8 }] } }));
    expect(forno.statusCode).toBe(201);
    expect([forno.json().data.processoIds, forno.json().data.utensilioIds, forno.json().data.versao]).toEqual([[assa.id], ["bem-assadeira"], 1]);
    // Os vínculos não se repetem dentro de dados.
    expect(forno.json().data.dados).toEqual({ ciclos: [{ tipo: "discreto", unidade: "UN", maximo: 8 }] });

    const resumo = (await chamar(cookie, "GET", "/resumo")).json().data;
    expect(resumo.bens.map((b: { id: string }) => b.id).sort()).toEqual(["bem-assadeira", "bem-forno"]);
    expect(resumo.tiposProcesso.find((t: { id: string }) => t.id === assa.id).usos).toBe(1);
  });

  it("recusa número de patrimônio repetido, processo ou utensílio que não existe e versão velha", async () => {
    const { cookie } = await sessao();
    await chamar(cookie, "POST", "/bens", bem("bem-a", { numero: "PAT-000007" }));
    const repetido = await chamar(cookie, "POST", "/bens", bem("bem-b", { numero: "PAT-000007" }));
    expect([repetido.statusCode, repetido.json().code]).toEqual([409, "NUMERO_EM_USO"]);
    expect((await chamar(cookie, "POST", "/bens", bem("bem-c", { processoIds: ["proc-x"] }))).json().code).toBe("PROCESSO_INEXISTENTE");
    expect((await chamar(cookie, "POST", "/bens", bem("bem-d", { utensilioIds: ["bem-nao-existe"] }))).json().code).toBe("UTENSILIO_INEXISTENTE");

    const semId = campos("bem-a", { numero: "PAT-000007", nome: "BEM A EDITADO" });
    const ed = await chamar(cookie, "PUT", "/bens/bem-a", { ...semId, versao: 1 });
    expect([ed.statusCode, ed.json().data.versao, ed.json().data.nome]).toEqual([200, 2, "BEM A EDITADO"]);
    const velha = await chamar(cookie, "PUT", "/bens/bem-a", { ...semId, versao: 1 });
    expect([velha.statusCode, velha.json().code]).toEqual([409, "BEM_ALTERADO"]);
  });

  it("não exclui utensílio que entra num equipamento (RI03); exclui o que não está em uso", async () => {
    const { cookie } = await sessao();
    await chamar(cookie, "POST", "/bens", bem("bem-tabuleiro", { categoria: "UTS" }));
    await chamar(cookie, "POST", "/bens", bem("bem-lastro", { nome: "FORNO DE LASTRO", utensilioIds: ["bem-tabuleiro"] }));
    const emUso = await chamar(cookie, "DELETE", "/bens/bem-tabuleiro?versao=1");
    expect([emUso.statusCode, emUso.json().code]).toEqual([409, "BEM_EM_USO"]);
    expect(emUso.json().title).toContain("FORNO DE LASTRO");
    expect((await chamar(cookie, "DELETE", "/bens/bem-lastro?versao=1")).statusCode).toBe(200);
    expect((await chamar(cookie, "DELETE", "/bens/bem-tabuleiro?versao=1")).statusCode).toBe(200);
    expect((await chamar(cookie, "GET", "/resumo")).json().data.bens).toEqual([]);
  });

  it("outra empresa não vê nem altera os bens", async () => {
    const a = await sessao();
    await chamar(a.cookie, "POST", "/bens", bem("bem-so-da-a"));
    const b = await sessao();
    expect((await chamar(b.cookie, "GET", "/resumo")).json().data.bens).toEqual([]);
    expect((await chamar(b.cookie, "GET", "/bens/bem-so-da-a")).statusCode).toBe(404);
    const semId = campos("bem-so-da-a");
    expect((await chamar(b.cookie, "PUT", "/bens/bem-so-da-a", { ...semId, versao: 1 })).statusCode).toBe(404);
  });

  it("transferência: só o administrador; lotes só inserem; vínculos montados na conclusão; nada se perde", async () => {
    const admin = await sessao();
    const usuario = await sessao("usuario", admin.conta.empresaNome);
    expect((await chamar(usuario.cookie, "POST", "/transferencia", { bens: [], concluir: true })).statusCode).toBe(403);

    // O equipamento vem num lote ANTES do utensílio; e aponta para um utensílio que não existe mais.
    const l1 = await chamar(admin.cookie, "POST", "/transferencia", { bens: [bem("bem-forno", { utensilioIds: ["bem-assadeira", "bem-sumiu"] })] });
    expect(l1.json().data).toEqual({ recebidos: 1, presentes: 1, faltando: [] });
    const l2 = await chamar(admin.cookie, "POST", "/transferencia", { bens: [bem("bem-assadeira", { categoria: "UTS" })], concluir: true });
    expect(l2.json().data.presentes).toBe(1);

    const forno = (await chamar(admin.cookie, "GET", "/bens/bem-forno")).json().data;
    expect(forno.utensilioIds).toEqual(["bem-assadeira"]);
    expect(forno.dados).toEqual({ utensiliosSemCadastro: ["bem-sumiu"] });

    // Repetir não sobrescreve o que já está no servidor.
    await chamar(admin.cookie, "POST", "/transferencia", { bens: [bem("bem-forno", { nome: "OUTRO NOME" })], concluir: true });
    expect((await chamar(admin.cookie, "GET", "/bens/bem-forno")).json().data.nome).toBe("BEM bem-forno");
  });

  it("transferência que não concluiu: recomeçar apaga só o que não foi concluído e entra o documento de agora", async () => {
    const { cookie } = await sessao();
    const t = (bens: unknown[], extra: Record<string, unknown> = {}) => chamar(cookie, "POST", "/transferencia", { bens, ...extra });
    // 1ª tentativa: B repete o número de A e fica de fora; a transferência não conclui.
    const r1 = (await t([bem("bem-a", { numero: "10" }), bem("bem-b", { numero: "10" })], { recomecar: true })).json().data;
    expect(r1.faltando.map((x: { id: string }) => x.id)).toEqual(["bem-b"]);
    // No aparelho, A virou 11 e entrou C com o 10. Recomeçando, nada fica preso ao número velho de A.
    const r2 = (await t([bem("bem-a", { numero: "11" }), bem("bem-b", { numero: "12" }), bem("bem-c", { numero: "10" })], { recomecar: true })).json().data;
    expect(r2.faltando).toEqual([]);
    expect((await t([], { concluir: true })).statusCode).toBe(200);
    const bens = (await chamar(cookie, "GET", "/resumo")).json().data.bens.map((b: { id: string; numero: string }) => [b.id, b.numero]);
    expect(bens.sort()).toEqual([["bem-a", "11"], ["bem-b", "12"], ["bem-c", "10"]]);
    // Depois de concluída, recomeçar não apaga nada do que já está lá.
    await t([], { recomecar: true });
    expect((await chamar(cookie, "GET", "/resumo")).json().data.bens).toHaveLength(3);
  });

  it("sem sessão não entra", async () => {
    const r = await app.inject({ method: "GET", url: "/api/patrimonio/resumo" });
    expect(r.statusCode).toBe(401);
  });
});

// Entrega 4, partes 3 e 4 (09/12/2026): o formulário do utensílio escolhe em quais equipamentos ele entra, num pedido só.
describe("patrimônio: em quais equipamentos o utensílio entra", () => {
  it("põe e tira o utensílio dos equipamentos (o mesmo vínculo da lista do equipamento), muda a versão de quem mudou e recusa equipamento que não existe", async () => {
    const { cookie } = await sessao();
    for (const [id, cat] of [["bem-assadeira", "UTS"], ["bem-forno-a", "MAC"], ["bem-forno-b", "MAC"]] as const) expect((await chamar(cookie, "POST", "/bens", bem(id, { categoria: cat }))).statusCode).toBe(201);
    const pedir = (ids: string[]) => chamar(cookie, "PUT", "/bens/bem-assadeira/equipamentos", { equipamentoIds: ids });
    expect((await pedir(["bem-forno-a", "bem-forno-b", "bem-assadeira"])).json().data.equipamentoIds).toEqual(["bem-forno-a", "bem-forno-b"]);
    const resumo = async () => Object.fromEntries((await chamar(cookie, "GET", "/resumo")).json().data.bens.map((b: { id: string; utensilioIds: string[]; versao: number }) => [b.id, [b.utensilioIds, b.versao]]));
    expect(await resumo()).toMatchObject({ "bem-forno-a": [["bem-assadeira"], 2], "bem-forno-b": [["bem-assadeira"], 2], "bem-assadeira": [[], 1] });
    expect((await pedir(["bem-forno-b"])).statusCode).toBe(200);
    expect(await resumo()).toMatchObject({ "bem-forno-a": [[], 3], "bem-forno-b": [["bem-assadeira"], 2] });
    const ruim = await pedir(["bem-nao-existe"]);
    expect([ruim.statusCode, ruim.json().code]).toEqual([400, "EQUIPAMENTO_INEXISTENTE"]);
    expect((await chamar(cookie, "PUT", "/bens/bem-nao-existe/equipamentos", { equipamentoIds: [] })).statusCode).toBe(404);
  });
});

// Entrega 4, parte 2 (09/12/2026): a baixa patrimonial passa pelo servidor, com a regra do site.
describe("patrimônio: baixa patrimonial no servidor", () => {
  it("recusa motivo fora da lista e data futura ou inválida; registra a baixa, marca Baixado e guarda o histórico; versão velha é recusada", async () => {
    const { cookie } = await sessao();
    expect((await chamar(cookie, "POST", "/bens", bem("bem-baixa", { dados: { cor: "azul", historico: [{ em: "2026-12-01T10:00:00.000Z", campos: ["nome"] }] } }))).statusCode).toBe(201);
    const pedir = (corpo: Record<string, unknown>) => chamar(cookie, "POST", "/bens/bem-baixa/baixa", { motivo: "descarte", data: "2026-12-01", versao: 1, ...corpo });
    expect((await pedir({ motivo: "sumiu" })).json().title).toBe("Escolha o motivo da baixa.");
    expect((await pedir({ data: "2026-13-01" })).json().title).toBe("Informe a data da baixa.");
    expect((await pedir({ data: "2999-01-01" })).json().title).toBe("A data da baixa não pode ser futura.");
    const r = await pedir({ observacao: "  quebrou  " });
    expect(r.statusCode, r.body).toBe(200);
    const b = r.json().data;
    expect([b.situacao, b.versao, b.dados.ativo, b.dados.cor, b.dados.baixa.motivo, b.dados.baixa.data, b.dados.baixa.observacao]).toEqual(["baixado", 2, false, "azul", "descarte", "2026-12-01", "quebrou"]);
    expect(b.dados.historico.map((h: { campos: string[] }) => h.campos)).toEqual([["nome"], ["baixa", "situacaoPatrimonial"]]);
    const velha = await pedir({ versao: 1 });
    expect([velha.statusCode, velha.json().code]).toEqual([409, "BEM_ALTERADO"]);
    expect((await chamar(cookie, "POST", "/bens/bem-nao-existe/baixa", { motivo: "descarte", data: "2026-12-01", versao: 1 })).statusCode).toBe(404);
  });
});

// Entrega 4, parte 1 (09/12/2026): as regras do cadastro do bem (as mesmas do site, servidor/shared/src/patrimonio-dominio.ts) no servidor.
describe("patrimônio: regras do cadastro também no servidor", () => {
  it("recusa o que o site recusa: data inválida, valor negativo, ano de fabricação impossível, nome de máquina repetido", async () => {
    const { cookie } = await sessao();
    const casos: [Record<string, unknown>, RegExp][] = [
      [{ dados: { pecas: [{ nome: "CORREIA", ultimaTroca: "2026-13-01" }] } }, /Data inválida na peça CORREIA/],
      [{ dados: { valor: -5 } }, /O valor não pode ser negativo/],
      [{ dados: { revisao: { ultima: "2026-01-10", intervaloMeses: 0 } } }, /revisão/],
      [{ dados: { tecnicas: { anoFabricacao: 3000 } } }, /ano/i]
    ];
    let n = 0;
    for (const [extra, msg] of casos) {
      const r = await chamar(cookie, "POST", "/bens", bem(`bem-ruim-${++n}`, extra));
      expect([r.statusCode, r.json().code], JSON.stringify(extra)).toEqual([400, "BEM_INVALIDO"]);
      expect(r.json().title).toMatch(msg);
    }
    expect((await chamar(cookie, "POST", "/bens", bem("bem-pc-1", { dados: { nomeMaquina: "TNP-PC-CXPDV-1" } }))).statusCode).toBe(201);
    const outro = await chamar(cookie, "POST", "/bens", bem("bem-pc-2", { dados: { nomeMaquina: " tnp-pc-cxpdv-1 " } }));
    expect([outro.statusCode, outro.json().title]).toEqual([400, 'O nome da máquina tnp-pc-cxpdv-1 já está no bem "BEM bem-pc-1". Cada máquina tem um nome só.']);
  });

  it("ao editar, um problema que o bem já tinha não impede gravar outra coisa (ex.: o local); um problema novo, sim", async () => {
    const { pool } = await import("../../api/src/banco/conexao.ts");
    const { cookie, conta } = await sessao();
    expect((await chamar(cookie, "POST", "/bens", bem("bem-antigo"))).statusCode).toBe(201);
    // Bem antigo, gravado antes da regra no servidor, com uma data impossível na peça.
    await pool.query(`UPDATE patrimonio_bens SET dados = $1 WHERE empresa_id = $2 AND id = 'bem-antigo'`, [{ pecas: [{ nome: "CORREIA", ultimaTroca: "2026-13-01" }] }, conta.empresaId]);
    const local = await chamar(cookie, "PUT", "/bens/bem-antigo", { ...campos("bem-antigo", { localId: "s-cozinha", dados: { pecas: [{ nome: "CORREIA", ultimaTroca: "2026-13-01" }] } }), versao: 1 });
    expect(local.statusCode, local.body).toBe(200);
    const pior = await chamar(cookie, "PUT", "/bens/bem-antigo", { ...campos("bem-antigo", { dados: { valor: -1, pecas: [{ nome: "CORREIA", ultimaTroca: "2026-13-01" }] } }), versao: 2 });
    // O problema novo é recusado mesmo com o antigo (a peça) ainda lá: compara a lista de problemas de antes e de depois.
    expect([pior.statusCode, pior.json().title]).toEqual([400, "O valor não pode ser negativo."]);
  });
});
