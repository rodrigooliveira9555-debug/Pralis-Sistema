import { MapaLoja as M, Whatsapp as W, type PerfilSessao } from "@cicluz/shared";
import { registrarAuditoria } from "../auditoria/auditoria.repository.ts";
import { banco } from "../banco/conexao.ts";
import { conflito, ErroDominio } from "../erros.ts";
import { canalDaEmpresa } from "../whatsapp/whatsapp.config.ts";
import * as whatsapp from "../whatsapp/whatsapp.service.ts";
import { exigirEditar } from "./colaboradores.service.ts";
import * as repo from "./mapa-loja-convites.repository.ts";
import * as mapaLoja from "./mapa-loja.service.ts";

// Convite às reservas pelo WhatsApp (Mapa da Loja, 11.3 e 11.5), com a Evolution em TESTE (decisão do Marco, 10/12/2026). O gerente toca
// "Chamar no WhatsApp" na reserva do posto vago: o servidor confere que o posto está vago de verdade agora, abre o chamado do dia (as
// vagas que faltam) e manda a mensagem da ESP §6.3 pedindo SIM ou NÃO. A resposta chega pelo webhook: o primeiro SIM fica com a vaga
// (trava no chamado); completou, os convites em aberto viram "vaga preenchida" e cada um recebe o aviso. Quem aceitou cobre a vaga no
// Mapa (decisão do Marco, 10/12/2026). Canal desligado: a tela abre o wa.me de sempre e nada é registrado.

export type ResultadoConvite = { resultado: W.ResultadoEnvio; mapa: M.MapaLojaResposta };

const desligado = () => conflito("O WhatsApp pelo servidor está desligado: use o link.", "WHATSAPP_DESLIGADO");

export async function convidar(perfil: PerfilSessao, corpo: unknown): Promise<ResultadoConvite> {
  exigirEditar(perfil);
  const { postoId, colaboradorId } = W.conviteSchema.parse(corpo);
  const empresaId = perfil.empresa.id;
  if (!canalDaEmpresa(empresaId)) throw desligado();
  const mapa = await mapaLoja.ler(perfil);
  if (mapa.exemplo) throw new ErroDominio("A padaria de exemplo é fictícia: não há a quem convidar.", 400, "DP_MAPA_EXEMPLO");
  const simulada = mapa.fonte === "simulada";
  const linha = M.montarMapa(mapa).grupos.flatMap((g) => g.linhas).find((l) => l.posto.id === postoId);
  if (!linha || linha.situacao !== "vago" || !M.conviteLiberado(linha, simulada)) {
    throw conflito("Este posto não está vago agora. Atualize o mapa.", "DP_POSTO_NAO_VAGO");
  }
  const reserva = mapa.reservas.find((r) => r.id === colaboradorId);
  if (!reserva) throw new ErroDominio("A pessoa não está no banco de reservas.", 400, "DP_NAO_E_RESERVA");

  const conviteId = await banco.transaction(async (tx) => {
    const vagasAgora = M.vagasDoChamado(linha, simulada);
    const chamado = await repo.garantirChamado(tx, { empresaId, dia: mapa.hoje, postoId, vagas: vagasAgora, criadoPor: perfil.usuarioId });
    // Quem já aceitou cobre a vaga no Mapa (não entra nas vagas de agora): o chamado passa a ser os aceitos + o que ainda falta.
    const aceitos = (await repo.convitesDoChamado(tx, chamado.id)).filter((c) => c.situacao === "aceito").length;
    const vagas = Math.min(50, aceitos + vagasAgora);
    if (chamado.vagas !== vagas || chamado.situacao !== "aberto") await repo.ajustarChamado(tx, chamado.id, { vagas, situacao: "aberto" });
    const id = await repo.inserirConvite(tx, { empresaId, chamadoId: chamado.id, colaboradorId, enviadoPor: perfil.usuarioId });
    if (!id) throw conflito(`${reserva.nome} já foi convidado para este posto hoje.`, "DP_CONVITE_REPETIDO");
    await registrarAuditoria(tx, {
      empresaId,
      atorId: perfil.usuarioId,
      entidade: "dp_cobertura_convites",
      entidadeId: id,
      acao: "criou",
      depois: { dia: mapa.hoje, postoId, colaboradorId, vagas }
    });
    return id;
  });

  let envio: whatsapp.Envio;
  try {
    envio = await whatsapp.enviar({
      empresaId,
      atorId: perfil.usuarioId,
      finalidade: "convite_reserva",
      referenciaId: conviteId,
      colaboradorId,
      numero: reserva.whatsapp,
      texto: M.mensagemReserva(linha) + " " + W.PEDIDO_DE_RESPOSTA
    });
  } catch (e) {
    await repo.desfazerConvite(conviteId);
    throw e;
  }
  // Fora da lista de teste (ou canal desligado no meio do caminho): nada saiu; o convite some e a tela abre o wa.me.
  if (envio.resultado.canal === "link") await repo.desfazerConvite(conviteId);
  else if (envio.mensagemId) await repo.ligarMensagem(conviteId, envio.mensagemId);
  return { resultado: envio.resultado, mapa: await mapaLoja.ler(perfil) };
}

