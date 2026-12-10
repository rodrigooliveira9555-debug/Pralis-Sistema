import { createHash, timingSafeEqual } from "node:crypto";
import { diaNegocio, Whatsapp as W } from "@cicluz/shared";
import { chavesDadosPessoais } from "../cripto/chaves.ts";
import { cifrar, decifrar } from "../cripto/dados-pessoais.ts";
import { colaboradoresDaEmpresa } from "../dp/colaboradores.repository.ts";
import { CTX } from "../dp/colaboradores.service.ts";
import { responder } from "../dp/mapa-loja-convites.service.ts";
import { ErroDominio } from "../erros.ts";
import { configEvolution } from "./whatsapp.config.ts";
import { banco } from "../banco/conexao.ts";
import * as repo from "./whatsapp.repository.ts";
import { CTX_TEXTO, hashDoNumero } from "./whatsapp.service.ts";

// Webhook da Evolution (TESTE, 10/12/2026): POST /api/whatsapp/evolution/webhook, sem sessão e sem Origin (é servidor falando com
// servidor). A autorização é o segredo no cabeçalho Authorization (o webhook/set da Evolution manda cabeçalhos próprios), comparado em
// tempo constante, mais o nome da instância. Grava cada mensagem recebida uma vez só (key.id: a Evolution reenvia até 10 vezes) com a
// hora em que chegou ao WhatsApp e ao servidor; SIM/NÃO de uma reserva convidada vai para o convite. Respostas 4xx não são reenviadas
// pela Evolution: segredo errado é 401, corpo estranho é 400.

const naoAutorizado = () => new ErroDominio("Não autorizado", 401, "WHATSAPP_WEBHOOK_SEGREDO");
const resumo = (v: string) => createHash("sha256").update(v).digest();

export function segredoConfere(cabecalho: string | undefined, segredo: string) {
  const enviado = (cabecalho ?? "").replace(/^Bearer\s+/i, "");
  return !!enviado && timingSafeEqual(resumo(enviado), resumo(segredo));
}

export type Recebido = { situacao: "gravada" | "repetida" | "ignorada" };

export async function receber(autorizacao: string | undefined, corpo: unknown): Promise<Recebido> {
  const c = configEvolution();
  if (!c) throw new ErroDominio("WhatsApp desligado", 404, "WHATSAPP_DESLIGADO");
  if (!segredoConfere(autorizacao, c.segredo)) throw naoAutorizado();
  const lido = W.webhookEvolutionSchema.safeParse(corpo);
  if (!lido.success) throw new ErroDominio("Corpo do webhook inválido", 400, "WHATSAPP_WEBHOOK_INVALIDO");
  if (lido.data.instance !== c.instancia) throw new ErroDominio("Instância desconhecida", 400, "WHATSAPP_WEBHOOK_INSTANCIA");
  const msg = W.lerMensagemRecebida(lido.data);
  if (!msg) return { situacao: "ignorada" };

  const chaves = chavesDadosPessoais();
  // Quem mandou: compara com o WhatsApp (decifrado) do cadastro da empresa do chip. Dois cadastros com o mesmo número = ninguém.
  const numeros = new Map<string, string>();
  const chave = W.chaveDoNumero(msg.numero);
  const donos: string[] = [];
  for (const p of await colaboradoresDaEmpresa(c.empresaId)) {
    if (!p.whatsappCifrado) continue;
    const n = decifrar(chaves, p.whatsappCifrado, CTX.whatsapp);
    numeros.set(p.id, n);
    if (W.chaveDoNumero(n) === chave) donos.push(p.id);
  }
  const colaboradorId = donos.length === 1 ? donos[0]! : null;
  const gravada = await repo.inserirRecebida(banco, {
    empresaId: c.empresaId,
    direcao: "recebida",
    provedorId: msg.provedorId,
    numeroHash: hashDoNumero(chaves, msg.numero),
    numeroFinal: W.finalDoNumero(msg.numero),
    colaboradorId,
    finalidade: null,
    referenciaId: null,
    situacao: "recebida",
    textoCifrado: msg.texto ? cifrar(chaves, msg.texto, CTX_TEXTO) : null,
    erro: null,
    enviadoPor: null,
    whatsappEm: msg.whatsappEm
  });
  if (!gravada) return { situacao: "repetida" };
  const resposta = W.respostaDoConvite(msg.texto);
  if (resposta && colaboradorId) {
    await responder(c.empresaId, colaboradorId, resposta, gravada, diaNegocio(gravada.criadoEm), (id) =>
      id === colaboradorId ? msg.numero : (numeros.get(id) ?? null)
    );
  }
  return { situacao: "gravada" };
}
