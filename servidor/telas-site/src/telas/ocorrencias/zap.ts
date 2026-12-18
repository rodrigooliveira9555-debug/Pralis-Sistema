import { useState } from "react";
import { site } from "../../site/globais.ts";
import { criarLoja, useLoja } from "../../site/loja.ts";

// O WhatsApp da empresa em DES - Ocorrências (Evolution, só TESTE desde 10/12/2026; D-05), antes dist/dp/whatsapp-canal.js. Um botão só
// por ato: "Confirmar pelo WhatsApp" (aviso de ausência, 09a) e "Lembrar pelo WhatsApp" (atestado pendente, 09b). Com o canal ligado para
// a empresa, a mensagem sai pelo servidor (POST /api/dp/ocorrencias/:id/whatsapp, com o texto do que está GRAVADO); desligado, o botão
// abre o wa.me com a mensagem pronta, como antes (quem envia é a pessoa). Número fora da lista de teste: nada sai e o mesmo botão passa
// a abrir o wa.me. Também lista as mensagens que a pessoa mandou ao chip (GET /api/whatsapp/recebidas) para virar o aviso.

const SEM_CONEXAO = "Sem conexão com o servidor. Nada foi enviado.";
const FALHOU = "Não foi possível enviar pelo WhatsApp. Tente de novo.";
const FORA =
  'Número fora da lista de teste do WhatsApp: nada foi enviado. Toque em "Abrir no WhatsApp" para mandar como antes.';

type Resposta<T> = { ok: true; data: T } | { ok: false; status: number; erro: string };
async function pedir<T>(metodo: string, caminho: string, corpo?: object): Promise<Resposta<T>> {
  try {
    const r = await fetch(caminho, {
      method: metodo,
      credentials: "same-origin",
      headers: { "content-type": "application/json" },
      ...(corpo ? { body: JSON.stringify(corpo) } : {}),
    });
    let j: { data?: T; title?: string } | null = null;
    try {
      j = (await r.json()) as { data?: T; title?: string };
    } catch {
      /* resposta sem corpo */
    }
    return r.ok ? { ok: true, data: j?.data as T } : { ok: false, status: r.status, erro: j?.title || FALHOU };
  } catch {
    return { ok: false, status: 0, erro: SEM_CONEXAO };
  }
}

/** A situação do canal para a empresa: lida uma vez por página (muda só com a configuração do servidor). */
const canal = criarLoja({ ligado: false, lido: false });
let lendo: Promise<boolean> | null = null;
export function carregar(): Promise<boolean> {
  if (canal.ler().lido) return Promise.resolve(canal.ler().ligado);
  lendo ??= pedir<{ ativo: boolean }>("GET", "/api/whatsapp/situacao").then((r) => {
    if (r.ok) canal.mudar({ ligado: !!r.data?.ativo, lido: true });
    lendo = null;
    return canal.ler().ligado;
  });
  return lendo;
}
/** Canal ligado? (lê na primeira vez que alguém pergunta). */
export function useCanalLigado() {
  const c = useLoja(canal);
  if (!c.lido) void carregar();
  return c.ligado;
}

export type MensagemRecebida = { id: string; chegouEm: string; texto: string | null; textoOculto?: boolean };
/** Mensagens recebidas da pessoa no dia da falta e no anterior. */
export async function recebidas(colaboradorId: string, dia: string) {
  const r = await pedir<{ mensagens: MensagemRecebida[] }>(
    "GET",
    "/api/whatsapp/recebidas?colaboradorId=" + encodeURIComponent(colaboradorId) + "&dia=" + encodeURIComponent(dia),
  );
  return r.ok
    ? { mensagens: r.data.mensagens || [] }
    : { erro: r.status === 0 ? "Sem conexão com o servidor." : r.erro, mensagens: [] as MensagemRecebida[] };
}

/** O que mandar: a ocorrência gravada (id vazio = não gravada), a finalidade, o número e o texto do wa.me. */
export type Alvo = { id: string; finalidade: "aviso_confirmacao" | "atestado_lembrete"; numero: string; texto: string };
const hora = (iso: string) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
};
const abrirWaMe = (numero: string, texto: string) => site().CicluzGP?.openWhatsApp(numero, texto);
const abrir = (url: string) => {
  const U = site().CicluzUniformUI;
  if (U) U.openExternal(url);
  else window.open(url, "_blank", "noopener");
};

/**
 * O botão do WhatsApp: o rótulo (vira "Abrir no WhatsApp" fora da lista de teste), a nota do resultado e o clique. limpar() volta ao
 * início (ao abrir outra ocorrência).
 */
export function useBotaoZap(rotulo: string, alvo: () => Alvo | null) {
  const ligado = useCanalLigado();
  const [estado, setEstado] = useState<{ link: string; nota: string; erro: boolean; ocupado: boolean }>({
    link: "",
    nota: "",
    erro: false,
    ocupado: false,
  });
  async function clicar() {
    if (estado.link) return abrir(estado.link);
    const a = alvo();
    if (!a) return;
    // Desligado: o wa.me de sempre (D-05, reserva).
    if (!ligado || !a.id) return abrirWaMe(a.numero, a.texto);
    setEstado({ link: "", nota: "Enviando…", erro: false, ocupado: true });
    const r = await pedir<{ canal: string; link?: string; enviadoEm?: string }>(
      "POST",
      "/api/dp/ocorrencias/" + encodeURIComponent(a.id) + "/whatsapp",
      { finalidade: a.finalidade },
    );
    if (!r.ok) return setEstado({ link: "", nota: r.erro, erro: true, ocupado: false });
    if (r.data.canal === "link" && r.data.link)
      return setEstado({ link: r.data.link, nota: FORA, erro: false, ocupado: false });
    if (r.data.canal === "link")
      return setEstado({
        link: "",
        nota: "A pessoa não tem WhatsApp cadastrado: nada foi enviado.",
        erro: true,
        ocupado: false,
      });
    setEstado({
      link: "",
      nota: "Enviado pelo WhatsApp da empresa às " + hora(r.data.enviadoEm || "") + ".",
      erro: false,
      ocupado: false,
    });
  }
  return {
    ligado,
    rotulo: estado.link ? "Abrir no WhatsApp" : rotulo,
    nota: estado.nota,
    erro: estado.erro,
    ocupado: estado.ocupado,
    clicar: () => void clicar(),
    limpar: () => setEstado({ link: "", nota: "", erro: false, ocupado: false }),
  };
}
/** O número de WhatsApp da pessoa no cadastro. */
export const numeroDe = (pessoaId: string) =>
  (
    window as unknown as { CicluzPeople?: { byId?(id: string): { whatsapp?: string } | undefined } }
  ).CicluzPeople?.byId?.(pessoaId)?.whatsapp || "";
