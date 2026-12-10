import { createHash, randomBytes } from "node:crypto";
import { Ponto as P } from "@cicluz/shared";
import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type * as Conexao from "../../api/src/banco/conexao.ts";
import { comSessao, criarApp, criarConta, entrar } from "./ajuda.ts";

// Ponto (DP bloco 10, migrations 0063 e 0068): relógio cadastrado (CNPJ e REP do cabeçalho conferidos), importar o AFD (Portaria 671),
// batida bruta imutável com CPF cifrado e hashes com chave, reimportar sem duplicar, NSR divergente, previsto × realizado × ajustado,
// cobertura do dia por loja e até a hora da geração, ajuste em camada separada com permissão, exemplo simulado apagável (D1) e
// separação por empresa. Dados, CNPJ e CPFs fictícios.
process.env["DADOS_PESSOAIS_CHAVE"] = randomBytes(32).toString("base64");

let app: FastifyInstance;
let pool: typeof Conexao.pool;
let admin: { cookie: string; empresaId: string; usuarioId: string };
let leitor: string;
let editor: string;
let aprovador: string;
let semAcesso: string;
let outra: string;
let ana = "";
let bia = "";
// Relógios: R1 fica na Loja (cobre Ana e Bia, no Balcão); R888 e R777 ficam na Outra loja (não cobrem as duas).
let r1 = "";
let r888 = "";
let r777 = "";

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
const CPF_ANA = cpfDe("123456781");
const CPF_BIA = cpfDe("987654321");
const CPF_SEM_CADASTRO = cpfDe("555444333");
const SEG = "2026-11-30"; // segunda-feira
const DOM = "2026-11-29";
const SEX = "2026-11-27"; // sexta-feira
const CNPJ = "12345678000195";

const arvore = {
  tree: [
    {
      id: "a1",
      name: "Loja",
      color: "#2563eb",
      children: [
        {
          id: "s1",
          name: "Balcão",
          postos: [{ id: "pt-1", cargoId: "ref:0", horarioId: "hr-m", contratacao: "clt", pagamento: "mensalista", vagas: 2 }],
          children: []
        }
      ]
    },
    { id: "b1", name: "Outra loja", color: "#16a34a", children: [] }
  ],
  history: []
};
const horarios = {
  version: 1,
  jornadas: [
    {
      id: "hr-m",
      name: "Manhã",
      active: true,
      modelo: {
        nome: "6x1 · 06:00 às 15:00",
        escala: "6x1",
        dias: ["1", "2", "3", "4", "5", "6"],
        entrada: "06:00",
        saida: "15:00",
        intervaloInicio: "09:00",
        intervaloMin: 30
      }
    }
  ],
  shifts: [],
  scales: []
};

const dh = (dia: string, hora: string) => `${dia}T${hora}:00-0300`;
const cab = (rep = "12345", de = SEG, ate = SEG, gerado = dh(ate, "23:00"), cnpj = CNPJ) =>
  P.linhaCabecalho({ cnpj, razao: "PADARIA TESTE", repNumero: rep, de, ate, geradoEm: gerado });
const arquivo = (...linhas: string[]) => linhas.join("\r\n") + "\r\n";
const AFD = arquivo(
  cab(),
  P.linhaTipo3(1, dh(SEG, "06:01"), CPF_BIA),
  P.linhaTipo3(2, dh(SEG, "09:00"), CPF_BIA),
  P.linhaTipo3(3, dh(SEG, "09:05"), CPF_ANA),
  P.linhaTipo3(4, dh(SEG, "09:30"), CPF_BIA),
  P.linhaTipo3(5, dh(SEG, "09:32"), CPF_ANA),
  P.linhaTipo3(6, dh(SEG, "12:00"), CPF_SEM_CADASTRO),
  P.linhaTipo3(7, dh(SEG, "15:00"), CPF_BIA),
  P.linhaTipo3(8, dh(SEG, "15:03"), CPF_ANA),
  P.linhaTrailer(8, 0)
);

async function pedir(cookie: string, method: "GET" | "POST" | "DELETE", url: string, payload?: unknown) {
  const r = await app.inject({ method, url, headers: comSessao(cookie), ...(payload === undefined ? {} : { payload: payload as object }) });
  return { status: r.statusCode, corpo: r.json<{ data: unknown; code?: string; title?: string }>(), texto: r.body };
}

