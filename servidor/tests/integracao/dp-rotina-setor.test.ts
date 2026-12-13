import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { diaNegocio, RotinaSetor as RS } from "@cicluz/shared";
import { idDaCopia } from "../../api/src/agenda/rotina-area.service.ts";
import { comSessao, criarApp, criarConta, entrar } from "./ajuda.ts";
import { ajudaAgenda, type Conta, type Pool } from "./ajuda-agenda.ts";

// Rotina do setor (DP 14.5, D5 de 10/12/2026): a ficha do cargo leva as atividades primárias para a Agenda como rotina por área e
// cargo, na lista do sistema "Rotina do setor", todo dia, sem hora, com o administrador de gestor. Defesas do pré-mortem: atualizar
// não apaga o que a pessoa marcou; pedir duas vezes não duplica o modelo; setor que sai da ficha tira a rotina; quem só vê pessoas
// não grava; outra empresa não vê; a lista do sistema não se exclui. Dados fictícios.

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
const url = (cargo = "ref:1") => "/api/dp/rotina-setor/" + encodeURIComponent(cargo);
type Ativ = { id: string; titulo: string; executorId: string; concluida: boolean };
type Item = { id: string; titulo: string; rotinaModeloId: string; subtarefas: Ativ[] };
type Resposta = RS.RotinaDoCargoResposta;

/** Uma conta da empresa com uma permissão só (ou nenhuma), já configurada no Acesso. */
async function contaCom(empresaNome: string, empresaId: string, permissao: string | null) {
  const c = await criarConta("usuario", empresaNome);
  await pool.query(`UPDATE perfis_usuarios SET acessos_configurados_em = now() WHERE usuario_id = $1`, [c.usuarioId]);
  if (permissao) {
    const { rows } = await pool.query<{ id: string }>(`INSERT INTO cargos_acesso (empresa_id, nome) VALUES ($1, $2) RETURNING id`, [empresaId, "Teste " + c.usuarioId]);
    await pool.query(`INSERT INTO cargos_acesso_permissoes (cargo_id, permissao) VALUES ($1, $2)`, [rows[0]!.id, permissao]);
    await pool.query(`INSERT INTO usuarios_cargos_acesso (usuario_id, cargo_id) VALUES ($1, $2)`, [c.usuarioId, rows[0]!.id]);
  }
  return (await entrar(app, c.email, c.senha)).cookie;
}

/** Loja › Padaria e Loja › Caixa; a Pessoa Um (resp) é Padeiro (ref:1) na Padaria; o leitor tem outro cargo (ref:2) na Padaria. */
async function preparar() {
  const { gestor, resp, leitor, fora } = await cenario();
  const e = gestor.empresaId;
  const q = (sql: string, v: unknown[]) => pool.query(sql, v);
  await q(`INSERT INTO locais (empresa_id, id, pai_id, nivel, ordem, nome) VALUES ($1,'area-loja',NULL,1,0,'Loja'), ($1,'setor-padaria','area-loja',2,0,'Padaria'), ($1,'setor-caixa','area-loja',2,1,'Caixa')`, [e]);
  await q(`INSERT INTO colaboradores_acesso (id, empresa_id, nome, cargo_id, area_ids, ativo) VALUES ($2,$1,'Pessoa Um','ref:1',ARRAY['setor-padaria'],true), ($3,$1,'Pessoa Dois','ref:2',ARRAY['setor-padaria'],true)`, [e, "col-" + resp.usuarioId, "col-" + leitor.usuarioId]);
  const config = JSON.stringify({ telas: { "vz-lan-vnd---vendas": ["lan", "ver"] }, acoes: [] });
  await q(`INSERT INTO acessos_por_tela (empresa_id, chave, config) VALUES ($1,'area:setor-padaria',$2), ($1,'area:setor-caixa',$2)`, [e, config]);
  await q(`UPDATE perfis_usuarios SET colaborador_id = 'col-' || usuario_id WHERE usuario_id IN ($1,$2)`, [resp.usuarioId, leitor.usuarioId]);
  const editor = await contaCom(gestor.empresaNome, e, "pessoas_editar");
  const visualiza = await contaCom(gestor.empresaNome, e, "pessoas_visualizar");
  const nada = await contaCom(gestor.empresaNome, e, null);
  return { gestor, resp, leitor, fora, editor, visualiza, nada };
}