// ---------- Resposta (webhook) ----------
type Aviso = { colaboradorId: string; texto: string; conviteId: string };
export type Recebida = { id: string; criadoEm: Date; respondeA: string | null };

/** Qual convite o SIM/NÃO responde: o que a pessoa citou ao responder; sem citação, só quando há um convite em aberto. Citou outra
 *  mensagem = responde a outra conversa, nada muda. Mais de um convite e nenhuma citação = não adivinha (P-87, 11/12/2026). */
export function conviteRespondido<T extends { provedorId: string | null }>(abertos: readonly T[], respondeA: string | null) {
  if (respondeA) return { convite: abertos.find((a) => a.provedorId === respondeA) ?? null, ambiguo: false };
  return { convite: abertos.length === 1 ? abertos[0]! : null, ambiguo: abertos.length > 1 };
}

/** SIM ou NÃO de uma reserva. numeroDe: o WhatsApp (decifrado) de quem precisa receber a resposta automática. A mudança vem da
 *  mensagem da pessoa, não de um usuário: o convite guarda a mensagem (resposta_mensagem_id) e a hora, e nada vai à auditoria em nome
 *  do gerente que convidou (P-87, 11/12/2026). */
export async function responder(
  empresaId: string,
  colaboradorId: string,
  resposta: W.RespostaConvite,
  recebida: Recebida,
  dia: string,
  numeroDe: (colaboradorId: string) => string | null
) {
  const abertos = await repo.convitesAbertosDaPessoaNoDia(empresaId, colaboradorId, dia, recebida.criadoEm);
  const { convite, ambiguo } = conviteRespondido(abertos, recebida.respondeA);
  const avisos: Aviso[] = convite
    ? await decidir(empresaId, colaboradorId, resposta, recebida, convite.convite.id, convite.convite.chamadoId)
    : ambiguo
      ? [{ colaboradorId, conviteId: abertos[0]!.convite.id, texto: W.TEXTO_QUAL_CONVITE }]
      : [];
  // As respostas automáticas saem depois da transação (a vaga já está decidida) e também respeitam a lista de teste.
  for (const a of avisos) {
    await whatsapp
      .enviar({
        empresaId,
        atorId: null,
        finalidade: "resposta_convite",
        referenciaId: a.conviteId,
        colaboradorId: a.colaboradorId,
        numero: numeroDe(a.colaboradorId),
        texto: a.texto
      })
      .catch(() => undefined);
  }
}

async function decidir(
  empresaId: string,
  colaboradorId: string,
  resposta: W.RespostaConvite,
  recebida: Recebida,
  conviteId: string,
  chamadoId: string
): Promise<Aviso[]> {
  return banco.transaction(async (tx): Promise<Aviso[]> => {
    const chamado = await repo.chamadoTravado(tx, empresaId, chamadoId);
    const atual = await repo.conviteTravado(tx, conviteId);
    if (!chamado || !atual || atual.situacao === "aceito" || atual.situacao === "recusado") return [];
    const eu = { colaboradorId, conviteId: atual.id };
    if (resposta === "recusado") {
      await repo.responder(tx, atual.id, { situacao: "recusado", respondidoEm: recebida.criadoEm, respostaMensagemId: recebida.id });
      return [{ ...eu, texto: W.TEXTO_RECUSADO }];
    }
    const aceitos = (await repo.convitesDoChamado(tx, chamado.id)).filter((c) => c.situacao === "aceito").length;
    if (atual.situacao === "vaga_preenchida" || chamado.situacao === "preenchido" || aceitos >= chamado.vagas) {
      if (atual.situacao !== "vaga_preenchida") {
        await repo.responder(tx, atual.id, { situacao: "vaga_preenchida", respondidoEm: null, respostaMensagemId: recebida.id });
      }
      return [{ ...eu, texto: W.TEXTO_PREENCHIDA }];
    }
    await repo.responder(tx, atual.id, { situacao: "aceito", respondidoEm: recebida.criadoEm, respostaMensagemId: recebida.id });
    const avisos: Aviso[] = [{ ...eu, texto: W.TEXTO_ACEITO }];
    if (aceitos + 1 >= chamado.vagas) {
      await repo.ajustarChamado(tx, chamado.id, { situacao: "preenchido" });
      for (const o of await repo.fecharAbertos(tx, chamado.id)) {
        avisos.push({ colaboradorId: o.colaboradorId, conviteId: o.id, texto: W.TEXTO_PREENCHIDA });
      }
    }
    return avisos;
  });
}