async function usuarioCom(a: { empresaNome: string; empresaId: string }, permissoes: string[]) {
  const u = await criarConta("usuario", a.empresaNome);
  await pool.query(`UPDATE perfis_usuarios SET acessos_configurados_em = now() WHERE usuario_id = $1`, [u.usuarioId]);
  if (permissoes.length) {
    const { rows } = await pool.query<{ id: string }>(`INSERT INTO cargos_acesso (empresa_id, nome) VALUES ($1, $2) RETURNING id`, [
      a.empresaId,
      `Teste ${u.usuarioId}`
    ]);
    for (const p of permissoes) await pool.query(`INSERT INTO cargos_acesso_permissoes (cargo_id, permissao) VALUES ($1, $2)`, [rows[0]!.id, p]);
    await pool.query(`INSERT INTO usuarios_cargos_acesso (usuario_id, cargo_id) VALUES ($1, $2)`, [u.usuarioId, rows[0]!.id]);
  }
  return (await entrar(app, u.email, u.senha)).cookie;
}

async function relogio(nome: string, repNumero: string, localId: string, empregadorDoc = CNPJ) {
  const r = await pedir(admin.cookie, "POST", "/api/dp/ponto/relogios", { nome, empregadorDoc, repNumero, localId });
  expect(r.status).toBe(201);
  return (r.corpo.data as { id: string }).id;
}
const importar = (cookie: string, relogioId: string, nome: string, conteudo: string) =>
  pedir(cookie, "POST", "/api/dp/ponto/importacoes", { relogioId, nome, conteudo });

async function pessoa(nome: string, cpf: string) {
  const r = await pedir(admin.cookie, "POST", "/api/dp/colaboradores", {
    nome,
    cpf,
    whatsapp: "11999990000",
    email: "",
    nascimento: "1990-01-01",
    turno: "Manhã",
    postoId: null
  });
  expect(r.status).toBe(201);
  const id = (r.corpo.data as { id: string }).id;
  await pool.query(`UPDATE colaboradores SET situacao = 'ativo' WHERE empresa_id = $1 AND id = $2`, [admin.empresaId, id]);
  await pool.query(
    `INSERT INTO colaborador_postos (empresa_id, colaborador_id, posto_id, inicio, criado_por) VALUES ($1, $2, 'pt-1', '2026-01-01', $3)`,
    [admin.empresaId, id, admin.usuarioId]
  );
  return id;
}

beforeAll(async () => {
  app = await criarApp();
  ({ pool } = await import("../../api/src/banco/conexao.ts"));
  const a = await criarConta("administrador");
  admin = { cookie: (await entrar(app, a.email, a.senha)).cookie, empresaId: a.empresaId, usuarioId: a.usuarioId };
  const docs = await pedir(admin.cookie, "POST", "/api/documentos/importacao", {
    itens: [
      { chave: "cicluz-location-tree-v1", valor: JSON.stringify(arvore) },
      { chave: "cicluz-horarios-v1", valor: JSON.stringify(horarios) }
    ]
  });
  expect(docs.status).toBe(201);
  ana = await pessoa("Ana Ponto Teste", CPF_ANA);
  bia = await pessoa("Bia Ponto Teste", CPF_BIA);
  r1 = await relogio("Relógio da Loja", "12345", "a1");
  r888 = await relogio("Relógio 888", "888", "b1");
  r777 = await relogio("Relógio 777", "777", "b1");
  leitor = await usuarioCom(a, ["pessoas_visualizar"]);
  editor = await usuarioCom(a, ["pessoas_editar"]);
  aprovador = await usuarioCom(a, ["pessoas_visualizar", "dp_ponto_aprovar"]);
  semAcesso = await usuarioCom(a, []);
  const o = await criarConta("administrador");
  outra = (await entrar(app, o.email, o.senha)).cookie;
});

afterAll(async () => {
  await app.close();
  await pool.end();
});

const dia = async (cookie: string, data = SEG) => pedir(cookie, "GET", `/api/dp/ponto/dia?data=${data}`);
const dados = (r: { corpo: { data: unknown } }) => r.corpo.data as P.PontoDiaResposta;

