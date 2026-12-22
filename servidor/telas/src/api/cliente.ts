import type { ProblemDetails } from "@cicluz/shared";

// Erro da API com o status e o código do ProblemDetails, para a tela decidir o que mostrar.
export class ErroApi extends Error {
  constructor(
    mensagem: string,
    readonly status: number,
    readonly codigo?: string,
    readonly detalhes?: unknown,
  ) {
    super(mensagem);
    this.name = "ErroApi";
  }
}

type Metodo = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

// Mesmo domínio do site: a API está em /api e o cookie de sessão vai sozinho.
// `ficarNoErro401`: o 401 não é de sessão (ex.: a senha atual errada na troca de senha); a tela mostra o erro em vez de ir à entrada.
export async function chamarApi<T>(
  caminho: string,
  opcoes: { metodo?: Metodo; corpo?: unknown; ficarNoErro401?: boolean } = {},
): Promise<T> {
  let resposta: Response;
  try {
    resposta = await fetch(`/api${caminho}`, {
      method: opcoes.metodo ?? "GET",
      credentials: "same-origin",
      headers: opcoes.corpo === undefined ? {} : { "content-type": "application/json" },
      body: opcoes.corpo === undefined ? null : JSON.stringify(opcoes.corpo),
    });
  } catch {
    throw new ErroApi("Sem conexão com o servidor.", 0, "NETWORK");
  }
  const texto = await resposta.text();
  let json: ({ data?: T } & Partial<ProblemDetails>) | null = null;
  try {
    json = texto ? (JSON.parse(texto) as { data?: T } & Partial<ProblemDetails>) : null;
  } catch {
    throw new ErroApi("O servidor não respondeu como esperado.", resposta.status, "RESPOSTA_INVALIDA");
  }
  if (!resposta.ok) {
    if (resposta.status === 401 && !opcoes.ficarNoErro401) irParaEntrada();
    throw new ErroApi(
      json?.title ?? "O servidor não respondeu como esperado.",
      resposta.status,
      json?.code,
      json?.details,
    );
  }
  return (json?.data ?? json) as T;
}

// Uma tela de entrada só para o site, o app e as telas novas: entrar.html, que volta para cá depois.
export function irParaEntrada(): void {
  const voltar = window.location.pathname + window.location.search;
  window.location.replace(`/entrar.html?voltar=${encodeURIComponent(voltar)}`);
}

// Sair passa pela mesma saída do site (envia o que estiver pendente no aparelho e encerra a sessão).
export function sairDoSistema(): void {
  window.location.assign("/entrar.html?sair=1");
}
