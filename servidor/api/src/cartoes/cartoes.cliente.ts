import type { ConsultaCartoes, DadosCartoes, FonteCartoes } from "@cicluz/shared";
import { env } from "../env.ts";
import { ErroDominio } from "../erros.ts";
import { dadosDoPainel, type CorpoPainel } from "./cartoes.formato.ts";

// Cliente HTTP dos painéis Stone (um por negócio: TNP, HORA e Lisboa; mesmo contrato, token e empresa próprios).
// Só GET, token no cabeçalho (nunca na URL, nunca no navegador). A resposta passa pela lista branca (cartoes.formato.ts).
const TEMPO_LIMITE_MS = 15_000;
// 31 dias de vendas de uma loja cabem com folga; acima disso a resposta é recusada sem ser lida inteira na memória.
const LIMITE_BYTES = 10 * 1024 * 1024;

/** Endereço, token e empresa de cada negócio (lidos na hora, para os testes poderem trocar o env). */
export function ligacaoDosCartoes(fonte: FonteCartoes) {
  if (fonte === "hora") return { url: env.CARTOES_HORA_URL, token: env.CARTOES_HORA_TOKEN, empresaId: env.CARTOES_HORA_EMPRESA_ID };
  if (fonte === "lisboa") return { url: env.CARTOES_LISBOA_URL, token: env.CARTOES_LISBOA_TOKEN, empresaId: env.CARTOES_LISBOA_EMPRESA_ID };
  return { url: env.CARTOES_TNP_URL, token: env.CARTOES_TNP_TOKEN, empresaId: env.CARTOES_TNP_EMPRESA_ID };
}

export function cartoesConfigurados(fonte: FonteCartoes): boolean {
  const l = ligacaoDosCartoes(fonte);
  return Boolean(l.url) && l.token.length >= 32 && Boolean(l.empresaId);
}

const indisponivel = (motivo: string) =>
  new ErroDominio("O painel da Stone não respondeu. Tente de novo em instantes.", 503, "CARTOES_INDISPONIVEL", { motivo });

/** Vendas, contestações e alertas do período (dias de Brasília), do painel Stone do negócio. */
export async function buscarCartoes(consulta: ConsultaCartoes): Promise<DadosCartoes> {
  if (!cartoesConfigurados(consulta.fonte))
    throw new ErroDominio("A leitura dos cartões deste negócio ainda não foi ligada.", 503, "CARTOES_NAO_CONFIGURADO");
  const ligacao = ligacaoDosCartoes(consulta.fonte);
  const url = new URL("/api/v1/dados", ligacao.url);
  url.searchParams.set("desde", consulta.desde);
  url.searchParams.set("ate", consulta.ate);
  let resposta: Response;
  try {
    resposta = await fetch(url, {
      method: "GET",
      headers: { authorization: `Bearer ${ligacao.token}`, accept: "application/json" },
      signal: AbortSignal.timeout(TEMPO_LIMITE_MS),
      redirect: "error",
    });
  } catch (error) {
    const tempo = error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError");
    throw indisponivel(tempo ? "tempo esgotado" : "sem conexão");
  }
  if (resposta.status === 401 || resposta.status === 503)
    throw new ErroDominio("O painel da Stone recusou a leitura (token ou API desligada).", 503, "CARTOES_TOKEN_RECUSADO");
  if (resposta.status === 400) throw new ErroDominio("Período inválido.", 400, "CARTOES_PERIODO_INVALIDO");
  if (!resposta.ok) throw indisponivel(`status ${resposta.status}`);
  const corpo = await lerJsonLimitado(resposta);
  if (!corpo || typeof corpo !== "object" || (corpo as { ok?: unknown }).ok !== true) throw indisponivel("resposta inválida");
  return dadosDoPainel(corpo as CorpoPainel);
}

async function lerJsonLimitado(resposta: Response): Promise<unknown> {
  if (Number(resposta.headers.get("content-length") ?? 0) > LIMITE_BYTES) throw indisponivel("resposta grande demais");
  if (!resposta.body) return null;
  const leitor = resposta.body.getReader();
  const partes: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await leitor.read();
    if (done) break;
    total += value.byteLength;
    if (total > LIMITE_BYTES) {
      await leitor.cancel();
      throw indisponivel("resposta grande demais");
    }
    partes.push(value);
  }
  try {
    return JSON.parse(Buffer.concat(partes).toString("utf8"));
  } catch {
    return null;
  }
}