describe("importar o AFD", () => {
  it("só quem edita pessoas importa; quem só vê recebe 403", async () => {
    expect((await importar(leitor, r1, "afd.txt", AFD)).status).toBe(403);
    expect((await pedir(semAcesso, "GET", "/api/dp/ponto/importacoes")).status).toBe(403);
  });

  it("grava as batidas brutas com o CPF cifrado e conta o que leu", async () => {
    const r = await importar(editor, r1, "AFD-REP.txt", AFD);
    expect(r.status).toBe(201);
    const i = (r.corpo.data as P.ImportacaoResultado).importacao;
    expect(i).toMatchObject({ origem: "relogio", fonte: "arquivo", leiaute: "004", batidasLidas: 8, batidasNovas: 8, batidasRepetidas: 0 });
    expect(i.repNumero).toBe("00000000000012345");
    expect(i.relogioNome).toBe("Relógio da Loja");
    const { rows } = await pool.query<{ cpf_cifrado: string; cpf_hash: string; registro_hash: string; nsr: number; relogio_id: string }>(
      `SELECT cpf_cifrado, cpf_hash, registro_hash, nsr, relogio_id FROM dp_ponto_batidas WHERE empresa_id = $1`,
      [admin.empresaId]
    );
    expect(rows).toHaveLength(8);
    const linhas = AFD.split("\r\n");
    for (const l of rows) {
      expect(l.cpf_cifrado.startsWith("v1:")).toBe(true);
      expect(l.cpf_cifrado.includes(CPF_ANA) || l.cpf_cifrado.includes(CPF_BIA)).toBe(false);
      expect(l.cpf_hash).toMatch(/^[0-9a-f]{64}$/);
      expect(l.relogio_id).toBe(r1);
      // 0068: o hash da linha é HMAC com a chave do servidor; o SHA-256 puro da linha (que leva o CPF) não aparece no banco.
      expect(l.registro_hash).toMatch(/^[0-9a-f]{64}$/);
      expect(l.registro_hash).not.toBe(createHash("sha256").update(linhas[l.nsr]!, "latin1").digest("hex"));
    }
    const imp = await pool.query(`SELECT arquivo_hash, empregador_doc, gerado_em FROM dp_ponto_importacoes WHERE id = $1`, [i.id]);
    expect(imp.rows[0].arquivo_hash).not.toBe(createHash("sha256").update(AFD, "latin1").digest("hex"));
    expect(imp.rows[0].empregador_doc).toBe(CNPJ);
    // 30/11 23:00 em São Paulo.
    expect(new Date(imp.rows[0].gerado_em).toISOString()).toBe("2026-12-01T02:00:00.000Z");
    expect(r.texto.includes(CPF_ANA)).toBe(false);
  });

  it("o mesmo arquivo de novo não duplica; o mesmo NSR com outro conteúdo não sobrescreve", async () => {
    const de_novo = await importar(editor, r1, "AFD-REP.txt", AFD);
    expect((de_novo.corpo.data as P.ImportacaoResultado).importacao).toMatchObject({ batidasNovas: 0, batidasRepetidas: 8 });
    const mexido = arquivo(cab(), P.linhaTipo3(3, dh(SEG, "06:00"), CPF_ANA));
    const d = await importar(editor, r1, "mexido.txt", mexido);
    expect((d.corpo.data as P.ImportacaoResultado).importacao).toMatchObject({ batidasNovas: 0, batidasDivergentes: 1 });
    const { rows } = await pool.query(`SELECT hora FROM dp_ponto_batidas WHERE empresa_id = $1 AND nsr = 3`, [admin.empresaId]);
    expect(rows[0].hora).toBe("09:05:00");
  });

  it("recusa leiaute antigo e arquivo de exemplo enviado como relógio, sem gravar nada", async () => {
    const antigo = await importar(editor, r1, "1510.txt", "0000000001" + "1".repeat(222));
    expect([antigo.status, antigo.corpo.code]).toEqual([400, "PONTO_INVALIDO"]);
    const ex = arquivo(cab("90000000000000001"), P.linhaTipo3(1, dh(SEG, "06:00"), CPF_ANA));
    expect((await importar(editor, r1, "x.txt", ex)).status).toBe(400);
  });

  it("a batida não muda nem some (o banco recusa)", async () => {
    await expect(pool.query(`UPDATE dp_ponto_batidas SET hora = '06:00' WHERE empresa_id = $1`, [admin.empresaId])).rejects.toThrow(
      /não muda/
    );
    await expect(pool.query(`DELETE FROM dp_ponto_batidas WHERE empresa_id = $1`, [admin.empresaId])).rejects.toThrow(/não muda/);
    await expect(pool.query(`TRUNCATE dp_ponto_batidas CASCADE`)).rejects.toThrow(/não muda/);
    await expect(pool.query(`DELETE FROM dp_ponto_importacoes WHERE empresa_id = $1`, [admin.empresaId])).rejects.toThrow(/não muda/);
  });
});

