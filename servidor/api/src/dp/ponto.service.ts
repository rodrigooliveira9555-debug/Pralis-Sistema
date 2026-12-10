import { diaNegocio, mascararCpf, valorNaData, Ponto as P, type PerfilSessao } from "@cicluz/shared";
import { registrarAuditoria } from "../auditoria/auditoria.repository.ts";
import { tem } from "../auth/permissoes.ts";
import { banco } from "../banco/conexao.ts";
import { chavesDadosPessoais } from "../cripto/chaves.ts";
import { decifrar } from "../cripto/dados-pessoais.ts";
import { ErroDominio, proibido } from "../erros.ts";
import { podeEditar, podeVer } from "./colaboradores.service.ts";
import { vigenciasDoParametro } from "./parametros.repository.ts";
import * as repo from "./ponto.repository.ts";
import { postosComNomes } from "./postos.service.ts";

// Ponto (DP bloco 10, 0063): DES - Ponto Eletrônico Importação. Ver: quem vê pessoas. Importar, gerar e apagar o exemplo: quem edita
// pessoas. Ajustar: a permissão "Aprovar ajustes de ponto" (dp_ponto_aprovar) ou o administrador. A batida bruta nunca muda; o ajuste
// é uma camada à parte (ESP §5). O previsto vem do posto do colaborador no dia (D4); a tolerância, de DES - Parâmetros do DP no dia.
// Nada aqui calcula dinheiro, hora extra ou prazo de justificativa (10.7 e R1 ficam fora).

export const CTX_CPF_BATIDA = "dp_ponto_batidas.cpf";

export const podeImportar = podeEditar;
export const podeAjustar = (perfil: PerfilSessao) => perfil.papel === "administrador" || tem(perfil, "dp_ponto_aprovar");

export function exigirVer(perfil: PerfilSessao) {
  if (!podeVer(perfil)) throw proibido("O ponto é de quem vê colaboradores.", "PONTO_SEM_ACESSO");
}
export function exigirImportar(perfil: PerfilSessao) {
  exigirVer(perfil);
  if (!podeImportar(perfil)) throw proibido("Importar o ponto é de quem edita colaboradores.", "PONTO_SEM_ACESSO");
}
export const invalido = (mensagem: string) => new ErroDominio(mensagem, 400, "PONTO_INVALIDO");

