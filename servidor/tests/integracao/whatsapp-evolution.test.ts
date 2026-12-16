import { randomBytes } from "node:crypto";
import { diaNegocio, type MapaLoja, type Ocorrencias, type Whatsapp } from "@cicluz/shared";
import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type * as Conexao from "../../api/src/banco/conexao.ts";
import type * as Env from "../../api/src/env.ts";
import { comSessao, criarApp, criarConta, entrar } from "./ajuda.ts";

// WhatsApp pela Evolution (TESTE, 10/12/2026; migration 0068): convite às reservas do posto vago com o primeiro SIM ficando com a vaga,
// webhook com segredo e idempotência, a mensagem recebida virando o aviso da falta (hora da chegada, travada), a confirmação pelo
// servidor e o link wa.me quando o canal está desligado ou o número está fora da lista de teste. A Evolution é um fetch falso.
// Dados fictícios.
process.env["DADOS_PESSOAIS_CHAVE"] = randomBytes(32).toString("base64");
const SEGREDO = "segredo-do-webhook-integracao-".padEnd(40, "w");

let app: FastifyInstance;
let pool: typeof Conexao.pool;
let env: typeof Env.env;
let admin: string;
let empresaId: string;
let empresaNome: string;
let caio: string;
let duda: string;
let edu: string;
const hoje = diaNegocio(new Date());
// "AAAA-MM-DDTHH:MM" em São Paulo de um instante em segundos (o mesmo formato de chegouEm e avisoEm), calculado aqui, fora do servidor.
const horaSaoPaulo = (segundos: number) => {
  const formato = { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" } as const;
  const partes = new Intl.DateTimeFormat("en-CA", formato).formatToParts(new Date(segundos * 1000));
  const p = (tipo: Intl.DateTimeFormatPartTypes) => partes.find((x) => x.type === tipo)?.value ?? "";
  return `${p("year")}-${p("month")}-${p("day")}T${p("hour")}:${p("minute")}`;
};

// Evolution falsa: guarda o que foi mandado e devolve um key.id novo a cada envio.
const enviados: { numero: string; texto: string }[] = [];
let proximo = 0;
const evolution = vi.fn(async (_url: unknown, init?: RequestInit) => {
  const corpo = JSON.parse(String(init?.body)) as { number: string; text: string };
  enviados.push({ numero: corpo.number, texto: corpo.text });
  return new Response(JSON.stringify({ key: { id: `ENV-${++proximo}`, fromMe: true } }), { status: 201 });
});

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

async function pessoa(nome: string, cpf: string, whatsapp: string) {
  const r = await app.inject({
    method: "POST",
    url: "/api/dp/colaboradores",
    headers: comSessao(admin),
    payload: { nome, cpf, whatsapp, email: "", nascimento: "1995-04-10", turno: "Manhã", postoId: null }
  });
  expect(r.statusCode).toBe(201);
  return r.json<{ data: { id: string } }>().data.id;
}

const convidar = (colaboradorId: string) =>
  convidarPara("pt-caixa", colaboradorId);
const convidarPara = (postoId: string, colaboradorId: string) =>
  app.inject({ method: "POST", url: "/api/dp/mapa-loja/convites", headers: comSessao(admin), payload: { postoId, colaboradorId } });

let seq = 0;
const webhook = (numero: string, texto: string, extra: { id?: string; segredo?: string; ts?: number; citando?: string } = {}) =>
  app.inject({
    method: "POST",
    url: "/api/whatsapp/evolution/webhook",
    headers: { authorization: `Bearer ${extra.segredo ?? SEGREDO}`, "content-type": "application/json" },
    payload: {
      event: "messages.upsert",
      instance: "chip-teste",
      data: {
        key: { id: extra.id ?? `REC-${++seq}`, remoteJid: `${numero}@s.whatsapp.net`, fromMe: false },
        message: extra.citando ? { extendedTextMessage: { text: texto, contextInfo: { stanzaId: extra.citando } } } : { conversation: texto },
        ...(extra.ts ? { messageTimestamp: extra.ts } : {})
      }
    }
  });
const situacao = (r: { json: <T>() => T }) => r.json<{ data: { situacao: string } }>().data.situacao;

const situacoes = async () =>
  (
    await pool.query<{ colaborador_id: string; situacao: string }>(
      `SELECT colaborador_id, situacao FROM dp_cobertura_convites WHERE empresa_id = $1 ORDER BY enviado_em`,
      [empresaId]
    )
  ).rows;

beforeAll(async () => {
  vi.stubGlobal("fetch", evolution);
  app = await criarApp();
  ({ pool } = await import("../../api/src/banco/conexao.ts"));
  ({ env } = await import("../../api/src/env.ts"));
  const a = await criarConta("administrador");
  empresaId = a.empresaId;
  empresaNome = a.empresaNome;
  admin = (await entrar(app, a.email, a.senha)).cookie;
  Object.assign(env, {
    EVOLUTION_LIGADO: "1",
    EVOLUTION_URL: "https://evolution.exemplo.test",
    EVOLUTION_API_KEY: "apikey-integracao",
    EVOLUTION_INSTANCIA: "chip-teste",
    EVOLUTION_EMPRESA_ID: empresaId,
    EVOLUTION_WEBHOOK_SEGREDO: SEGREDO,
    EVOLUTION_NUMEROS_TESTE: "(32) 99999-0101, (32) 99999-0102, (32) 99999-0103"
  });
  // Um posto de Caixa com 1 vaga e ninguém nele: vaga real, convite liberado mesmo com a presença simulada.
  const arvore = {
    tree: [
      {
        id: "a1",
        name: "Loja",
        children: [
          { id: "s1", name: "Caixa", postos: [{ id: "pt-caixa", cargoId: "ref:0", horarioId: "", contratacao: "clt", pagamento: "mensalista", vagas: 1 }], children: [] },
          // Dois postos vagos a mais: a mesma reserva convidada para os dois (o SIM tem de dizer qual; P-88).
          {
            id: "s2",
            name: "Forno",
            postos: [
              { id: "pt-forno", cargoId: "ref:0", horarioId: "", contratacao: "clt", pagamento: "mensalista", vagas: 1 },
              { id: "pt-balcao", cargoId: "ref:0", horarioId: "", contratacao: "clt", pagamento: "mensalista", vagas: 1 }
            ],
            children: []
          }
        ]
      }
    ],
    history: []
  };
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
  caio = await pessoa("Caio Reserva Fictício", cpfDe("111222333"), "(32) 99999-0101");
  duda = await pessoa("Duda Reserva Fictícia", cpfDe("444555666"), "(32) 99999-0102");
  edu = await pessoa("Edu Fora da Lista", cpfDe("777888999"), "(32) 99999-0199");
});

afterAll(async () => {
  vi.unstubAllGlobals();
  await app.close();
  await pool.end();
});

describe("convite às reservas pelo WhatsApp (Mapa da Loja)", () => {
  it("convida pelo servidor, registra e não convida duas vezes a mesma pessoa", async () => {
    const r = await convidar(caio);
    expect(r.statusCode).toBe(200);
    const { resultado, mapa } = r.json<{ data: { resultado: Whatsapp.ResultadoEnvio; mapa: MapaLoja.MapaLojaResposta } }>().data;
    expect(resultado.canal).toBe("evolution");
    expect(enviados.at(-1)).toEqual({ numero: "5532999990101", texto: expect.stringContaining("Responda SIM ou NÃO.") });
    expect(mapa.whatsapp).toEqual({ ativo: true, podeConvidar: true });
    expect(mapa.coberturas).toEqual([
      { postoId: "pt-caixa", vagas: 1, situacao: "aberto", convites: [expect.objectContaining({ colaboradorId: caio, situacao: "enviado" })] }
    ]);
    expect((await convidar(caio)).statusCode).toBe(409);
    expect((await convidar(duda)).statusCode).toBe(200);
  });

  it("número fora da lista de teste: nada sai, volta o link wa.me e o convite não fica registrado", async () => {
    const antes = enviados.length;
    const r = await convidar(edu);
    expect(r.statusCode).toBe(200);
    expect(r.json<{ data: { resultado: Whatsapp.ResultadoEnvio } }>().data.resultado).toEqual({
      canal: "link",
      motivo: "fora_da_lista",
      link: expect.stringMatching(/^https:\/\/wa\.me\/5532999990199\?text=/)
    });
    expect(enviados.length).toBe(antes);
    expect((await situacoes()).map((s) => s.colaborador_id)).not.toContain(edu);
    const { rows } = await pool.query(`SELECT situacao FROM whatsapp_mensagens WHERE empresa_id = $1 AND colaborador_id = $2`, [empresaId, edu]);
    expect(rows).toEqual([{ situacao: "bloqueada_teste" }]);
  });

  it("webhook sem o segredo certo é 401 e não grava", async () => {
    expect((await webhook("5532999990101", "sim", { segredo: "errado" })).statusCode).toBe(401);
    const { rowCount } = await pool.query(`SELECT 1 FROM whatsapp_mensagens WHERE direcao = 'recebida'`);
    expect(rowCount).toBe(0);
  });

  it("dois SIM ao mesmo tempo: só um fica com a vaga, o outro recebe 'vaga preenchida'", async () => {
    const [a, b] = await Promise.all([webhook("5532999990101", "Sim"), webhook("5532999990102", "SIM!")]);
    expect([a.statusCode, b.statusCode]).toEqual([200, 200]);
    const s = await situacoes();
    expect(s.filter((x) => x.situacao === "aceito")).toHaveLength(1);
    expect(s.filter((x) => x.situacao === "vaga_preenchida")).toHaveLength(1);
    const textos = enviados.map((e) => e.texto);
    expect(textos).toContain("Obrigado! A vaga é sua. O gerente confirma os detalhes com você.");
    expect(textos).toContain("Obrigado! A vaga de hoje já foi preenchida.");
    const { rows } = await pool.query<{ situacao: string }>(`SELECT situacao FROM dp_cobertura_chamados WHERE empresa_id = $1`, [empresaId]);
    expect(rows).toEqual([{ situacao: "preenchido" }]);
  });

  it("quem aceitou cobre a vaga no mapa e o posto deixa de estar vago", async () => {
    const r = await app.inject({ method: "GET", url: "/api/dp/mapa-loja", headers: comSessao(admin) });
    const mapa = r.json<{ data: MapaLoja.MapaLojaResposta }>().data;
    const aceito = (await situacoes()).find((x) => x.situacao === "aceito")!.colaborador_id;
    expect(mapa.pessoas).toEqual([expect.objectContaining({ id: aceito, postoId: "pt-caixa", marca: "aguardando", cobertura: { aceitouEm: expect.any(String) } })]);
    expect((await convidar(edu)).statusCode).toBe(409);
  });

  it("a mesma mensagem duas vezes (reenvio da Evolution) é gravada uma vez só", async () => {
    const primeira = await webhook("5532999990101", "não", { id: "REC-REPETIDA" });
    const segunda = await webhook("5532999990101", "não", { id: "REC-REPETIDA" });
    expect(primeira.json<{ data: { situacao: string } }>().data.situacao).toBe("gravada");
    expect(segunda.json<{ data: { situacao: string } }>().data.situacao).toBe("repetida");
    const { rowCount } = await pool.query(`SELECT 1 FROM whatsapp_mensagens WHERE provedor_id = 'REC-REPETIDA'`);
    expect(rowCount).toBe(1);
  });

  it("a resposta muda o convite sem pôr o gerente como autor (P-88)", async () => {
    const { rows } = await pool.query(`SELECT 1 FROM auditoria WHERE empresa_id = $1 AND entidade = 'dp_cobertura_convites' AND acao = 'alterou'`, [
      empresaId
    ]);
    expect(rows).toEqual([]);
    const automaticas = await pool.query<{ enviado_por: string | null }>(
      `SELECT enviado_por FROM whatsapp_mensagens WHERE empresa_id = $1 AND finalidade = 'resposta_convite'`,
      [empresaId]
    );
    expect(automaticas.rows.length).toBeGreaterThan(0);
    expect(automaticas.rows.every((r) => r.enviado_por === null)).toBe(true);
  });

  it("dois convites em aberto: o SIM sem citar não adivinha; citando, vale o convite citado (P-88)", async () => {
    const livre = (await situacoes()).find((x) => x.situacao !== "aceito")!.colaborador_id;
    const numero = livre === caio ? "5532999990101" : "5532999990102";
    expect((await convidarPara("pt-forno", livre)).statusCode).toBe(200);
    expect((await convidarPara("pt-balcao", livre)).statusCode).toBe(200);
    const doPosto = async (postoId: string) =>
      (
        await pool.query<{ situacao: string; provedor_id: string }>(
          `SELECT c.situacao, m.provedor_id FROM dp_cobertura_convites c JOIN dp_cobertura_chamados ch ON ch.id = c.chamado_id
             JOIN whatsapp_mensagens m ON m.id = c.mensagem_id WHERE ch.empresa_id = $1 AND ch.posto_id = $2`,
          [empresaId, postoId]
        )
      ).rows[0]!;
    expect(situacao(await webhook(numero, "sim"))).toBe("gravada");
    expect((await doPosto("pt-forno")).situacao).toBe("enviado");
    expect((await doPosto("pt-balcao")).situacao).toBe("enviado");
    expect(enviados.at(-1)!.texto).toBe("Você tem mais de um convite hoje. Toque em Responder na mensagem do convite e escreva SIM ou NÃO.");
    // Citou outra mensagem (não um convite): nada muda.
    await webhook(numero, "sim", { citando: "MENSAGEM-QUALQUER" });
    expect((await doPosto("pt-balcao")).situacao).toBe("enviado");
    await webhook(numero, "sim", { citando: (await doPosto("pt-balcao")).provedor_id });
    expect((await doPosto("pt-balcao")).situacao).toBe("aceito");
    expect((await doPosto("pt-forno")).situacao).toBe("enviado");
  });

  it("número fora da lista ou fora do cadastro não é gravado (P-88)", async () => {
    const antes = (await pool.query(`SELECT 1 FROM whatsapp_mensagens WHERE direcao = 'recebida'`)).rowCount;
    // Na lista de teste, mas ninguém do cadastro tem este número.
    expect(situacao(await webhook("5532999990103", "sim"))).toBe("ignorada");
    // Fora da lista de teste (mesmo sendo de alguém do cadastro).
    expect(situacao(await webhook("5532999990199", "sim"))).toBe("ignorada");
    expect((await pool.query(`SELECT 1 FROM whatsapp_mensagens WHERE direcao = 'recebida'`)).rowCount).toBe(antes);
  });
});

describe("aviso de ausência pelo WhatsApp (Ocorrências)", () => {
  const BASE = "/api/dp/ocorrencias";
  it("a mensagem recebida vira o aviso: a hora é a da chegada, não a digitada", async () => {
    await pool.query(`UPDATE colaboradores SET situacao = 'ativo' WHERE empresa_id = $1 AND id = $2`, [empresaId, duda]);
    // A hora da chegada fica SEMPRE no passado (hora futura o servidor troca pela de agora: horaQueVale). Dois minutos atrás,
    // no minuto cheio, e no mesmo dia de hoje em São Paulo; logo depois da meia-noite, o minuto de agora.
    const minutoCheio = Math.floor(Date.now() / 60_000) * 60;
    const chegou = horaSaoPaulo(minutoCheio - 120).startsWith(hoje) ? minutoCheio - 120 : minutoCheio;
    const esperado = horaSaoPaulo(chegou);
    expect((await webhook("5532999990102", "Bom dia, não vou conseguir ir hoje", { ts: chegou })).statusCode).toBe(200);
    const lista = await app.inject({ method: "GET", url: `/api/whatsapp/recebidas?colaboradorId=${duda}&dia=${hoje}`, headers: comSessao(admin) });
    const recebidas = lista.json<{ data: { ativo: boolean; mensagens: Whatsapp.MensagemRecebidaTela[] } }>().data;
    const aviso = recebidas.mensagens.find((m) => m.texto?.startsWith("Bom dia"))!;
    expect(aviso.chegouEm).toBe(esperado);
    const r = await app.inject({
      method: "POST",
      url: BASE,
      headers: comSessao(admin),
      payload: {
        colaboradorId: duda,
        tipo: "falta_injustificada",
        data: hoje,
        dias: 1,
        situacao: "pendente",
        comunicado: true,
        motivo: null,
        observacao: null,
        versao: null,
        avisoEm: `${hoje}T06:00`,
        avisoCanal: "ligacao",
        avisoMensagemId: aviso.id,
        entradaPrevista: "14:00",
        excecaoGrave: false
      }
    });
    expect(r.statusCode).toBe(201);
    const corpo = r.json<{ data: { id: string } & Ocorrencias.OcorrenciasResposta }>().data;
    const gravada = corpo.ocorrencias.find((o) => o.id === corpo.id)!;
    expect(gravada).toMatchObject({ avisoEm: esperado, avisoCanal: "whatsapp", avisoMensagemId: aviso.id });

    const conf = await app.inject({ method: "POST", url: `${BASE}/${corpo.id}/whatsapp`, headers: comSessao(admin), payload: { finalidade: "aviso_confirmacao" } });
    expect(conf.json<{ data: Whatsapp.ResultadoEnvio }>().data.canal).toBe("evolution");
    expect(enviados.at(-1)!.texto).toContain("Recebemos seu aviso de ausência");
    const { rows } = await pool.query<{ depois: Record<string, unknown> }>(
      `SELECT depois FROM auditoria WHERE entidade = 'whatsapp_envio' AND depois->>'referenciaId' = $1`,
      [corpo.id]
    );
    expect(rows).toEqual([{ depois: expect.objectContaining({ finalidade: "aviso_confirmacao", numero: "****0102", situacao: "enviada" }) }]);
    expect(JSON.stringify(rows)).not.toContain("Recebemos");
  });

  it("sem 'Dado de saúde' a lista traz só a hora: o texto não sai nem vai à auditoria (P-88)", async () => {
    const c = await criarConta("usuario", empresaNome);
    await pool.query(`UPDATE perfis_usuarios SET acessos_configurados_em = now() WHERE usuario_id = $1`, [c.usuarioId]);
    const { rows } = await pool.query<{ id: string }>(`INSERT INTO cargos_acesso (empresa_id, nome) VALUES ($1, 'DP sem saúde') RETURNING id`, [empresaId]);
    for (const p of ["pessoas_visualizar", "pessoas_editar"]) {
      await pool.query(`INSERT INTO cargos_acesso_permissoes (cargo_id, permissao) VALUES ($1, $2)`, [rows[0]!.id, p]);
    }
    await pool.query(`INSERT INTO usuarios_cargos_acesso (usuario_id, cargo_id) VALUES ($1, $2)`, [c.usuarioId, rows[0]!.id]);
    const semSaude = (await entrar(app, c.email, c.senha)).cookie;
    const lista = await app.inject({ method: "GET", url: `/api/whatsapp/recebidas?colaboradorId=${duda}&dia=${hoje}`, headers: comSessao(semSaude) });
    expect(lista.statusCode).toBe(200);
    const { mensagens } = lista.json<{ data: { mensagens: Whatsapp.MensagemRecebidaTela[] } }>().data;
    expect(mensagens.length).toBeGreaterThan(0);
    expect(mensagens.every((m) => m.texto === null && m.textoOculto)).toBe(true);
    expect(JSON.stringify(mensagens)).not.toContain("Bom dia");
    const lidas = await pool.query(`SELECT 1 FROM auditoria WHERE ator_id = $1 AND acao = 'visualizou'`, [c.usuarioId]);
    expect(lidas.rowCount).toBe(0);
  });

  it("retenção: o texto com mais de 90 dias vira vazio; a hora e o vínculo ficam (P-88)", async () => {
    const { aplicarRetencao } = await import("../../api/src/whatsapp/whatsapp.retencao.ts");
    const { rows } = await pool.query<{ id: string }>(
      `SELECT id FROM whatsapp_mensagens WHERE empresa_id = $1 AND texto_cifrado IS NOT NULL ORDER BY criado_em LIMIT 2`,
      [empresaId]
    );
    const [velha, nova] = [rows[0]!.id, rows[1]!.id];
    // Banco de teste: a mensagem "envelhece" 91 dias.
    await pool.query(`UPDATE whatsapp_mensagens SET criado_em = now() - interval '91 days' WHERE id = $1`, [velha]);
    expect(await aplicarRetencao()).toBe(1);
    const depois = await pool.query<{ id: string; texto_cifrado: string | null; criado_em: Date }>(
      `SELECT id, texto_cifrado, criado_em FROM whatsapp_mensagens WHERE id = ANY($1)`,
      [[velha, nova]]
    );
    expect(depois.rows.find((r) => r.id === velha)).toMatchObject({ texto_cifrado: null, criado_em: expect.any(Date) });
    expect(depois.rows.find((r) => r.id === nova)!.texto_cifrado).not.toBeNull();
  });

  it("mensagem de outra pessoa não vira aviso", async () => {
    const { rows } = await pool.query<{ id: string }>(`SELECT id FROM whatsapp_mensagens WHERE colaborador_id = $1 AND direcao = 'recebida' LIMIT 1`, [caio]);
    const r = await app.inject({
      method: "POST",
      url: BASE,
      headers: comSessao(admin),
      payload: { colaboradorId: duda, tipo: "falta_injustificada", data: hoje, dias: 1, situacao: "pendente", comunicado: true, motivo: null, observacao: null, versao: null, avisoEm: null, avisoCanal: null, avisoMensagemId: rows[0]!.id, entradaPrevista: null, excecaoGrave: false }
    });
    expect(r.statusCode).toBe(400);
  });

  it("canal desligado: a confirmação volta como link wa.me e o webhook responde 404", async () => {
    env.EVOLUTION_LIGADO = "0";
    const { rows } = await pool.query<{ id: string }>(`SELECT id FROM ocorrencias WHERE empresa_id = $1 LIMIT 1`, [empresaId]);
    const r = await app.inject({ method: "POST", url: `${BASE}/${rows[0]!.id}/whatsapp`, headers: comSessao(admin), payload: { finalidade: "aviso_confirmacao" } });
    expect(r.json<{ data: Whatsapp.ResultadoEnvio }>().data).toEqual({ canal: "link", motivo: "desligado", link: expect.stringContaining("https://wa.me/5532999990102") });
    expect((await webhook("5532999990101", "sim")).statusCode).toBe(404);
    env.EVOLUTION_LIGADO = "1";
  });
});

describe("o banco também recusa (0068)", () => {
  it("convite respondido sem hora e mensagem com final inválido", async () => {
    await expect(pool.query(`UPDATE dp_cobertura_convites SET respondido_em = NULL WHERE situacao = 'aceito'`)).rejects.toThrow(/dp_cobertura_convites_resposta_check/);
    await expect(
      pool.query(
        `INSERT INTO whatsapp_mensagens (empresa_id, direcao, numero_hash, numero_final, situacao) VALUES ($1, 'enviada', 'h', '12', 'enviada')`,
        [empresaId]
      )
    ).rejects.toThrow(/whatsapp_mensagens_final_check/);
  });
});