describe("relógios (0068)", () => {
  it("cadastrar é de quem importa; CNPJ/CPF inválido e lugar que não existe são recusados", async () => {
    const corpo = { nome: "Relógio X", empregadorDoc: CNPJ, repNumero: "1", localId: "b1" };
    expect((await pedir(leitor, "POST", "/api/dp/ponto/relogios", corpo)).status).toBe(403);
    expect((await pedir(editor, "POST", "/api/dp/ponto/relogios", { ...corpo, empregadorDoc: "12345678000190" })).status).toBe(400);
    expect((await pedir(editor, "POST", "/api/dp/ponto/relogios", { ...corpo, localId: "nao-existe" })).status).toBe(400);
  });

  it("empregador com CPF aparece mascarado; desativar é só do administrador e o desativado não importa", async () => {
    const cpfEmpregador = cpfDe("111222333");
    const velho = await relogio("Relógio velho", "4242", "b1", cpfEmpregador);
    const lista = await pedir(leitor, "GET", "/api/dp/ponto/importacoes");
    expect(lista.texto.includes(cpfEmpregador)).toBe(false);
    const r = (lista.corpo.data as P.ImportacoesResposta).relogios.find((x) => x.id === velho)!;
    expect(r).toMatchObject({ repNumero: "00000000000004242", localNome: "Outra loja", ativo: true });
    expect(r.documento).toMatch(/^CPF •••\.\d{3}\.\d{3}-••$/);
    expect((await pedir(editor, "POST", `/api/dp/ponto/relogios/${velho}/desativar`)).status).toBe(403);
    expect((await pedir(admin.cookie, "POST", `/api/dp/ponto/relogios/nao-e-uuid/desativar`)).status).toBe(400);
    expect((await pedir(admin.cookie, "POST", `/api/dp/ponto/relogios/${velho}/desativar`)).status).toBe(200);
    expect((await pedir(admin.cookie, "POST", `/api/dp/ponto/relogios/${velho}/desativar`)).status).toBe(404);
    const f = arquivo(cab("4242", SEX, SEX, dh(SEX, "23:00"), cpfEmpregador.padStart(14, "0")), P.linhaTipo3(1, dh(SEX, "06:00"), CPF_ANA));
    expect((await importar(editor, velho, "velho.txt", f)).status).toBe(400);
  });

  it("o arquivo tem de ser do relógio escolhido: CNPJ e REP do cabeçalho conferidos, sem gravar nada", async () => {
    const f = arquivo(cab("12345", SEX, SEX), P.linhaTipo3(90, dh(SEX, "06:00"), CPF_ANA));
    const rep = await importar(editor, r888, "trocado.txt", f);
    expect([rep.status, rep.corpo.title]).toEqual([400, expect.stringMatching(/REP 00000000000012345.*REP 00000000000000888/)]);
    const outroCnpj = arquivo(cab("12345", SEX, SEX, dh(SEX, "23:00"), "98765432000198"), P.linhaTipo3(91, dh(SEX, "06:00"), CPF_ANA));
    const cnpj = await importar(editor, r1, "outro-cnpj.txt", outroCnpj);
    expect([cnpj.status, cnpj.corpo.title]).toEqual([400, expect.stringMatching(/CNPJ 98\.765\.432\/0001-98/)]);
    const { rows } = await pool.query(`SELECT count(*)::int AS n FROM dp_ponto_batidas WHERE empresa_id = $1 AND data = $2`, [
      admin.empresaId,
      SEX
    ]);
    expect(rows[0].n).toBe(0);
  });

  it("o mesmo arquivo em outro relógio de mesmo CNPJ e REP é recusado; relógio de outra empresa não serve", async () => {
    const gemeo = await relogio("Gêmeo da Loja", "12345", "b1");
    const r = await importar(editor, gemeo, "AFD-REP.txt", AFD);
    expect([r.status, r.corpo.title]).toEqual([400, expect.stringMatching(/já entraram por outro relógio/)]);
    expect((await pedir(admin.cookie, "POST", `/api/dp/ponto/relogios/${gemeo}/desativar`)).status).toBe(200);
    expect((await importar(outra, r1, "AFD-REP.txt", AFD)).status).toBe(400);
    expect((await pedir(outra, "POST", `/api/dp/ponto/relogios/${r888}/desativar`)).status).toBe(404);
  });

  it("o relógio da outra loja não deixa ninguém daqui pendente; o arquivo gerado no dia só cobre até a hora da geração", async () => {
    // Outra loja mandou o dia 27/11: Ana e Bia (da Loja) continuam aguardando o relógio delas.
    const outraLoja = arquivo(cab("888", SEX, SEX), P.linhaTipo3(1, dh(SEX, "06:00"), CPF_SEM_CADASTRO));
    expect((await importar(editor, r888, "outra-loja.txt", outraLoja)).status).toBe(201);
    const antes = dados(await dia(leitor, SEX)).pessoas.find((p) => p.colaboradorId === bia)!;
    expect(antes.dia).toMatchObject({ situacao: "aguardando", pendente: false });
    // O relógio da Loja manda o arquivo gerado às 10:00 do próprio dia: até 10:00 vale; depois, aguarda.
    const parcial = arquivo(cab("12345", SEX, SEX, dh(SEX, "10:00")), P.linhaTipo3(100, dh(SEX, "06:02"), CPF_ANA));
    expect((await importar(editor, r1, "manha.txt", parcial)).status).toBe(201);
    const d = dados(await dia(leitor, SEX));
    const a = d.pessoas.find((p) => p.colaboradorId === ana)!;
    expect(a.dia.posicoes.map((p) => p.estado)).toEqual(["ok", "sem_marcacao", "sem_marcacao", "aguardando"]);
    const b = d.pessoas.find((p) => p.colaboradorId === bia)!;
    expect(b.dia).toMatchObject({ situacao: "sem_marcacao", pendente: true });
  });
});

