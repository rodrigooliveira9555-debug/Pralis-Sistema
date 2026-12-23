// O ícone e a cor de cada cartão do menu. Sem ícone próprio, o cartão herda o do submenu.
import { dollar, moneyMark } from "./icones.ts";
import { iconeLinha, pastaIcone, pessoasIcone } from "./icones-cartoes.ts";
import { MENU_PESSOAS } from "./secoes.ts";
import { site, svg } from "./site.ts";

export type LugarDoCartao = { menu: number; secao: string; posicao: number; titulo: string; alvo: string };

const sigla = (texto: string) => '<span class="sigla-text">' + texto + "</span>";
/** Os cadastros de grupos: 0 = mais (vendas), 2 = menos (saídas). */
const SINAL_DOS_GRUPOS: Record<string, number> = {
  "ti-contas": 1,
  "ti-vendas": 0,
  "ti-tipos-venda": 0,
  "ti-bandeiras": 0,
  "ti-operadoras": 0,
  "ti-computadores": 0,
  "ti-despesas": 2,
  "ti-mercadorias": 2,
  "ti-retiradas": 2,
};
const FIXOS: Record<string, string> = {
  jobs: svg('<circle cx="12" cy="8" r="3"/><path d="M5 20v-2a7 7 0 0 1 14 0v2"/>'),
  "salary-update": svg(dollar),
  "acessos:horarios": svg('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'),
  "acessos:empresa": svg('<path d="M3 21V8l6-4v4l6-4v4l6-4v17ZM7 17h2m4 0h2"/>'),
};

const daPasta = (titulo: string) =>
  pastaIcone[/Imagens/.test(titulo) ? "imagens" : /Contratos/.test(titulo) ? "contratos" : "documentos"];

/** O desenho pelo alvo do cartão; `herdado` = o do submenu. */
function desenhoDoAlvo({ menu, titulo, alvo }: LugarDoCartao, herdado: string) {
  if (menu === MENU_PESSOAS && pessoasIcone[alvo]) return svg(pessoasIcone[alvo]);
  if (alvo.startsWith("vz-doc-")) return svg(daPasta(titulo));
  if (alvo === "compras:produtos" || alvo.startsWith("asset")) return moneyMark(2);
  if (alvo.startsWith("compras:")) return pessoasIcone[alvo] ? herdado : site().CicluzCompras.icone(alvo);
  if (alvo.startsWith("producao:")) return site().CicluzProducao.icone(alvo);
  if (alvo.startsWith("desenvolvimento:")) return svg(site().CicluzDesenvolvimento!.icone(alvo.slice(16)));
  const sinal = SINAL_DOS_GRUPOS[alvo];
  return sinal === undefined ? FIXOS[alvo] || herdado : moneyMark(sinal);
}

/** O ícone escrito em iconeLinha vence o do alvo; em Relatórios, sem ícone escrito, vale o do submenu. */
export function desenhoDoCartao(lugar: LugarDoCartao, herdado: string) {
  const { menu, secao, posicao, titulo } = lugar;
  const escrito = iconeLinha[menu + ":" + secao]?.[titulo];
  if (typeof escrito === "function") return svg(escrito());
  if (escrito) return sigla(escrito === "sigla" ? titulo.slice(0, 3) : escrito.slice(6));
  if (secao === "Relatórios") return herdado;
  // Em Criar / Lançar, o primeiro cartão (e todos os de Entradas) mostra a sigla.
  if (secao === "Lançamentos" && (posicao === 0 || menu === 0)) return sigla(titulo.slice(0, 3));
  return desenhoDoAlvo(lugar, herdado);
}

const COR_DO_MENU = ["compras:clientes-vnd", "compras:horario-funcionamento", "compras:organograma-multifuncional"];
const COR_DE_MERCADORIAS = ["compras:fornecedores", "compras:produtos", "compras:estoque"];

export function corDoCartao(alvo: string, corDoMenu: string | undefined): string | undefined {
  const { groupConfig, CicluzComprasUI } = site();
  if (COR_DO_MENU.includes(alvo)) return corDoMenu;
  if (alvo === "compras:fornecedores-des") return groupConfig["despesas"]?.color || "#ef4444";
  if (COR_DE_MERCADORIAS.includes(alvo)) return groupConfig["mercadorias"]?.color || CicluzComprasUI.COR;
  if (alvo.startsWith("compras:") || alvo.startsWith("producao:")) return CicluzComprasUI.COR;
  return (
    groupConfig[alvo === "asset" ? "retiradas" : alvo.slice(3)]?.color || (alvo === "ti-contas" ? "#f97316" : corDoMenu)
  );
}
