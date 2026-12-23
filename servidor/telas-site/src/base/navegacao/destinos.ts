// O que cada cartão do menu abre, pelo alvo dele. Alvo com nome inteiro está em TELAS; alvo com prefixo (compras:…, ti-…) em PREFIXOS, na
// ordem em que se confere. O que não estiver em nenhum dos dois é uma tela fixa do index.html (route).
import { MENU_PESSOAS, menuCrumb } from "./secoes.ts";
import { mostrarTela, porId, site } from "./site.ts";

/** O cartão tocado e o submenu em que ele está. */
export type Toque = {
  pai: string;
  secao: string;
  cor: string | undefined;
  titulo: string;
  alvo: string;
  icone: string;
};

const cadastroDePessoa = (tela: string, nome: string) => () => {
  mostrarTela(tela);
  porId("crumb").textContent = site().rotuloMenu(menuCrumb(MENU_PESSOAS, "Colaboradores", nome));
};

const TELAS: Record<string, (t: Toque) => void> = {
  "ti-groups": (t) => site().openSection(t.pai, "Grupos", "ti-groups", t.cor),
  // Cargos e salários.
  jobs: () => site().showJobs?.(),
  "salary-update": () => site().showSalaryUpdate(),
  "plano-cargos": () => site().showPlanoCargos(),
  "job-profiles": () => site().showJobProfiles(),
  "quadro-lotacao": () => site().showQuadroLotacao(),
  "mapa-loja": () => site().showMapaLoja?.(),
  "quick-link": () => site().showQuickLink(),
  pgr: () => site().showPgr?.(),
  // Uniformes.
  uniforms: () => site().showUniforms(),
  "uniforms-stock": () => site().showUniforms("stock"),
  "uniform-purchases": () => site().showUniformPurchases(),
  "uniform-types": () => site().showUniformTypes(),
  // Folha e ponto.
  "folha-custos": () => site().showFolhaCustos(),
  "folha-importacao": () => site().showFolhaImportacao(),
  "despesas-colaboradores": () => site().CicluzDespesasColaboradores?.abrir(),
  "payment-refs": () => site().showPaymentRefs(),
  ponto: () => site().showPontoEletronico?.(),
  // Colaboradores, processos e documentos.
  simple: cadastroDePessoa("cadastro-simples", "DES - Simples Colaborador"),
  form: cadastroDePessoa("cadastro-completo", "DES - Completo Colaborador C/Dependente"),
  collaborators: () => site().showCollaborators(),
  prestadores: () => site().showPrestadores(),
  admission: () => site().showAdmission(),
  trial: () => site().showTrial(),
  dismissal: () => site().showDismissal(),
  capacitacao: () => site().showCapacitacao?.(),
  occurrences: () => site().showOccurrences(),
  "occurrence-catalog": () => site().showOccurrenceCatalog(),
  documents: () => site().showDocuments(),
  "doc-receive": () => site().showDocReceive(),
  contracts: () => site().showContracts(),
  "gp-config": () => site().showGpConfig(),
  // Exames.
  exams: () => site().showExams(),
  "exams-result": () => site().showExamsResult(),
  "exam-types": () => site().showExamTypes(),
  "exams-report": () => site().showExamsReport(),
  // Avaliações.
  "avaliacao-do-setor": () => site().showAvaliacaoSetor?.(),
  "avaliacao-individual": () => site().showAvaliacoes?.("individual"),
  "avaliacao-em-equipe": () => site().showAvaliacoes?.("equipe"),
  "avaliacao-geral": () => site().showAvaliacoes?.("geral"),
  "avaliacoes-salvas": () => site().showAvaliacoes?.("salvas"),
  // Patrimônio, transferências e lançamentos de Saídas (cada cartão abre a SUA tela no app novo).
  asset: () => site().CicluzProducao.abrir("patrimonio"),
  "asset-tipos": () => site().CicluzProducao.abrir("tipos-patrimonio"),
  "vz-lan-cnt-transfere-ncias": () => site().CicluzTransferencias.abrir(),
  "vz-lan-des-despesas": () => site().CicluzLancamentos.abrir("despesas"),
  "vz-lan-mer-mercadorias": () => site().CicluzLancamentos.abrir("mercadorias"),
  "vz-lan-ret-retiradas": () => site().CicluzLancamentos.abrir("retiradas"),
};

/** Tela do app novo: o endereço de volta é o dos cartões de agora, sem o pedaço que o próprio cartão somou. */
function abrirNoAppNovo(tela: string) {
  const volta = location.pathname + location.search + location.hash.replace(/\/novo-[a-z0-9-]+$/, "");
  location.assign("/novo/" + tela + "?volta=" + encodeURIComponent(volta));
}

/** Cartão ainda sem tela: mostra "Área prevista", com o caminho completo e o Voltar para os cartões. */
function abrirPrevista({ pai, secao, cor, titulo }: Toque) {
  site().openSection(pai, titulo, "empty", cor);
  site().setSectorBack(() => site().openSection(pai, secao, "tree", cor));
  const caminho = site().rotuloMenu(pai + " / " + secao + " / " + titulo);
  porId("sector-path").textContent = caminho;
  porId("crumb").textContent = caminho;
}

/** O resto do alvo (depois do prefixo) vai para o módulo. */
const PREFIXOS: [prefixo: string, abrir: (resto: string, t: Toque) => void][] = [
  ["novo:", abrirNoAppNovo],
  ["ti-", (chave, t) => site().showTiGroup(chave, t.titulo, t.icone)],
  ["jornada-", (tela) => site().showJornada(tela)],
  ["folhaconplus-", (tela) => site().showFolhaConplus(tela)],
  ["vz-", (_, t) => abrirPrevista(t)],
  ["desenvolvimento:", (tela) => site().CicluzDesenvolvimento!.abrir(tela)],
  ["compras:", (tela) => site().CicluzCompras.abrir(tela)],
  ["producao:", (tela) => site().CicluzProducao.abrir(tela)],
  ["caixa:", (tela) => site().CicluzCaixa.abrir(tela)],
  ["vendas-pdv:", (tela) => site().CicluzVendasPdv.abrir(tela)],
  ["cartao-api:", (tela) => site().CicluzCartaoApi.abrir(tela)],
  ["comandas-creare:", (tela) => site().CicluzComandasCreare.abrir(tela)],
  ["extrato-tnp:", (tela) => site().CicluzExtratoTnp.abrir(tela)],
  ["conplus:", () => site().CicluzConplus.abrir()],
  ["acessos:", (tela) => site().CicluzAcessos.abrir(tela)],
  ["config-", (tipo, t) => site().showConfig(tipo, t.secao)],
];

export function abrirDestino(t: Toque) {
  const tela = TELAS[t.alvo];
  if (tela) return tela(t);
  const achado = PREFIXOS.find(([prefixo]) => t.alvo.startsWith(prefixo));
  if (achado) return achado[1](t.alvo.slice(achado[0].length), t);
  site().route(t.alvo);
}