describe("previsto × realizado × ajustado", () => {
  it("o dia mostra Ana ambígua (exemplo do PLT), Bia dentro da tolerância e a batida sem cadastro mascarada", async () => {
    const r = await dia(leitor);
    expect(r.status).toBe(200);
    const d = dados(r);
    expect(d.coberto).toBe(true);
    expect(d.tolerancias).toEqual({ marcacaoMin: 5, diaMin: 10 });
    const porNome = new Map(d.pessoas.map((p) => [p.nome, p]));
    const a = porNome.get("Ana Ponto Teste")!;
    expect(a.dia.situacao).toBe("ambiguo");
    expect(a.dia.posicoes.map((p) => p.hora)).toEqual([null, "09:05", "09:32", "15:03"]);
    expect(a.posto).toContain("Balcão");
    expect(porNome.get("Bia Ponto Teste")!.dia.situacao).toBe("ok");
    expect(d.semCadastro).toHaveLength(1);
    expect(d.semCadastro[0]!.cpfMascarado).toMatch(/^•••\.\d{3}\.\d{3}-••$/);
    expect(r.texto.includes(CPF_SEM_CADASTRO) || r.texto.includes(CPF_ANA)).toBe(false);
    expect(d.podeAjustar).toBe(false);
  });

  it("domingo é folga; dia sem arquivo fica aguardando; o mês traz todos os dias", async () => {
    const dom = dados(await dia(leitor, DOM)).pessoas.find((p) => p.colaboradorId === ana)!;
    expect(dom.dia.situacao).toBe("folga");
    const ter = dados(await dia(leitor, "2026-12-01")).pessoas.find((p) => p.colaboradorId === ana)!;
    expect(ter.dia.situacao).toBe("aguardando");
    const m = await pedir(leitor, "GET", `/api/dp/ponto/colaboradores/${ana}/mes?mes=2026-11`);
    expect(m.status).toBe(200);
    expect((m.corpo.data as P.PontoMesResposta).dias).toHaveLength(30);
  });

  it("ajustar precisa de 'Aprovar ajustes de ponto'; o ajuste resolve sem mexer na batida", async () => {
    const corpo = { colaboradorId: ana, dia: SEG, posicao: 1, tipo: "sem_marcacao", batidaId: null, hora: null, motivo: "Esqueceu de bater" };
    expect((await pedir(leitor, "POST", "/api/dp/ponto/ajustes", corpo)).status).toBe(403);
    expect((await pedir(aprovador, "POST", "/api/dp/ponto/ajustes", corpo)).status).toBe(201);
    const a = dados(await dia(aprovador)).pessoas.find((p) => p.colaboradorId === ana)!;
    expect(a.dia.situacao).toBe("ajustado");
    expect(a.dia.posicoes[0]).toMatchObject({ estado: "ajuste_sem_marcacao", hora: null });
    expect(a.dia.posicoes[0]!.ajuste).toMatchObject({ motivo: "Esqueceu de bater" });
    expect(a.batidas.map((b) => b.hora)).toEqual(["09:05", "09:32", "15:03"]);
    const { rows } = await pool.query(`SELECT origem FROM dp_ponto_ajustes WHERE empresa_id = $1`, [admin.empresaId]);
    expect(rows.map((x) => x.origem)).toEqual(["relogio"]);
    await expect(pool.query(`DELETE FROM dp_ponto_ajustes WHERE empresa_id = $1`, [admin.empresaId])).rejects.toThrow(/não muda/);
  });

  it("recusa batida de outra pessoa, posição que não existe no dia e motivo curto", async () => {
    const bBia = dados(await dia(aprovador)).pessoas.find((p) => p.colaboradorId === bia)!.batidas[0]!;
    const base = { colaboradorId: ana, dia: SEG, posicao: 1, tipo: "batida", batidaId: bBia.id, hora: null, motivo: "Conferido" };
    expect((await pedir(aprovador, "POST", "/api/dp/ponto/ajustes", base)).status).toBe(400);
    const folga = { ...base, dia: DOM, tipo: "sem_marcacao", batidaId: null };
    expect((await pedir(aprovador, "POST", "/api/dp/ponto/ajustes", folga)).status).toBe(400);
    expect((await pedir(aprovador, "POST", "/api/dp/ponto/ajustes", { ...folga, dia: SEG, motivo: "x" })).status).toBe(400);
  });
});

