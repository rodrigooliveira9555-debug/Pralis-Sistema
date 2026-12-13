import { createHash, timingSafeEqual } from "node:crypto";
import { diaNegocio, Whatsapp as W } from "@cicluz/shared";
import { chavesDadosPessoais } from "../cripto/chaves.ts";
import { cifrar, decifrar, type ChavesDadosPessoais } from "../cripto/dados-pessoais.ts";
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
// Só conversa com o chip quem está na lista de teste E no cadastro (um dono só): o resto é ignorado sem decifrar nada e sem gravar
// (P-88, 11/12/2026). O limite por IP da rota fica no controller.

const naoAutorizado = () => new ErroDominio("Não autorizado", 401, "WHATSAPP_WEBHOOK_SEGREDO");
const resumo = (v: string) => createHash("sha256").update(v).digest();

export function segredoConfere(cabecalho: string | undefined, segredo: string) {
  const enviado = (cabecalho ?? "").replace(/^Bearer\s+/i, "");
  return !!enviado && timingSafeEqual(resumo(enviado), resumo(segredo));
}

// ---------- Quem mandou ----------
// O cadastro guarda o WhatsApp cifrado (sem hash de busca): decifra a empresa inteira no máximo uma vez a cada 2 minutos, e não a cada
// evento. Número trocado no cadastro passa a valer em até 2 minutos.
const VALIDADE_MS = 2 * 60 * 1000;
type Numeros = { empresaId: string; ate: number; porChave: Map<string, string[]>; porId: Map<string, string> };
let guardado: Numeros | null = null;

/** Testes: esquece o cadastro guardado. */
export function esquecerNumeros() {
  guardado = null;
}

async function numerosDaEmpresa(empresaId: string, chaves: ChavesDadosPessoais, agora = Date.now()): Promise<Numeros> {
  if (guardado && guardado.empresaId === empresaId && guardado.ate > agora) return guardado;
  const porChave = new Map<string, string[]>();
  const porId = new Map<string, string>();
  for (const p of await colaboradoresDaEmpresa(empresaId)) {
    if (!p.whatsappCifrado) continue;
    const n = decifrar(chaves, p.whatsappCifrado, CTX.whatsapp);
    const chave = W.chaveDoNumero(n);
    if (!chave) continue;
    porId.set(p.id, n);
    porChave.set(chave, [...(porChave.get(chave) ?? []), p.id]);
  }
  guardado = { empresaId, ate: agora + VALIDADE_MS, porChave, porId };
  return guardado;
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
  // Fase de TESTE: número fora da lista não é decifrado, comparado nem gravado.
  if (!msg || !W.naLista(c.numerosTeste, msg.numero)) return { situacao: "ignorada" };

  const chaves = chavesDadosPessoais();
  const numeros = await numerosDaEmpresa(c.empresaId, chaves);
  // Fora do cadastro, ou dois cadastros com o mesmo número: ninguém é o dono, nada é gravado.
  const donos = numeros.porChave.get(W.chaveDoNumero(msg.numero)!) ?? [];
  if (donos.length !== 1) return { situacao: "ignorada" };
  const colaboradorId = donos[0]!;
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
  if (resposta) {
    await responder(c.empresaId, colaboradorId, resposta, { ...gravada, respondeA: msg.respondeA }, diaNegocio(gravada.criadoEm), (id) =>
      id === colaboradorId ? msg.numero : (numeros.porId.get(id) ?? null)
    );
  }
  return { situacao: "gravada" };
}