const levar = (cookie: string, corpo: object, cargo = "ref:1") =>
  app.inject({ method: "PUT", url: url(cargo), headers: comSessao(cookie), payload: { cargoNome: "Padeiro", ...corpo } });
const daPessoa = async (c: Conta, modeloId: string) =>
  ((await agenda(c)).compromissos as Item[]).find((x) => x.id === idDaCopia(modeloId, c.usuarioId));
const modelosDoCargo = async (empresaId: string, cargo = "ref:1") =>
  (await pool.query<{ id: string; excluido_em: Date | null }>(`SELECT id, excluido_em FROM agenda_compromissos WHERE empresa_id = $1 AND starts_with(vinculo_ref, $2) AND origem_id IS NULL`, [empresaId, RS.prefixoDoCargo(cargo)])).rows;

describe("DP: rotina do setor (14.5)", () => {
  it("quem edita pessoas leva a ficha: o modelo nasce na lista do sistema, todo dia, sem hora, e a pessoa do cargo no setor recebe a cópia", async () => {
    const { gestor, resp, leitor, editor } = await preparar();
    const r = await levar(editor, { setores: ["setor-padaria"], atividades: ["Abrir o forno", "", "abrir o FORNO", "Conferir a vitrine"] });
    expect(r.statusCode, r.body).toBe(200);
    const d = r.json().data as Resposta;
    expect(d.podeEditar).toBe(true);
    expect(d.rotinas).toHaveLength(1);
    expect(d.rotinas[0]).toMatchObject({ localId: "setor-padaria", setor: "Padaria", atividades: ["Abrir o forno", "Conferir a vitrine"], pessoas: 1 });
    const modeloId = d.rotinas[0]!.compromissoId;
    // Id do servidor, que ninguém adivinha (o vínculo é que acha o modelo de novo).
    expect(modeloId).toMatch(/^rotsetor-[0-9a-f-]{36}$/);

    const { rows: [m] } = await pool.query(
      `SELECT c.grupo_id, c.gestor_id, c.rotina_area, c.area_id, c.rotina_cargo_ids, c.repeticao_tipo, c.hora, c.titulo, g.nome, g.dono_id
         FROM agenda_compromissos c JOIN agenda_grupos g ON g.empresa_id = c.empresa_id AND g.id = c.grupo_id WHERE c.empresa_id = $1 AND c.id = $2`,
      [gestor.empresaId, modeloId]
    );
    expect(m).toMatchObject({
      grupo_id: "lista-rotina-do-setor", nome: "Rotina do setor", dono_id: gestor.usuarioId, gestor_id: gestor.usuarioId, rotina_area: true,
      area_id: "setor-padaria", rotina_cargo_ids: ["ref:1"], repeticao_tipo: "dia", hora: null, titulo: "Rotina de Padeiro · Padaria"
    });
    const copia = await daPessoa(resp, modeloId);
    expect(copia?.subtarefas.map((s) => [s.titulo, s.executorId])).toEqual([["Abrir o forno", resp.usuarioId], ["Conferir a vitrine", resp.usuarioId]]);
    // Outro cargo no mesmo setor não recebe.
    expect(((await agenda(leitor)).compromissos as Item[]).some((x) => x.rotinaModeloId === modeloId)).toBe(false);
    const audit = await pool.query(`SELECT 1 FROM auditoria WHERE empresa_id = $1 AND entidade = 'dp_rotina_setor' AND entidade_id = 'ref:1'`, [gestor.empresaId]);
    expect(audit.rowCount).toBe(1);
    // A auditoria guarda o texto que foi para a Agenda, não só a contagem.
    const { rows: [a] } = await pool.query(`SELECT depois FROM auditoria WHERE empresa_id = $1 AND entidade = 'dp_rotina_setor'`, [gestor.empresaId]);
    expect(JSON.stringify(a!.depois)).toContain("Abrir o forno | Conferir a vitrine");
  });

  it("atualizar guarda o que a pessoa já marcou; tirar o setor esconde o modelo e a cópia; levar de novo reativa o mesmo modelo", async () => {
    const { gestor, resp, editor } = await preparar();
    const d1 = (await levar(editor, { setores: ["setor-padaria"], atividades: ["Abrir o forno", "Conferir a vitrine"] })).json().data as Resposta;
    const modeloId = d1.rotinas[0]!.compromissoId;
    const copia = (await daPessoa(resp, modeloId))!;
    const forno = copia.subtarefas.find((s) => s.titulo === "Abrir o forno")!;
    // Rotina sem tela ligada: a atividade se marca com a prova (regra da Agenda, compromissos.service.ts, marcarSubtarefa).
    const arq = await pedir(resp.cookie, "POST", `/api/agenda/compromissos/${copia.id}/arquivos`, { nome: "forno.png", conteudoBase64: PNG });
    expect(arq.statusCode, arq.body).toBe(201);
    const marcou = await pedir(resp.cookie, "PUT", `/api/agenda/compromissos/${copia.id}/subtarefas/${forno.id}`, { concluida: true, provaArquivoId: arq.json().data.id });
    expect(marcou.statusCode, marcou.body).toBe(200);

    const d2 = await levar(editor, { setores: ["setor-padaria", "setor-caixa"], atividades: ["Abrir o forno", "Varrer o salão"] });
    expect(d2.statusCode, d2.body).toBe(200);
    expect((d2.json().data as Resposta).rotinas.map((x) => x.setor).sort()).toEqual(["Caixa", "Padaria"]);
    const depois = (await daPessoa(resp, modeloId))!;
    expect(depois.subtarefas.map((s) => [s.titulo, s.concluida])).toEqual([["Abrir o forno", true], ["Varrer o salão", false]]);

    // O Caixa sai da ficha; depois a ficha é desativada (setores vazios): tudo sai, sem apagar linha.
    const d3 = (await levar(editor, { setores: ["setor-padaria"], atividades: ["Abrir o forno", "Varrer o salão"] })).json().data as Resposta;
    expect(d3.rotinas.map((x) => x.setor)).toEqual(["Padaria"]);
    const d4 = (await levar(editor, { setores: [], atividades: [] })).json().data as Resposta;
    expect(d4.rotinas).toEqual([]);
    expect(await daPessoa(resp, modeloId)).toBeUndefined();
    const linhas = await modelosDoCargo(gestor.empresaId);
    expect(linhas).toHaveLength(2);
    expect(linhas.every((l) => l.excluido_em)).toBe(true);

    const d5 = (await levar(editor, { setores: ["setor-padaria"], atividades: ["Abrir o forno"] })).json().data as Resposta;
    expect(d5.rotinas[0]!.compromissoId).toBe(modeloId);
    expect((await daPessoa(resp, modeloId))?.subtarefas.map((s) => s.titulo)).toEqual(["Abrir o forno"]);
  });

  it("progresso de hoje: a pessoa aparece sem começar, em andamento, feita depois da última atividade e atrasada se ficou para trás", async () => {
    const { gestor, resp, visualiza, editor } = await preparar();
    const d = (await levar(editor, { setores: ["setor-padaria"], atividades: ["Abrir o forno", "Conferir a vitrine"] })).json().data as Resposta;
    const modeloId = d.rotinas[0]!.compromissoId;
    const hoje = diaNegocio(new Date());
    // Quem só vê pessoas também lê o progresso.
    const ler = async () => {
      const r = await app.inject({ method: "GET", url: url(), headers: comSessao(visualiza) });
      expect(r.statusCode, r.body).toBe(200);
      return (r.json().data as Resposta).rotinas[0]!;
    };
    const r0 = await ler();
    expect(r0.hoje).toBe(hoje);
    expect(r0.progresso).toEqual([
      { usuarioId: resp.usuarioId, nome: expect.any(String), situacao: "nao-comecou", feitas: 0, total: 2, dia: hoje, concluidaEm: "" }
    ]);

    const marcar = async (titulo: string) => {
      const copia = (await daPessoa(resp, modeloId))!;
      const ativ = copia.subtarefas.find((s) => s.titulo === titulo)!;
      const arq = await pedir(resp.cookie, "POST", `/api/agenda/compromissos/${copia.id}/arquivos`, { nome: "prova.png", conteudoBase64: PNG });
      expect(arq.statusCode, arq.body).toBe(201);
      const m = await pedir(resp.cookie, "PUT", `/api/agenda/compromissos/${copia.id}/subtarefas/${ativ.id}`, { concluida: true, provaArquivoId: arq.json().data.id });
      expect(m.statusCode, m.body).toBe(200);
    };
    await marcar("Abrir o forno");
    expect((await ler()).progresso[0]).toMatchObject({ situacao: "andamento", feitas: 1, total: 2 });

    // A última atividade conclui a ocorrência de hoje: a cópia pula para amanhã e o retrato de hoje guarda a hora.
    await marcar("Conferir a vitrine");
    const feita = (await ler()).progresso[0]!;
    expect(feita).toMatchObject({ situacao: "feita", feitas: 2, total: 2, dia: hoje });
    expect(Date.parse(feita.concluidaEm)).not.toBeNaN();

    // Ficou para trás: a cópia (dado de teste) ainda num dia antes de hoje.
    const ontem = diaNegocio(new Date(Date.now() - 2 * 864e5));
    await pool.query(`UPDATE agenda_compromissos SET data = $3 WHERE empresa_id = $1 AND id = $2`, [gestor.empresaId, idDaCopia(modeloId, resp.usuarioId), ontem]);
    expect((await ler()).progresso[0]).toMatchObject({ situacao: "atrasada", dia: ontem, feitas: 0 });
  });

  it("dois pedidos ao mesmo tempo: um modelo só", async () => {
    const { gestor, editor } = await preparar();
    const corpo = { setores: ["setor-padaria"], atividades: ["Abrir o forno"] };
    const rs = await Promise.all([levar(editor, corpo), levar(gestor.cookie, corpo)]);
    expect(rs.map((r) => r.statusCode)).toEqual([200, 200]);
    expect(await modelosDoCargo(gestor.empresaId)).toHaveLength(1);
  });

  it("setor dentro de uma área também marcada não ganha rotina própria: a pessoa recebe uma vez só", async () => {
    const { gestor, resp, editor } = await preparar();
    const r = await levar(editor, { setores: ["area-loja", "setor-padaria"], atividades: ["Abrir o forno"] });
    expect(r.statusCode, r.body).toBe(200);
    expect((r.json().data as Resposta).rotinas.map((x) => [x.setor, x.pessoas])).toEqual([["Loja", 1]]);
    expect(await modelosDoCargo(gestor.empresaId)).toHaveLength(1);
    const copias = ((await agenda(resp)).compromissos as Item[]).filter((x) => x.titulo.startsWith("Rotina de Padeiro"));
    expect(copias).toHaveLength(1);
  });

  it("dois pedidos ao mesmo tempo com setores diferentes: no fim, só um setor fica (o que tirar é lido com a Agenda travada)", async () => {
    const { gestor, editor } = await preparar();
    const rs = await Promise.all([
      levar(editor, { setores: ["setor-padaria"], atividades: ["Abrir o forno"] }),
      levar(gestor.cookie, { setores: ["setor-caixa"], atividades: ["Abrir o forno"] })
    ]);
    expect(rs.map((r) => r.statusCode)).toEqual([200, 200]);
    expect((await modelosDoCargo(gestor.empresaId)).filter((m) => !m.excluido_em)).toHaveLength(1);
  });

  it("permissões: quem só vê pessoas lê e não leva; sem acesso, 403; sem sessão, 401; outra empresa não vê", async () => {
    const { visualiza, nada, editor } = await preparar();
    await levar(editor, { setores: ["setor-padaria"], atividades: ["Abrir o forno"] });
    const lida = await app.inject({ method: "GET", url: url(), headers: comSessao(visualiza) });
    expect(lida.statusCode).toBe(200);
    expect(lida.json().data).toMatchObject({ podeEditar: false, rotinas: [{ setor: "Padaria" }] });
    expect((await levar(visualiza, { setores: [], atividades: [] })).statusCode).toBe(403);
    expect((await app.inject({ method: "GET", url: url(), headers: comSessao(nada) })).statusCode).toBe(403);
    expect((await app.inject({ method: "GET", url: url() })).statusCode).toBe(401);
    const o = await criarConta("administrador");
    const outra = (await entrar(app, o.email, o.senha)).cookie;
    expect((await app.inject({ method: "GET", url: url(), headers: comSessao(outra) })).json().data.rotinas).toEqual([]);
  });

  it("recusa setor fora da Estrutura, ficha sem atividade, setor repetido e cargo inválido, sem gravar nada", async () => {
    const { gestor, editor } = await preparar();
    const fora = await levar(editor, { setores: ["setor-padaria", "setor-que-nao-existe"], atividades: ["Abrir o forno"] });
    expect(fora.statusCode).toBe(404);
    expect(fora.json().code).toBe("DP_SETOR_NAO_ENCONTRADO");
    const vazia = await levar(editor, { setores: ["setor-padaria"], atividades: ["  ", ""] });
    expect(vazia.statusCode).toBe(400);
    expect(vazia.json().code).toBe("DP_ROTINA_SEM_ATIVIDADES");
    expect((await levar(editor, { setores: ["setor-padaria", "setor-padaria"], atividades: ["Abrir o forno"] })).statusCode).toBe(400);
    expect((await levar(editor, { setores: ["setor-padaria"], atividades: ["Abrir o forno"] }, "ref 1")).statusCode).toBe(400);
    expect(await modelosDoCargo(gestor.empresaId)).toHaveLength(0);
  });

  it("a lista do sistema \"Rotina do setor\" não se exclui", async () => {
    const { gestor, editor } = await preparar();
    await levar(editor, { setores: ["setor-padaria"], atividades: ["Abrir o forno"] });
    const { rows: [l] } = await pool.query<{ versao: number }>(`SELECT versao FROM agenda_grupos WHERE empresa_id = $1 AND id = 'lista-rotina-do-setor'`, [gestor.empresaId]);
    const ex = await pedir(gestor.cookie, "DELETE", `/api/agenda/grupos/lista-rotina-do-setor?versao=${l!.versao}`);
    expect(ex.statusCode).toBe(409);
    expect(ex.json().code).toBe("AGENDA_LISTA_DO_SISTEMA");
  });
});