describe("exemplo simulado (D1)", () => {
  it("ajuste feito antes de importar é de relógio e não sai ao apagar o exemplo; exemplo não entra em dia do relógio", async () => {
    const qui = "2026-12-03";
    const corpo = { colaboradorId: bia, dia: qui, posicao: 1, tipo: "horario_informado", batidaId: null, hora: "06:00", motivo: "Relógio parado" };
    expect((await pedir(aprovador, "POST", "/api/dp/ponto/ajustes", corpo)).status).toBe(201);
    const { rows } = await pool.query(`SELECT origem FROM dp_ponto_ajustes WHERE empresa_id = $1 AND dia = $2`, [admin.empresaId, qui]);
    expect(rows).toEqual([{ origem: "relogio" }]);
    expect((await pedir(editor, "DELETE", "/api/dp/ponto/exemplo")).status).toBe(200);
    const depois = await pool.query(`SELECT count(*)::int AS n FROM dp_ponto_ajustes WHERE empresa_id = $1 AND dia = $2`, [admin.empresaId, qui]);
    expect(depois.rows[0].n).toBe(1);
    // 30/11 já tem o arquivo do relógio: o exemplo recusa.
    const r = await pedir(editor, "POST", "/api/dp/ponto/exemplo", { de: SEG, ate: SEG });
    expect([r.status, r.corpo.code]).toEqual([400, "PONTO_INVALIDO"]);
  });

  it("gera um AFD de exemplo, não repete os mesmos dias e some inteiro ao apagar; o do relógio fica", async () => {
    const g = await pedir(editor, "POST", "/api/dp/ponto/exemplo", { de: "2026-12-01", ate: "2026-12-01" });
    expect(g.status).toBe(201);
    const imp = (g.corpo.data as P.ImportacaoResultado).importacao;
    expect(imp).toMatchObject({ origem: "exemplo", fonte: "exemplo", relogioNome: null, avisosHash: 0, linhasComErro: 0 });
    expect(imp.batidasNovas).toBeGreaterThan(0);
    // O segundo exemplo continua o NSR e encadeia no hash do REP-P gravado (cifrado: 0068) do primeiro; só 02/12 está livre.
    const g2 = await pedir(editor, "POST", "/api/dp/ponto/exemplo", { de: "2026-12-01", ate: "2026-12-02" });
    expect(g2.status).toBe(201);
    const imp2 = (g2.corpo.data as P.ImportacaoResultado).importacao;
    expect(imp2.batidasNovas).toBeGreaterThan(0);
    const hashes = await pool.query<{ rep_hash_cifrado: string | null }>(
      `SELECT rep_hash_cifrado FROM dp_ponto_batidas WHERE empresa_id = $1 AND origem = 'exemplo'`,
      [admin.empresaId]
    );
    expect(hashes.rows.every((h) => h.rep_hash_cifrado?.startsWith("v1:"))).toBe(true);
    const ter = dados(await dia(leitor, "2026-12-01"));
    expect(ter.origens).toEqual(["exemplo"]);
    expect(ter.semCadastro).toHaveLength(1);
    expect((await pedir(editor, "POST", "/api/dp/ponto/exemplo", { de: "2026-12-01", ate: "2026-12-02" })).status).toBe(400);
    // Relógio não entra em dia que tem exemplo (apaga-se o exemplo antes).
    const noExemplo = arquivo(cab("888", "2026-12-01", "2026-12-01"), P.linhaTipo3(1, dh("2026-12-01", "06:00"), CPF_ANA));
    const rec = await importar(editor, r888, "dia-exemplo.txt", noExemplo);
    expect([rec.status, rec.corpo.title]).toEqual([400, expect.stringMatching(/dados de exemplo/)]);
    const lista = (await pedir(leitor, "GET", "/api/dp/ponto/importacoes")).corpo.data as P.ImportacoesResposta;
    expect(lista.temExemplo).toBe(true);
    // Ajuste sem batida num dia de exemplo (vale para quem ficou sem batida no exemplo) é de exemplo e sai junto.
    const treino = { colaboradorId: ana, dia: "2026-12-01", posicao: 1, tipo: "sem_marcacao", batidaId: null, hora: null, motivo: "Treino" };
    expect((await pedir(aprovador, "POST", "/api/dp/ponto/ajustes", treino)).status).toBe(201);
    const origemTreino = await pool.query(`SELECT origem FROM dp_ponto_ajustes WHERE empresa_id = $1 AND dia = '2026-12-01'`, [
      admin.empresaId
    ]);
    expect(origemTreino.rows).toEqual([{ origem: "exemplo" }]);
    expect((await pedir(leitor, "DELETE", "/api/dp/ponto/exemplo")).status).toBe(403);
    const apagou = await pedir(editor, "DELETE", "/api/dp/ponto/exemplo");
    expect(apagou.status).toBe(200);
    expect((apagou.corpo.data as { batidas: number; ajustes: number }).batidas).toBe(imp.batidasNovas + imp2.batidasNovas);
    expect((apagou.corpo.data as { ajustes: number }).ajustes).toBe(1);
    const sobra = await pool.query(`SELECT count(*)::int AS n FROM dp_ponto_ajustes WHERE empresa_id = $1 AND dia = '2026-12-01'`, [
      admin.empresaId
    ]);
    expect(sobra.rows[0].n).toBe(0);
    const { rows } = await pool.query(`SELECT origem, count(*)::int AS n FROM dp_ponto_batidas WHERE empresa_id = $1 GROUP BY origem`, [
      admin.empresaId
    ]);
    // As 8 do arquivo do relógio de 30/11 e as 2 de 27/11 (outra loja e a manhã da Loja); nada do exemplo.
    expect(rows).toEqual([{ origem: "relogio", n: 10 }]);
  });
});

