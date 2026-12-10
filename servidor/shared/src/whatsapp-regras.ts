// WhatsApp pela Evolution API, só em TESTE. Regras sem zod (as telas também usam) (decisão do Marco, 10/12/2026: "vamos usar o evolution API pra testar"; a D-05 passa de
// "só links wa.me" para "Evolution em teste"). Regras puras, usadas pelo servidor e pelas telas: número, lista de teste, trava de CPF,
// leitura da resposta SIM/NÃO e do payload do webhook (messages.upsert). Sem a Evolution ligada, tudo continua no link wa.me.

export const FINALIDADES = ["aviso_confirmacao", "atestado_lembrete", "convite_reserva", "resposta_convite"] as const;
export type Finalidade = (typeof FINALIDADES)[number];

// ---------- Número ----------
const digitos = (v: string | null | undefined) => (v ?? "").replace(/\D/g, "");

/** "55" + DDD + número, do cadastro (DDD + número, 10 ou 11 dígitos) ou do WhatsApp (já com 55). null = não é número do Brasil. */
export function numeroInternacional(numero: string | null | undefined): string | null {
  const d = digitos(numero);
  if (d.startsWith("55") && (d.length === 12 || d.length === 13)) return d;
  if (d.length === 10 || d.length === 11) return "55" + d;
  return null;
}

/** Chave para comparar dois números: DDD + os 8 últimos dígitos. O WhatsApp às vezes devolve o celular sem o 9 da frente. */
export function chaveDoNumero(numero: string | null | undefined): string | null {
  const n = numeroInternacional(numero);
  return n ? n.slice(2, 4) + n.slice(-8) : null;
}

export const finalDoNumero = (numero: string) => digitos(numero).slice(-4).padStart(4, "0");

/** EVOLUTION_NUMEROS_TESTE: números separados por vírgula, ponto e vírgula ou quebra de linha ("(11) 99999-0001" vale). Os inválidos
 *  são ignorados. */
export function listaDeTeste(texto: string): Set<string> {
  const lista = new Set<string>();
  for (const parte of texto.split(/[,;\n]+/)) {
    const chave = chaveDoNumero(parte);
    if (chave) lista.add(chave);
  }
  return lista;
}

export const naLista = (lista: ReadonlySet<string>, numero: string | null | undefined) => {
  const chave = chaveDoNumero(numero);
  return !!chave && lista.has(chave);
};

// ---------- O que nunca sai ----------
/** Trava do envio: texto com cara de CPF não sai (os modelos do DP já são neutros; isto é a segunda barreira). */
export const temCpf = (texto: string) => /(^|\D)\d{3}\.?\d{3}\.?\d{3}-?\d{2}(\D|$)/.test(texto);

// ---------- Convite às reservas (Mapa da Loja) ----------
export const PEDIDO_DE_RESPOSTA = "Responda SIM ou NÃO.";
export const TEXTO_ACEITO = "Obrigado! A vaga é sua. O gerente confirma os detalhes com você.";
export const TEXTO_RECUSADO = "Obrigado por responder.";
export const TEXTO_PREENCHIDA = "Obrigado! A vaga de hoje já foi preenchida.";

export type RespostaConvite = "aceito" | "recusado";
const SIM = new Set(["sim", "s", "1", "aceito", "sim aceito", "sim posso", "posso"]);
const NAO = new Set(["nao", "n", "2", "nao posso", "recuso"]);

/** SIM/NÃO da reserva. Só a resposta inteira conta ("sim!" e "Sim" valem; "sim, mas só à tarde" não): o resto fica gravado sem ação. */
export function respostaDoConvite(texto: string | null | undefined): RespostaConvite | null {
  const t = (texto ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9 ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (SIM.has(t)) return "aceito";
  if (NAO.has(t)) return "recusado";
  return null;
}

/** A hora que vale para o aviso de ausência: a da chegada ao WhatsApp da empresa; sem ela (ou no futuro), a da chegada ao servidor
 *  (decisão do Marco, 10/12/2026: a Evolution fora do ar não atrasa o aviso de quem avisou na hora). */
export const horaQueVale = (whatsappEm: Date | null, criadoEm: Date) => (whatsappEm && whatsappEm <= criadoEm ? whatsappEm : criadoEm);

/** Link wa.me (a reserva do canal). Número do cadastro: DDD + número. */
export function linkWaMe(numero: string | null | undefined, texto: string) {
  const n = numeroInternacional(numero);
  return n ? "https://wa.me/" + n + "?text=" + encodeURIComponent(texto) : null;
}