// Rotina da vaga (ficha da vaga, 0071; P-81 D4, Marco 10/12/2026): as primárias próprias da vaga viram a rotina de quem está no posto,
// que deixa de receber a rotina do cargo naquele setor; tirar a da vaga devolve a do cargo. Dados fictícios.
describe("DP: rotina da vaga (0071)", () => {
  const urlVaga = (postoId = "pt-forno") => "/api/dp/rotina-vaga/" + encodeURIComponent(postoId);
  const levarVaga = (cookie: string, corpo: object, postoId = "pt-forno") =>
    app.inject({
      method: "PUT",
      url: urlVaga(postoId),
      headers: comSessao(cookie),
      payload: { cargoNome: "Padeiro", vaga: "Loja › Padaria · Manhã", levar: true, atividades: ["Acender o forno"], ...corpo }
    });

  /** A Pessoa Um (Padeiro, Padaria) fica no posto pt-forno da Padaria. */
  async function noPosto() {
    const p = await preparar();
    const e = p.gestor.empresaId;
    const col = "col-" + p.resp.usuarioId;
    await pool.query(`INSERT INTO colaboradores (empresa_id, id, situacao, nome, cpf_cifrado, cpf_hash) VALUES ($1,$2,'ativo','Pessoa Um','x',$3)`, [e, col, "hash-" + col]);
    await pool.query(`INSERT INTO postos (empresa_id, id, local_id, cargo_id, contratacao, pagamento) VALUES ($1,'pt-forno','setor-padaria','ref:1','clt','mensalista')`, [e]);
    await pool.query(`INSERT INTO colaborador_postos (empresa_id, colaborador_id, posto_id, inicio, criado_por) VALUES ($1,$2,'pt-forno','2026-12-01','teste')`, [e, col]);
    return p;
  }

  it("a rotina da vaga vai para quem está no posto, que deixa de receber a do cargo; tirar devolve a do cargo", async () => {
    const { gestor, resp, editor } = await noPosto();
    const doCargo = (await levar(editor, { setores: ["setor-padaria"], atividades: ["Abrir o forno"] })).json().data as Resposta;
    const modeloCargo = doCargo.rotinas[0]!.compromissoId;
    expect(await daPessoa(resp, modeloCargo)).toBeDefined();

    const r = await levarVaga(editor, {});
    expect(r.statusCode, r.body).toBe(200);
    const d = r.json().data as RS.RotinaDaVagaResposta;
    expect(d.rotina).toMatchObject({ localId: "setor-padaria", setor: "Padaria", atividades: ["Acender o forno"], pessoas: 1 });
    const modeloVaga = d.rotina!.compromissoId;
    const { rows: [m] } = await pool.query(
      `SELECT rotina_posto_id, rotina_cargo_ids, area_id, titulo, vinculo_ref FROM agenda_compromissos WHERE empresa_id = $1 AND id = $2`,
      [gestor.empresaId, modeloVaga]
    );
    expect(m).toMatchObject({ rotina_posto_id: "pt-forno", rotina_cargo_ids: ["ref:1"], area_id: "setor-padaria", titulo: "Rotina de Padeiro · Loja › Padaria · Manhã" });
    expect(RS.ehRotinaDoCargo(m!.vinculo_ref)).toBe(false);
    expect((await daPessoa(resp, modeloVaga))?.subtarefas.map((x) => x.titulo)).toEqual(["Acender o forno"]);
    expect(await daPessoa(resp, modeloCargo)).toBeUndefined();
    const lida = await app.inject({ method: "GET", url: urlVaga(), headers: comSessao(editor) });
    expect((lida.json().data as RS.RotinaDaVagaResposta).rotina?.compromissoId).toBe(modeloVaga);

    const tirou = await levarVaga(editor, { levar: false, atividades: [] });
    expect(tirou.statusCode, tirou.body).toBe(200);
    expect((tirou.json().data as RS.RotinaDaVagaResposta).rotina).toBeNull();
    expect(await daPessoa(resp, modeloVaga)).toBeUndefined();
    expect(await daPessoa(resp, modeloCargo)).toBeDefined();
    const audit = await pool.query(`SELECT 1 FROM auditoria WHERE empresa_id = $1 AND entidade = 'dp_rotina_vaga' AND entidade_id = 'pt-forno'`, [gestor.empresaId]);
    expect(audit.rowCount).toBe(2);
  });

  it("permissões, vaga que não existe e vaga sem atividade", async () => {
    const { visualiza, nada, editor } = await noPosto();
    const lida = await app.inject({ method: "GET", url: urlVaga(), headers: comSessao(visualiza) });
    expect(lida.statusCode).toBe(200);
    expect(lida.json().data).toEqual({ podeEditar: false, rotina: null });
    expect((await levarVaga(visualiza, {})).statusCode).toBe(403);
    expect((await app.inject({ method: "GET", url: urlVaga(), headers: comSessao(nada) })).statusCode).toBe(403);
    const sumiu = await levarVaga(editor, {}, "pt-sumiu");
    expect([sumiu.statusCode, sumiu.json().code]).toEqual([404, "DP_VAGA_NAO_ENCONTRADA"]);
    const vazia = await levarVaga(editor, { atividades: [" "] });
    expect([vazia.statusCode, vazia.json().code]).toEqual([400, "DP_ROTINA_SEM_ATIVIDADES"]);
  });
});