describe("empresa", () => {
  it("a outra empresa não vê nada desta", async () => {
    const d = dados(await dia(outra));
    expect(d.pessoas).toEqual([]);
    expect(d.semCadastro).toEqual([]);
    expect((await pedir(outra, "GET", `/api/dp/ponto/colaboradores/${ana}/mes?mes=2026-11`)).status).toBe(404);
  });
});

// Por último: o período deste arquivo (limitado a hoje) cobre dezembro, e o exemplo acima precisa de dias sem relógio.
describe("datas do arquivo", () => {
  it("batida com data futura vira linha com erro e o período não passa de hoje", async () => {
    const futuro = arquivo(cab("777", SEG, "2099-12-31"), P.linhaTipo3(1, dh(SEG, "07:00"), CPF_ANA), P.linhaTipo3(2, dh("2099-12-31", "07:00"), CPF_ANA));
    const r = await importar(editor, r777, "futuro.txt", futuro);
    expect(r.status).toBe(201);
    const d = r.corpo.data as P.ImportacaoResultado;
    expect(d.importacao).toMatchObject({ batidasNovas: 1, linhasComErro: 1 });
    expect(d.importacao.periodoAte! <= new Date().toISOString().slice(0, 10)).toBe(true);
    expect(d.erros.map((x) => x.linha)).toEqual([3]);
  });
});
