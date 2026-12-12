import { z } from "zod";
import { numeroInternacional } from "./whatsapp-regras.ts";

export * from "./whatsapp-regras.ts";

// Contratos da API e leitura do webhook da Evolution (messages.upsert). As regras puras ficam em whatsapp-regras.ts.

// ---------- Webhook da Evolution (messages.upsert) ----------
export type MensagemRecebida = {
  provedorId: string;
  numero: string;
  texto: string | null;
  whatsappEm: Date | null;
  // A mensagem que a pessoa citou ao responder (contextInfo.stanzaId): diz a qual convite o SIM/NÃO responde.
  respondeA: string | null;
};

const chaveSchema = z.object({
  id: z.string().min(1).max(200),
  remoteJid: z.string().max(200).optional(),
  remoteJidAlt: z.string().max(200).optional(),
  fromMe: z.boolean().optional()
});
const dadoSchema = z.object({
  key: chaveSchema,
  message: z.record(z.string(), z.unknown()).nullish(),
  messageTimestamp: z.union([z.number(), z.string(), z.object({ low: z.number() }).passthrough()]).nullish(),
  contextInfo: z.record(z.string(), z.unknown()).nullish()
});

/** O id da mensagem citada: a Evolution põe o contextInfo no dado e também dentro do tipo da mensagem (extendedTextMessage…). */
function citada(dado: z.infer<typeof dadoSchema>): string | null {
  const lugares = [dado.contextInfo, ...Object.values(dado.message ?? {}).map((m) => (m as { contextInfo?: unknown } | null)?.contextInfo)];
  for (const c of lugares) {
    const id = (c as { stanzaId?: unknown } | null | undefined)?.stanzaId;
    if (typeof id === "string" && id.length > 0 && id.length <= 200) return id;
  }
  return null;
}
export const webhookEvolutionSchema = z.object({ event: z.string().max(100), instance: z.string().max(200), data: z.unknown() }).passthrough();

const TAMANHO_TEXTO = 2000;

function textoDa(message: Record<string, unknown> | null | undefined): string | null {
  if (!message) return null;
  const ext = message["extendedTextMessage"] as { text?: unknown } | undefined;
  const botao = message["buttonsResponseMessage"] as { selectedDisplayText?: unknown } | undefined;
  const lista = message["listResponseMessage"] as { title?: unknown } | undefined;
  const t = [message["conversation"], ext?.text, botao?.selectedDisplayText, lista?.title].find((v) => typeof v === "string");
  return typeof t === "string" ? t.slice(0, TAMANHO_TEXTO) : null;
}

function quando(v: z.infer<typeof dadoSchema>["messageTimestamp"]): Date | null {
  const s = typeof v === "number" ? v : typeof v === "string" ? Number(v) : v && typeof v === "object" ? v.low : NaN;
  if (!Number.isFinite(s) || s <= 0) return null;
  return new Date(s * 1000);
}

/** Endereço do WhatsApp → número. Grupo, transmissão e LID sem o número alternativo ficam de fora (null). */
function numeroDoJid(jid: string | undefined): string | null {
  if (!jid || !jid.endsWith("@s.whatsapp.net")) return null;
  return numeroInternacional(jid.split("@")[0]!.split(":")[0]!);
}

export const EVENTO_MENSAGEM = "messages.upsert";
const eventoDeMensagem = (e: string) => e.toLowerCase().replace(/_/g, ".") === EVENTO_MENSAGEM;

/** A mensagem que a pessoa mandou para o chip, ou null quando o evento não interessa (enviada por nós, grupo, outro evento). */
export function lerMensagemRecebida(corpo: z.infer<typeof webhookEvolutionSchema>): MensagemRecebida | null {
  if (!eventoDeMensagem(corpo.event)) return null;
  const dado = dadoSchema.safeParse(corpo.data);
  if (!dado.success || dado.data.key.fromMe) return null;
  const { key } = dado.data;
  const numero = numeroDoJid(key.remoteJid) ?? numeroDoJid(key.remoteJidAlt);
  if (!numero) return null;
  return {
    provedorId: key.id,
    numero,
    texto: textoDa(dado.data.message),
    whatsappEm: quando(dado.data.messageTimestamp),
    respondeA: citada(dado.data)
  };
}

// ---------- Contratos da API ----------
export type SituacaoCanal = { ativo: boolean };

export const conviteSchema = z.object({
  postoId: z.string().trim().min(1).max(64),
  colaboradorId: z.string().trim().min(1).max(64)
});

export const envioOcorrenciaSchema = z.object({ finalidade: z.enum(["aviso_confirmacao", "atestado_lembrete"]) });

// Enviado pelo servidor; ou o link wa.me de reserva (canal desligado para a empresa, número fora da lista de teste).
export type ResultadoEnvio =
  | { canal: "evolution"; enviadoEm: string }
  | { canal: "link"; motivo: "desligado" | "fora_da_lista"; link: string | null };

// textoOculto: quem não tem "Dado de saúde" vê só a hora (o texto livre pode ter dado de saúde; P-88, 11/12/2026).
export type MensagemRecebidaTela = { id: string; chegouEm: string; texto: string | null; textoOculto: boolean };
export const recebidasQuerySchema = z.object({
  colaboradorId: z.string().trim().min(1).max(64),
  dia: z.string().regex(/^\d{4}-\d{2}-\d{2}$/)
});
