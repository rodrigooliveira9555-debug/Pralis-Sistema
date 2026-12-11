import { Ocorrencias as O, Whatsapp as W, type PerfilSessao } from "@cicluz/shared";
import { registrarAuditoria } from "../auditoria/auditoria.repository.ts";
import { banco, type TransacaoBanco } from "../banco/conexao.ts";
import { chavesDadosPessoais } from "../cripto/chaves.ts";
import { decifrar } from "../cripto/dados-pessoais.ts";
import { ErroDominio } from "../erros.ts";
import * as whatsapp from "../whatsapp/whatsapp.service.ts";
import * as mensagens from "../whatsapp/whatsapp.repository.ts";
import { canalDaEmpresa } from "../whatsapp/whatsapp.config.ts";
import * as pessoas from "./colaboradores.repository.ts";
import { CTX, exigirEditar, naoEncontrado, podeVerSaude } from "./colaboradores.service.ts";
import * as repo from "./ocorrencias.repository.ts";

// WhatsApp das Ocorrências (DP 09a e 09b) pela Evolution, só TESTE (10/12/2026). Os mesmos botões de antes: "Confirmar pelo WhatsApp"
// (aviso de ausência) e "Lembrar pelo WhatsApp" (atestado pendente). A mensagem sai com o que está GRAVADO na ocorrência e com os modelos
// neutros do shared (sem motivo, sem saúde). Canal desligado ou número fora da lista de teste: a resposta traz o link wa.me de reserva.
// Recebimento (9.2): a mensagem que chegou pelo chip pode virar o aviso da falta; aí a hora do aviso é a da chegada, fixada aqui.

const naoAchada = () => new ErroDominio("Ocorrência não encontrada. Recarregue a lista.", 404, "OCORRENCIA_NAO_ENCONTRADA");
const dataHoraCurta = (v: string | null) => (v ? v.replace(" ", "T").slice(0, 16) : null);

export async function enviar(perfil: PerfilSessao, id: string, corpo: unknown): Promise<W.ResultadoEnvio> {
  exigirEditar(perfil);
  const { finalidade } = W.envioOcorrenciaSchema.parse(corpo);
  const empresaId = perfil.empresa.id;
  const { o, numero } = await banco.transaction(async (tx) => {
    const o = await repo.ocorrencia(tx, empresaId, id);
    if (!o) throw naoAchada();
    const pessoa = await pessoas.colaborador(tx, empresaId, o.colaboradorId);
    if (!pessoa) throw naoEncontrado();
    const numero = pessoa.whatsappCifrado ? decifrar(chavesDadosPessoais(), pessoa.whatsappCifrado, CTX.whatsapp) : null;
    return { o, numero };
  });
  if (o.situacao === "cancelado") throw new ErroDominio("Ocorrência cancelada: nada a mandar.", 400, "OCORRENCIA_CANCELADA");
  const texto = textoDe(finalidade, o);
  const { resultado } = await whatsapp.enviar({
    empresaId,
    atorId: perfil.usuarioId,
    finalidade,
    referenciaId: o.id,
    colaboradorId: o.colaboradorId,
    numero,
    texto
  });
  return resultado;
}

function textoDe(finalidade: "aviso_confirmacao" | "atestado_lembrete", o: repo.LinhaOcorrencia) {
  if (finalidade === "aviso_confirmacao") {
    const avisoEm = dataHoraCurta(o.avisoEm);
    if (!avisoEm) throw new ErroDominio("Grave a data e a hora do aviso antes de confirmar.", 400, "OCORRENCIA_SEM_AVISO");
    return O.Aviso.textoDaConfirmacao(o.data, avisoEm);
  }
  const prazo = dataHoraCurta(o.atestadoPrazoEm);
  if (!prazo || o.atestadoEntregueEm) throw new ErroDominio("Não há atestado pendente nesta ocorrência.", 400, "OCORRENCIA_SEM_ATESTADO");
  return O.Aviso.textoDoLembrete(o.data, prazo);
}

// ---------- Recebidas (aviso de ausência pelo canal) ----------
const SAO_PAULO = "-03:00";
const somaDias = (dia: string, n: number) => {
  const d = new Date(dia + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

/** As mensagens que a pessoa mandou ao chip no dia da falta e no anterior, com a hora que vale (para o DP escolher o aviso). O texto é
 *  livre e pode ter dado de saúde: só sai para quem tem "Dado de saúde" (como o CID da ocorrência), e só essa leitura vai à auditoria;
 *  quem só edita pessoas escolhe pela hora (P-87, 11/12/2026). */
export async function recebidas(perfil: PerfilSessao, query: unknown): Promise<{ ativo: boolean; mensagens: W.MensagemRecebidaTela[] }> {
  exigirEditar(perfil);
  const { colaboradorId, dia } = W.recebidasQuerySchema.parse(query);
  const empresaId = perfil.empresa.id;
  if (!canalDaEmpresa(empresaId)) return { ativo: false, mensagens: [] };
  const desde = new Date(`${somaDias(dia, -1)}T00:00:00${SAO_PAULO}`);
  const ate = new Date(`${somaDias(dia, 1)}T00:00:00${SAO_PAULO}`);
  const linhas = await mensagens.recebidasDaPessoa(empresaId, colaboradorId, desde, ate);
  if (!linhas.length) return { ativo: true, mensagens: [] };
  const verTexto = podeVerSaude(perfil);
  const chaves = verTexto ? chavesDadosPessoais() : null;
  // O texto é o que a pessoa escreveu (pode ter dado de saúde): cada leitura dele fica na auditoria.
  if (verTexto) {
    await registrarAuditoria(banco, {
      empresaId,
      atorId: perfil.usuarioId,
      entidade: "whatsapp_mensagens",
      entidadeId: colaboradorId,
      acao: "visualizou",
      depois: { dia, mensagens: linhas.length }
    });
  }
  return {
    ativo: true,
    mensagens: linhas.map((l) => ({
      id: l.id,
      chegouEm: whatsapp.horaLocal(W.horaQueVale(l.whatsappEm, l.criadoEm)),
      texto: chaves ? whatsapp.decifrarTexto(chaves, l.textoCifrado) : null,
      textoOculto: !chaves
    }))
  };
}

/** Na gravação da falta: a mensagem escolhida tem de ser recebida, da mesma pessoa; devolve a hora que vale ("AAAA-MM-DDTHH:MM"). */
export async function horaDoAvisoPelaMensagem(tx: TransacaoBanco, empresaId: string, colaboradorId: string, mensagemId: string) {
  const m = await mensagens.mensagem(tx, empresaId, mensagemId);
  if (!m || m.direcao !== "recebida" || m.colaboradorId !== colaboradorId) {
    throw new ErroDominio("A mensagem escolhida como aviso não é desta pessoa. Escolha de novo.", 400, "OCORRENCIA_AVISO_MENSAGEM");
  }
  return whatsapp.horaLocal(W.horaQueVale(m.whatsappEm, m.criadoEm));
}