const hhmm = (v: string) => v.slice(0, 5);
const somarDia = (dia: string, n: number) => {
  const d = new Date(dia + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
export function diasEntre(de: string, ate: string): string[] {
  const dias: string[] = [];
  for (let d = de; d <= ate; d = somarDia(d, 1)) dias.push(d);
  return dias;
}

type Pessoa = Awaited<ReturnType<typeof repo.pessoas>>[number];

/** Previsto de cada pessoa em cada dia (vínculo que valia no dia → posto → horário), com o nome do posto e o lugar dele e os de cima
 *  (para saber que relógio cobre a pessoa; null = sem posto). */
export async function previstos(empresaId: string, de: string, ate: string, colaboradorId?: string) {
  const [vinculos, horarios, { lugares, postos }] = await Promise.all([
    repo.vinculos(empresaId, de, ate, colaboradorId),
    repo.horariosDaEmpresa(empresaId),
    postosComNomes(empresaId)
  ]);
  const horario = new Map(horarios.map((h) => [h.id, h]));
  const posto = new Map(postos.map((p) => [p.id, p]));
  const lugar = new Map(lugares.map((l) => [l.id, l.nome]));
  return (pessoaId: string, dia: string) => {
    const v = vinculos
      .filter((x) => x.colaboradorId === pessoaId && x.inicio <= dia && (!x.fim || x.fim >= dia))
      .sort((a, b) => b.inicio.localeCompare(a.inicio))[0];
    const p = v ? posto.get(v.postoId) : undefined;
    const h = p?.horarioId ? horario.get(p.horarioId) : undefined;
    const doPosto: P.HorarioDoPosto | null = h
      ? {
          nome: h.nome,
          escala: h.escala,
          diasSemana: h.diasSemana,
          entrada: h.entrada && hhmm(h.entrada),
          saida: h.saida && hhmm(h.saida),
          intervaloInicio: h.intervaloInicio && hhmm(h.intervaloInicio),
          intervaloMin: h.intervaloMin,
          porDia: (h.porDia ?? {}) as Record<string, unknown>
        }
      : null;
    return {
      posto: p ? [p.cargoNome ?? "Cargo", lugar.get(p.localId)].filter(Boolean).join(" · ") : null,
      horario: h?.nome ?? null,
      previsto: P.previstoDoDia(doPosto, dia),
      lugares: p ? P.lugarEAcima(p.localId, lugares) : null
    };
  };
}

/** Tolerâncias que valiam em cada dia (DES - Parâmetros do DP, com vigência). */
async function tolerancias(empresaId: string) {
  const [m, d] = await Promise.all([
    vigenciasDoParametro(empresaId, "tolerancia_marcacao_min"),
    vigenciasDoParametro(empresaId, "tolerancia_dia_min")
  ]);
  return (dia: string): P.Tolerancias => ({
    marcacaoMin: valorNaData("tolerancia_marcacao_min", m, dia).valor,
    diaMin: valorNaData("tolerancia_dia_min", d, dia).valor
  });
}

/** Monta os dias de [de, ate] das pessoas dadas: batidas pelo hash do CPF, ajustes, previsto e cobertura (por lugar e hora da geração
 *  do arquivo, ponto-cobertura.ts). */
async function montar(empresaId: string, gente: Pessoa[], de: string, ate: string, colaboradorId?: string) {
  const hashes = gente.map((p) => p.cpfHash);
  const [batidas, ajustes, prev, tol, periodos, relogios] = await Promise.all([
    repo.batidas(banco, empresaId, de, ate, colaboradorId ? hashes : undefined),
    repo.ajustes(banco, empresaId, de, ate, colaboradorId),
    previstos(empresaId, de, ate, colaboradorId),
    tolerancias(empresaId),
    repo.periodosCobertos(banco, empresaId, de, ate),
    repo.relogiosQueCobrem(banco, empresaId)
  ]);
  // Algum arquivo cobre o dia (o aviso do topo da tela); a conta de cada pessoa usa a cobertura dela.
  const coberto = (dia: string) => periodos.some((x) => x.de !== null && x.ate !== null && x.de <= dia && x.ate >= dia);
  const pessoaDoHash = new Map(gente.map((p) => [p.cpfHash, p]));
  const calcular = (p: Pessoa, dia: string): P.PessoaNoDia => {
    const bs: P.BatidaDoDia[] = batidas
      .filter((b) => b.cpfHash === p.cpfHash && b.data === dia)
      .map((b) => ({ id: b.id, hora: hhmm(b.hora), nsr: b.nsr, origem: b.origem as P.OrigemPonto }));
    const as: P.AjusteDoDia[] = ajustes
      .filter((x) => x.a.colaboradorId === p.id && x.a.dia === dia)
      .map(({ a, porNome }) => ({
        id: a.id,
        posicao: a.posicao as P.Posicao,
        tipo: a.tipo as P.TipoAjuste,
        batidaId: a.batidaId,
        hora: a.hora && hhmm(a.hora),
        motivo: a.motivo,
        porNome,
        criadoEm: a.criadoEm.toISOString()
      }));
    const pv = prev(p.id, dia);
    return {
      colaboradorId: p.id,
      nome: p.nome,
      posto: pv.posto,
      horario: pv.horario,
      previsto: pv.previsto,
      batidas: bs,
      ajustes: as,
      dia: P.calcularDia(pv.previsto, bs, as, tol(dia), P.coberturaDoDia(dia, pv.lugares, relogios, periodos))
    };
  };
  return { batidas, pessoaDoHash, calcular, tol, coberto };
}

export async function dia(perfil: PerfilSessao, data: string): Promise<P.PontoDiaResposta> {
  exigirVer(perfil);
  if (!P.diaExiste(data)) throw invalido("Informe um dia válido.");
  const empresaId = perfil.empresa.id;
  const todos = await repo.pessoas(banco, empresaId);
  const m = await montar(empresaId, todos, data, data);
  // Entra quem está ativo e quem bateu ponto no dia (mesmo inativo).
  const comBatida = new Set(m.batidas.map((b) => m.pessoaDoHash.get(b.cpfHash)?.id).filter(Boolean));
  const gente = todos.filter((p) => p.situacao === "ativo" || comBatida.has(p.id));
  const pessoas = gente.map((p) => m.calcular(p, data)).sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
  const soltas = m.batidas.filter((b) => !m.pessoaDoHash.has(b.cpfHash));
  const semCadastro: P.BatidaSemCadastro[] = [];
  if (soltas.length) {
    const chaves = chavesDadosPessoais();
    const porHash = new Map<string, P.BatidaSemCadastro>();
    for (const b of soltas) {
      const item = porHash.get(b.cpfHash) ?? {
        cpfMascarado: mascararCpf(decifrar(chaves, b.cpfCifrado, CTX_CPF_BATIDA)),
        horas: [],
        origem: b.origem as P.OrigemPonto
      };
      item.horas.push(hhmm(b.hora));
      porHash.set(b.cpfHash, item);
    }
    semCadastro.push(...porHash.values());
  }
  return {
    data,
    hoje: diaNegocio(new Date()),
    tolerancias: m.tol(data),
    coberto: m.coberto(data),
    origens: [...new Set(m.batidas.map((b) => b.origem as P.OrigemPonto))].sort(),
    pessoas,
    semCadastro,
    podeImportar: podeImportar(perfil),
    podeAjustar: podeAjustar(perfil)
  };
}

export async function mes(perfil: PerfilSessao, colaboradorId: string, mesAno: string): Promise<P.PontoMesResposta> {
  exigirVer(perfil);
  const empresaId = perfil.empresa.id;
  const [p] = await repo.pessoas(banco, empresaId, colaboradorId);
  if (!p) throw new ErroDominio("Colaborador não encontrado.", 404, "COLABORADOR_NAO_ENCONTRADO");
  const de = mesAno + "-01";
  const ate = somarDia(somarDia(de, 31).slice(0, 7) + "-01", -1);
  const m = await montar(empresaId, [p], de, ate, colaboradorId);
  return {
    colaboradorId: p.id,
    nome: p.nome,
    mes: mesAno,
    dias: diasEntre(de, ate).map((d) => ({ ...m.calcular(p, d), data: d, tolerancias: m.tol(d) })),
    podeAjustar: podeAjustar(perfil)
  };
}

/** Ajuste de uma posição do dia (10.4): só acrescenta; o realizado não muda. */
export async function ajustar(perfil: PerfilSessao, corpo: unknown): Promise<{ id: string }> {
  exigirVer(perfil);
  if (!podeAjustar(perfil)) throw proibido('Ajustar o ponto precisa da permissão "Aprovar ajustes de ponto".', "PONTO_SEM_ACESSO");
  const e = P.ajusteEnvioSchema.parse(corpo);
  const empresaId = perfil.empresa.id;
  if (!P.diaExiste(e.dia) || e.dia > diaNegocio(new Date())) throw invalido("O ajuste é de um dia que já passou ou de hoje.");
  if ((e.tipo === "batida") !== (e.batidaId !== null)) throw invalido("Escolha a batida que vai nesta posição.");
  if ((e.tipo === "horario_informado") !== (e.hora !== null)) throw invalido("Informe o horário.");
  const [p] = await repo.pessoas(banco, empresaId, e.colaboradorId);
  if (!p) throw new ErroDominio("Colaborador não encontrado.", 404, "COLABORADOR_NAO_ENCONTRADO");
  const pv = (await previstos(empresaId, e.dia, e.dia, p.id))(p.id, e.dia).previsto;
  if (pv.tipo !== "trabalho" || !pv.posicoes.some((x) => x.posicao === e.posicao)) {
    throw invalido("Esta posição não existe no horário previsto do dia.");
  }
  return banco.transaction(async (tx) => {
    // O ajuste só é "exemplo" (e sai junto ao apagar o exemplo) quando o DIA é de exemplo: escolhe uma batida de exemplo, ou o dia
    // tem batidas de exemplo e nada de relógio para a pessoa (vale também para quem ficou sem batida no exemplo). Relógio e exemplo não
    // se misturam no mesmo dia (a importação recusa). Ajuste feito antes de importar o relógio é de relógio e nunca some.
    let origem: P.OrigemPonto = "relogio";
    if (e.batidaId) {
      const b = await repo.batida(tx, empresaId, e.batidaId);
      if (!b || b.cpfHash !== p.cpfHash || b.data !== e.dia) throw invalido("Essa batida não é deste colaborador neste dia.");
      if (b.origem === "exemplo") origem = "exemplo";
    } else if (
      (await repo.diasComExemplo(tx, empresaId, e.dia, e.dia)).has(e.dia) &&
      !(await repo.diaTemRelogio(tx, empresaId, p.cpfHash, e.dia))
    ) {
      origem = "exemplo";
    }
    const id = await repo.inserirAjuste(tx, empresaId, {
      colaboradorId: p.id,
      dia: e.dia,
      posicao: e.posicao,
      tipo: e.tipo,
      batidaId: e.batidaId,
      hora: e.hora,
      motivo: e.motivo,
      origem,
      criadoPor: perfil.usuarioId
    });
    await registrarAuditoria(tx, {
      empresaId,
      atorId: perfil.usuarioId,
      entidade: "dp_ponto_ajustes",
      entidadeId: id,
      acao: "criou",
      depois: { colaboradorId: p.id, dia: e.dia, posicao: e.posicao, tipo: e.tipo, batidaId: e.batidaId, hora: e.hora, origem },
      motivo: e.motivo
    });
    return { id };
  });
}
