// Porta do site para os Lançamentos em React (era dist/lancamentos/lancamentos-porta.js; migração para TypeScript, 23/12/2026). A tela
// DES - Despesas, MER - Mercadorias e RET - Retiradas mora em /novo/lancamentos (servidor/telas/src/paginas/lancamentos). Publica
// window.CicluzLancamentos; quem chamava a janela antiga continua chamando o mesmo nome:
//  - os cartões Saídas › Lançamentos (index.html, appLancamentos) e os atalhos do cabeçalho (people-header-pilot.js): abrir(cat);
//  - a DES - Despesas Colaboradores (src/telas/despesas-colaboradores): abrir('despesas', { credor }) e editar('despesas', id).
// A Nova Transferência (/novo/transferencias) sai pela mesma porta: CicluzTransferencias.abrir (pecas/index.ts) chama o irPara daqui. O CNT -
// Grupos de Contas (/novo/grupos-contas) também: showTiGroup('contas'), no index.html.
// Antes de sair do site, deixa nesta aba as contas liberadas para quem entrou (Acesso por Tela › CNT - Grupos de Contas, que ainda mora só no
// aparelho; CicluzHierarquia.contasLiberadas): a tela nova filtra a Conta por elas (docs/migracao-typescript/decisoes-cnt-lancamentos.md, D3).
// A volta: do cartão do menu, a página de cartões do grupo (abrirTelaNova); de dentro de outra tela, a própria tela. O aviso do Salvar
// (cicluz-aviso-volta) aparece ao voltar.

const CATEGORIAS = ["despesas", "mercadorias", "retiradas"];
const CHAVE_CONTAS = "cicluz-contas-liberadas-v1";
const CHAVE_AVISO = "cicluz-aviso-volta";

type Credor = { tipo?: string; id?: string; nome?: string };
type Site = {
  CicluzSessao?: { perfil?: { usuarioId?: string | number } | null };
  CicluzHierarquia?: { contasLiberadas?(lado: "o" | "d"): unknown };
  CicluzComprasUI?: { abrirTelaNova?(caminho: string): void; avisar?(texto: string): void };
};
const site = () => window as unknown as Site;

/** Guarda nesta aba o resultado das contas liberadas de cada lado (null = todas: administrador ou sem sessão). */
function guardarContasLiberadas() {
  const perfil = site().CicluzSessao?.perfil;
  if (!perfil?.usuarioId) return;
  const lado = (l: "o" | "d") => {
    try {
      const H = site().CicluzHierarquia;
      return H?.contasLiberadas ? H.contasLiberadas(l) : null;
    } catch {
      return [];
    }
  };
  try {
    const guardado = { usuarioId: String(perfil.usuarioId), lados: { o: lado("o"), d: lado("d") } };
    sessionStorage.setItem(CHAVE_CONTAS, JSON.stringify(guardado));
  } catch {
    /* sem a aba: a tela nova pede para abrir pelo menu */
  }
}

/** Abre uma tela nova. Pelo cartão do menu (o endereço já é o do cartão), a volta é a página de cartões; senão, a tela de onde saiu. */
export function irPara(caminho: string): void {
  guardarContasLiberadas();
  const U = site().CicluzComprasUI;
  if (/\/(vz-lan-[^/]+|ti-contas)$/.test(location.hash) && U?.abrirTelaNova) return U.abrirTelaNova(caminho);
  const daqui = location.pathname + location.search + location.hash;
  location.assign(caminho + (caminho.includes("?") ? "&" : "?") + "volta=" + encodeURIComponent(daqui));
}

/** credor: a tela já abre com ele escolhido (a "Nova despesa" da DES - Despesas Colaboradores). */
function abrir(cat: string, opcoes?: { credor?: Credor }) {
  if (!CATEGORIAS.includes(cat)) return console.warn("Lançamentos: categoria não encontrada", cat);
  const c = opcoes?.credor;
  const nome = c?.nome ? "&credorNome=" + encodeURIComponent(c.nome) : "";
  const extra =
    c && c.tipo === "colaborador" && c.id ? "&credor=" + encodeURIComponent("colaborador:" + c.id) + nome : "";
  irPara("/novo/lancamentos?categoria=" + cat + extra);
}
function editar(cat: string, id?: string) {
  if (!CATEGORIAS.includes(cat) || !id) return;
  irPara("/novo/lancamentos?categoria=" + cat + "&id=" + encodeURIComponent(id));
}

// O aviso do Salvar da tela nova, ao voltar para o site.
function avisarAoVoltar() {
  let texto = "";
  try {
    texto = sessionStorage.getItem(CHAVE_AVISO) || "";
    sessionStorage.removeItem(CHAVE_AVISO);
  } catch {
    texto = "";
  }
  if (texto) site().CicluzComprasUI?.avisar?.(texto);
}

export function ligarPortaDosLancamentos() {
  const depois = () => setTimeout(avisarAoVoltar, 300);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", depois);
  else depois();
  Object.assign(window, { CicluzLancamentos: { abrir, editar, categorias: () => CATEGORIAS.slice(), irPara } });
}
