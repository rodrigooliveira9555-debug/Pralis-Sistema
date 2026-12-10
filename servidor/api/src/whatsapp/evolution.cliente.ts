import type { ConfigEvolution } from "./whatsapp.config.ts";

// Cliente HTTP da Evolution API v2 (TESTE). Conferido no código-fonte da Evolution (evolution-foundation/evolution-api, main, 10/12/2026):
// sendText recebe { number, text } e sendMedia { number, mediatype, mimetype, media (URL ou base64), fileName, caption }; a autenticação
// é o cabeçalho "apikey". O id da mensagem enviada vem em key.id. Sem retentativa automática: a falha volta para quem clicou, que tenta
// de novo (uma retentativa às cegas pode mandar a mesma mensagem duas vezes à pessoa).
const TEMPO_LIMITE_MS = 10_000;

export type MidiaEvolution = {
  mediatype: "image" | "document" | "video" | "audio";
  mimetype: string;
  media: string;
  fileName?: string;
  caption?: string;
};

export class FalhaEvolution extends Error {}

type Fetch = typeof fetch;

async function postar(c: ConfigEvolution, caminho: string, corpo: Record<string, unknown>, buscar: Fetch): Promise<{ id: string }> {
  const url = new URL(`${caminho}/${encodeURIComponent(c.instancia)}`, c.url.endsWith("/") ? c.url : c.url + "/");
  let resposta: Response;
  try {
    resposta = await buscar(url, {
      method: "POST",
      headers: { apikey: c.apiKey, "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify(corpo),
      signal: AbortSignal.timeout(TEMPO_LIMITE_MS),
      redirect: "error"
    });
  } catch (e) {
    const tempo = e instanceof Error && (e.name === "TimeoutError" || e.name === "AbortError");
    throw new FalhaEvolution(tempo ? "A Evolution não respondeu em 10 s." : "Sem conexão com a Evolution.");
  }
  if (resposta.status === 401 || resposta.status === 403) throw new FalhaEvolution("A Evolution recusou a apikey.");
  if (resposta.status === 404) throw new FalhaEvolution("Instância da Evolution não encontrada.");
  if (!resposta.ok) throw new FalhaEvolution(`A Evolution respondeu ${resposta.status}.`);
  const json = (await resposta.json().catch(() => null)) as { key?: { id?: unknown } } | null;
  const id = json?.key?.id;
  if (typeof id !== "string" || !id || id.length > 200) throw new FalhaEvolution("A Evolution não devolveu o id da mensagem.");
  return { id };
}

/** numero: "55" + DDD + número. */
export const enviarTexto = (c: ConfigEvolution, numero: string, texto: string, buscar: Fetch = fetch) =>
  postar(c, "message/sendText", { number: numero, text: texto }, buscar);

export const enviarMidia = (c: ConfigEvolution, numero: string, midia: MidiaEvolution, buscar: Fetch = fetch) =>
  postar(c, "message/sendMedia", { number: numero, ...midia }, buscar);
