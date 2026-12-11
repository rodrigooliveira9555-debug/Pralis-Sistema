import { FUSO_NEGOCIO, Whatsapp as W } from "@cicluz/shared";
import { registrarAuditoria } from "../auditoria/auditoria.repository.ts";
import { banco } from "../banco/conexao.ts";
import { chavesDadosPessoais } from "../cripto/chaves.ts";
import { cifrar, decifrar, hashBusca, type ChavesDadosPessoais } from "../cripto/dados-pessoais.ts";
import { ErroDominio } from "../erros.ts";
import { enviarTexto, FalhaEvolution } from "./evolution.cliente.ts";
import { canalDaEmpresa } from "./whatsapp.config.ts";
import * as repo from "./whatsapp.repository.ts";

// Envio pelo chip de teste da Evolution (TESTE, 10/12/2026). Quem chama monta o texto com os modelos neutros do shared (sem motivo, sem
// saúde); aqui fica a última barreira (CPF), a lista de números de teste, o registro de cada envio e a auditoria. O texto vai cifrado
// para whatsapp_mensagens e nunca para a auditoria. Canal desligado para a empresa ou número fora da lista: nada sai, a tela recebe o
// link wa.me de sempre.

export const CTX_TEXTO = "whatsapp.texto";

export type Pedido = {
  empresaId: string;
  // Quem clicou: vai para enviado_por e para a auditoria. null = resposta automática ao convite (ninguém clicou: a mensagem fica em
  // whatsapp_mensagens sem enviado_por e não vai à auditoria em nome de uma pessoa; P-87, 11/12/2026).
  atorId: string | null;
  finalidade: W.Finalidade;
  referenciaId: string;
  colaboradorId: string;
  numero: string | null;
  texto: string;
};

export type Envio = { resultado: W.ResultadoEnvio; mensagemId: string | null };

const semNumero = () =>
  new ErroDominio("A pessoa não tem WhatsApp válido no cadastro (DDD + número).", 400, "WHATSAPP_SEM_NUMERO");

export const hashDoNumero = (chaves: ChavesDadosPessoais, numero: string) => hashBusca(chaves, "telefone", W.chaveDoNumero(numero)!);

export async function enviar(p: Pedido): Promise<Envio> {
  const canal = canalDaEmpresa(p.empresaId);
  if (!canal) return { resultado: { canal: "link", motivo: "desligado", link: W.linkWaMe(p.numero, p.texto) }, mensagemId: null };
  if (W.temCpf(p.texto)) throw new ErroDominio("A mensagem tem um número com cara de CPF: nada foi enviado.", 400, "WHATSAPP_TEXTO_RECUSADO");
  const numero = W.numeroInternacional(p.numero);
  if (!numero) throw semNumero();
  const chaves = chavesDadosPessoais();
  const base = {
    empresaId: p.empresaId,
    direcao: "enviada" as const,
    numeroHash: hashDoNumero(chaves, numero),
    numeroFinal: W.finalDoNumero(numero),
    colaboradorId: p.colaboradorId,
    finalidade: p.finalidade,
    referenciaId: p.referenciaId,
    textoCifrado: cifrar(chaves, p.texto, CTX_TEXTO),
    enviadoPor: p.atorId,
    whatsappEm: null
  };
  if (!W.naLista(canal.numerosTeste, numero)) {
    const m = await registrar({ ...base, provedorId: null, situacao: "bloqueada_teste", erro: null }, p);
    return { resultado: { canal: "link", motivo: "fora_da_lista", link: W.linkWaMe(numero, p.texto) }, mensagemId: m.id };
  }
  try {
    const { id } = await enviarTexto(canal, numero, p.texto);
    const m = await registrar({ ...base, provedorId: id, situacao: "enviada", erro: null }, p);
    return { resultado: { canal: "evolution", enviadoEm: m.criadoEm.toISOString() }, mensagemId: m.id };
  } catch (e) {
    if (!(e instanceof FalhaEvolution)) throw e;
    await registrar({ ...base, provedorId: null, situacao: "falhou", erro: e.message.slice(0, 500) }, p);
    throw new ErroDominio(`O WhatsApp não foi enviado: ${e.message} Tente de novo.`, 502, "WHATSAPP_FALHOU");
  }
}

async function registrar(m: repo.NovaMensagem, p: Pedido) {
  return banco.transaction(async (tx) => {
    const gravada = await repo.inserirMensagem(tx, m);
    if (!p.atorId) return gravada;
    await registrarAuditoria(tx, {
      empresaId: p.empresaId,
      atorId: p.atorId,
      entidade: "whatsapp_envio",
      entidadeId: gravada.id,
      acao: "criou",
      depois: {
        finalidade: p.finalidade,
        referenciaId: p.referenciaId,
        colaboradorId: p.colaboradorId,
        numero: "****" + m.numeroFinal,
        situacao: m.situacao
      }
    });
    return gravada;
  });
}

// ---------- Hora da loja ----------
const partes = (instante: Date) =>
  Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", {
      timeZone: FUSO_NEGOCIO,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23"
    })
      .formatToParts(instante)
      .map((x) => [x.type, x.value])
  );
/** "AAAA-MM-DDTHH:MM" na hora da loja (o formato do aviso_em das ocorrências). */
export function horaLocal(instante: Date) {
  const x = partes(instante);
  return `${x["year"]}-${x["month"]}-${x["day"]}T${x["hour"]}:${x["minute"]}`;
}

export const decifrarTexto = (chaves: ChavesDadosPessoais, cifrado: string | null) => (cifrado ? decifrar(chaves, cifrado, CTX_TEXTO) : null);
