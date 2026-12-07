// Rotas das telas novas, pelo endereço (/novo/<tela>). Sem biblioteca de rotas enquanto houver poucas
// telas: uma tabela e o histórico do navegador bastam.

export const BASE = "/novo/";

/** Nome da tela a partir do caminho: "/novo/" → "", "/novo/tipos-processo/" → "tipos-processo". */
export function rotaDoCaminho(caminho: string): string {
  if (!caminho.startsWith(BASE)) return "";
  return caminho.slice(BASE.length).replace(/\/+$/, "").split("/")[0] ?? "";
}

/** Segundo pedaço do caminho (o id dentro da tela): "/novo/fichas/p-1" → "p-1"; sem ele, "". */
export function idDoCaminho(caminho: string): string {
  if (!caminho.startsWith(BASE)) return "";
  return decodeURIComponent(caminho.slice(BASE.length).replace(/\/+$/, "").split("/")[1] ?? "");
}

/**
 * Para onde o "Voltar ao sistema" leva. Só aceita caminho do próprio site (começa com uma barra e não
 * com duas): um endereço de fora no ?volta= não pode virar um link para outro domínio.
 */
export function voltaSegura(valor: string | null | undefined): string {
  if (!valor || !valor.startsWith("/") || valor.startsWith("//") || valor.includes("\\")) return "/index.html";
  return valor;
}

/** Telas do site antigo que a Ficha usa: o Patrimônio (PT) e a ficha técnica (Etapas 5 e 6 da Ficha do Produto). */
export const TELA_PATRIMONIO = "/index.html#/saidas-retiradas/cadastros-geral/asset";
export const TELA_FICHA_TECNICA = "/index.html#/saidas-mercadorias/cadastros-geral-producao/producao-fichas";
/** MER - Agenda de Produção: o pedido direto com repetição (todo dia, toda semana) e a tarefa na Agenda de quem pede (P-76). */
export const TELA_AGENDA_PRODUCAO = "/index.html#/saidas-mercadorias/lancamentos-producao/producao-agendamento";

/** Lista dos fabricados (P-76: um cadastro só; a lista de fichas virou um filtro de MER - Produtos). */
export const LISTA_FABRICADOS = "produtos?mostrar=fabricados";

/** Vai para outra tela nova sem recarregar; o ?volta= (para onde o "Voltar ao sistema" leva) vai junto. A rota pode ter a sua consulta. */
export function irPara(rota: string): void {
  const pedida = new URLSearchParams(window.location.search).get("volta");
  // A volta para outra tela nova (ex.: o cadastro que abriu a Ficha) vale só para a tela aberta por ela; a volta ao site segue adiante.
  const volta = pedida && !pedida.startsWith("/novo/") ? pedida : null;
  const juntar = rota.includes("?") ? "&" : "?";
  window.history.pushState(null, "", BASE + rota + (volta ? juntar + "volta=" + encodeURIComponent(volta) : ""));
  window.dispatchEvent(new PopStateEvent("popstate"));
}
