import { flushSync } from "react-dom";
import { cargosVigentes, site, type PecasDoSite } from "../../site/globais.ts";
import { criarLoja } from "../../site/loja.ts";
import type { PgrResposta } from "@cicluz/shared/dp/pgr.ts";
import type { LugarDp, PostoDp } from "@cicluz/shared/dp/postos.ts";
import type { Vista } from "../../site/vista.ts";
import { lerPostos } from "../../api/dp.ts";
import { lerPgr, ultimoPgr } from "../pgr/api.ts";
import { textoDosRiscos } from "../pgr/regras.ts";
import * as R from "./regras.ts";
import type { Area, Cargo, DadosDasFichas, Grupo, Vinculo } from "./tipos.ts";
import * as V from "./vaga.ts";
import { MENU_PESSOAS } from "../../site/vista.ts";

// Estado e ações da Ficha de Cargos (antes dist/job-profiles.js). Os dados ficam neste navegador (cicluz-job-profiles-v1), lidos uma vez
// ao carregar, como antes. Cada "mostrar" redesenha a tela do zero (a geração muda a key), como o JavaScript antigo, que refazia os nós.

/** nenhuma: antes da primeira abertura o corpo fica vazio, como no antigo. */
export type Tela =
  | { tipo: "nenhuma" }
  | { tipo: "quadro" }
  /** vagaId: a ficha de uma vaga (posto) do cargo; sem ele, a do cargo inteiro. */
  | { tipo: "perfil"; id: string; vagaId?: string }
  | { tipo: "global"; aba: "matrix" | "ranking" };
export type EstadoFichas = {
  /** Muda a cada gravação (as marcações e os textos relidos de "dados"). */
  versao: number;
  /** Muda a cada "mostrar" e a cada novo desenho do quadro: os nós da tela são refeitos. */
  geracao: number;
  tela: Tela;
  areaId: string;
  busca: string;
  buscaAberta: boolean;
  /** Área e ordem da Matriz de Exigências (ficam de uma abertura para a outra). */
  areaDaMatriz: string;
  ordenada: boolean;
  /** Mensagem no lugar da legenda do quadro ("Salvo neste navegador."). */
  aviso: string | null;
};

const novoId = () => crypto.randomUUID?.() || Date.now().toString(36) + "-" + Math.random().toString(36).slice(2);

function ler(): { dados: DadosDasFichas; erro: boolean } {
  let dados: DadosDasFichas = { areas: [], roles: [], requirements: [], cards: {} };
  let erro = false;
  try {
    const salvo = JSON.parse(localStorage.getItem(R.CHAVE) || "null") as DadosDasFichas | null;
    if (salvo) {
      if (!(["areas", "roles", "requirements"] as const).every((k) => Array.isArray(salvo[k]))) throw Error("format");
      dados = salvo;
    }
  } catch {
    erro = true;
  }
  if (!dados.cards || typeof dados.cards !== "object" || Array.isArray(dados.cards)) dados.cards = {};
  const vagas = dados.vacancyCards as unknown;
  if (vagas !== undefined && (!vagas || typeof vagas !== "object" || Array.isArray(vagas))) dados.vacancyCards = {};
  return { dados, erro };
}

export function criarControle(pecas: PecasDoSite, vista: Vista, botaoBusca: HTMLButtonElement) {
  const lido = ler();
  let dados = lido.dados;
  const erroDeLeitura = lido.erro;
  const loja = criarLoja<EstadoFichas>({
    versao: 0,
    geracao: 0,
    tela: { tipo: "nenhuma" },
    areaId: "",
    busca: "",
    buscaAberta: false,
    areaDaMatriz: "",
    ordenada: false,
    aviso: null,
  });
  const mudar = (parcial: Partial<EstadoFichas>) => flushSync(() => loja.mudar(parcial));
  let voltar = () => pecas.menuBack(MENU_PESSOAS, "Cadastros")();

  /** Grava a mudança; se não der, volta ao que estava (como o antigo). */
  function gravar(mudanca: () => void) {
    const antes = structuredClone(dados);
    try {
      if (erroDeLeitura) throw Error("read");
      mudanca();
      localStorage.setItem(R.CHAVE, JSON.stringify(dados));
      return true;
    } catch {
      dados = antes;
      return false;
    }
  }

  const catalogo = (): Cargo[] => R.catalogo(cargosVigentes());
  const cargoDe = (r: Vinculo) => catalogo().find((e) => e.sourceId === r.sourceId);
  const nomeDoCargo = (r: Vinculo) => cargoDe(r)?.name || r.jobName;
  /** O nome do lugar da Área / Setor / Local (CicluzOrg); fora da estrutura, vazio. */
  const nomeDoLugar = (id: string) =>
    site()
      .CicluzOrg?.flat()
      .find((u) => u.id === id)?.name || "";
  const paiDoLugar = (id: string) =>
    site()
      .CicluzOrg?.flat()
      .find((u) => u.id === id)?.parentId ?? null;
  function areas(): Area[] {
    let raizes: { id: string; name: string }[] = [];
    try {
      const s = JSON.parse(localStorage.getItem("cicluz-location-tree-v1") || "[]") as unknown;
      raizes = Array.isArray(s) ? s : (s as { tree?: { id: string; name: string }[] }).tree || [];
    } catch {
      /* sem a estrutura, só as áreas daqui */
    }
    return R.areasDoQuadro(raizes, dados);
  }
  const ficha = (sourceId: string) => dados.cards[sourceId] || null;
  const fichaAtiva = (sourceId: string) => ficha(sourceId)?.active !== false;

  /** Mostra a tela e acerta o cabeçalho (título, caminho, Voltar e a lupa) e o título do topo. */
  function ativar(
    titulo: string,
    subtitulo: string,
    volta: () => void,
    comBusca: boolean,
    parcial: Partial<EstadoFichas>,
  ) {
    vista.mostrar();
    vista.titulo.textContent = titulo;
    vista.subtitulo.textContent = subtitulo;
    voltar = volta;
    botaoBusca.hidden = !comBusca;
    mudar({ ...parcial, geracao: loja.ler().geracao + 1, aviso: null });
    pecas.normalizeHeaderActions(vista.view);
  }
  const caminho = (resto: string) =>
    pecas.menuCrumb(MENU_PESSOAS, "Cadastros", "DES - Ficha de Cargos" + (resto ? " / " + resto : ""));

  function mostrarQuadro() {
    const lista = areas();
    const e = loja.ler();
    const areaId = lista.some((a) => a.id === e.areaId) ? e.areaId : lista[0]?.id || "";
    ativar(
      "DES - Ficha de Cargos",
      caminho("Quadro por área"),
      () => pecas.menuBack(MENU_PESSOAS, "Cadastros")(),
      true,
      {
        tela: { tipo: "quadro" },
        areaId,
      },
    );
  }
  function mostrarPerfil(id: string, vagaId?: string) {
    const r = dados.roles.find((x) => x.id === id);
    if (!r) return mostrarQuadro();
    ativar(
      nomeDoCargo(r),
      "Ficha de Cargos / " + (areas().find((a) => a.id === r.areaId)?.name || r.areaName),
      mostrarQuadro,
      false,
      { tela: { tipo: "perfil", id, ...(vagaId ? { vagaId } : {}) } },
    );
  }
  /** O seletor "Ficha de": troca entre o cargo inteiro e uma vaga sem refazer a tela (o foco fica no seletor). */
  function escolherVaga(vagaId: string) {
    const t = loja.ler().tela;
    if (t.tipo === "perfil") mudar({ tela: { tipo: "perfil", id: t.id, ...(vagaId ? { vagaId } : {}) }, aviso: null });
  }
  /**
   * "Ver ficha" do colaborador e do Quadro de Lotação: abre a ficha já na vaga. O posto vem do servidor; a ficha é a do cargo dele no
   * quadro por área (de preferência na área do posto). Não abrindo, devolve o motivo (quem chamou mostra onde está). `ainda` diz se a
   * pessoa continua na tela do botão: se saiu enquanto buscava, não é levada para a ficha.
   */
  async function abrirVaga(postoId: string, ainda: () => boolean = () => true): Promise<string | null> {
    const l = await lerPostos();
    if (!l.dados) return l.erro;
    const posto = l.dados.postos.find((p) => p.id === postoId);
    if (!posto) return "Esta vaga não está mais em DES - Área / Setor / Local.";
    const cargo = catalogo().find((e) => e.id === posto.cargoId);
    const area = "location:" + V.areaDoLugar(l.dados.lugares, posto.localId);
    const papeis = cargo ? dados.roles.filter((x) => x.sourceId === cargo.sourceId) : [];
    const r = papeis.find((x) => x.areaId === area) || papeis[0];
    if (!r)
      return (
        "O cargo desta vaga (" +
        (posto.cargoNome || "fora do cadastro") +
        ") ainda não está no quadro por área da Ficha de Cargos: vincule o cargo a uma área para ver a ficha."
      );
    if (ainda()) mostrarPerfil(r.id, posto.id);
    return null;
  }
  const fichaDaVaga = (postoId: string) => dados.vacancyCards?.[postoId];
  /** Grava a ficha da vaga (a mudança recebe as fichas das vagas, criadas se faltar). */
  const gravarVagas = (mudanca: (cards: NonNullable<DadosDasFichas["vacancyCards"]>) => void) =>
    gravar(() => mudanca((dados.vacancyCards ||= {})));
  /** A ficha que vale para a pessoa do posto (CicluzJobCards.daVaga): a da vaga, quando própria e do mesmo cargo, ou a do cargo. */
  function daVaga(postoId: string, cargoId: string) {
    const cargo = catalogo().find((e) => e.id === cargoId);
    const doCargo = cargo ? ficha(cargo.sourceId) : null;
    const s = V.situacaoDaVaga(dados, { id: postoId, cargoId });
    const propria = s.tipo === "propria";
    return { ficha: doCargo || propria ? V.fichaEfetiva(doCargo || {}, s) : null, propria };
  }
  function mostrarGlobal(aba: "matrix" | "ranking" = "matrix") {
    ativar("Matriz de Exigências", caminho("Matriz de Exigências"), mostrarQuadro, false, {
      tela: { tipo: "global", aba },
    });
  }

  /** Redesenha o quadro (a tabela é refeita), com a legenda de volta. */
  const redesenhar = (parcial: Partial<EstadoFichas> = {}) =>
    mudar({ ...parcial, geracao: loja.ler().geracao + 1, aviso: null });

  function escolherArea(areaId: string) {
    // A busca recomeça vazia na área nova (o campo, que o site leva para o cabeçalho, também).
    const campo = vista.view.querySelector<HTMLInputElement>('input[aria-label="Buscar exigência na área"]');
    if (campo) campo.value = "";
    const lista = areas();
    redesenhar({ areaId: lista.some((a) => a.id === areaId) ? areaId : lista[0]?.id || "", busca: "" });
  }
  /** A lupa do cabeçalho: abre a busca ou a fecha limpando o texto. Lê o quadro na tela (o Esc do site também o fecha). */
  function alternarBusca() {
    const caixa = vista.corpo.querySelector<HTMLElement>(".profiles-search");
    const aberta = caixa ? !caixa.hidden : loja.ler().buscaAberta;
    if (caixa) caixa.hidden = aberta;
    if (aberta) {
      const campo = vista.view.querySelector<HTMLInputElement>('input[aria-label="Buscar exigência na área"]');
      if (campo) campo.value = "";
      redesenhar({ buscaAberta: false, busca: "" });
    } else {
      mudar({ buscaAberta: true });
      vista.view.querySelector<HTMLInputElement>('input[aria-label="Buscar exigência na área"]')?.focus();
    }
  }

  /** Marcação no quadro da área: grava na hora; se não der, o quadro volta como estava. */
  function marcar(roleId: string, exigenciaId: string, ligada: boolean) {
    const ok = gravar(() => {
      const r = dados.roles.find((x) => x.id === roleId)!;
      r.required = ligada ? [...new Set([...r.required, exigenciaId])] : r.required.filter((x) => x !== exigenciaId);
    });
    if (!ok) {
      redesenhar();
      mudar({ aviso: "Não foi possível salvar. A marcação anterior foi mantida." });
    } else mudar({ versao: loja.ler().versao + 1, aviso: "Salvo neste navegador." });
  }
  /** Marcação na Matriz de Exigências: grava e refaz a Matriz. */
  function marcarNaMatriz(roleId: string, exigenciaId: string, ligada: boolean, aba: "matrix" | "ranking") {
    gravar(() => {
      const r = dados.roles.find((x) => x.id === roleId)!;
      r.required = ligada ? [...new Set([...r.required, exigenciaId])] : r.required.filter((x) => x !== exigenciaId);
    });
    mostrarGlobal(aba);
  }
  function alternarFicha(r: Vinculo) {
    const c = ficha(r.sourceId);
    if (c && gravar(() => (dados.cards[r.sourceId]!.active = c.active === false))) mostrarPerfil(r.id);
  }
  /** Imprime a ficha do cargo ou, com a vaga, a ficha que vale para ela (cada linha diz de onde vem: vaga, cargo ou posto). */
  async function imprimir(r: Vinculo, vaga?: { posto: PostoDp; lugares: LugarDp[] }) {
    // Os riscos do PGR: os que o bloco da ficha já leu; se ainda não leu, lê agora (sem acesso ou sem conexão: "não consultado").
    const pgr = ultimoPgr() ?? (await lerPgr()).dados ?? null;
    const j = cargoDe(r);
    const exigidas = R.GRUPOS.map(([k, n]): [string, string[]] => [
      n,
      dados.requirements.filter((q) => q.group === k && r.required.includes(q.id)).map((q) => q.text),
    ]).filter(([, l]) => l.length);
    const daFicha: [string, string][] = vaga
      ? linhasDaVaga(r, vaga.posto, vaga.lugares).map(([k, v, o]) => [k + " (" + o.toLowerCase() + ")", v])
      : linhasDaFicha(r);
    const fr = document.createElement("iframe");
    fr.title = "Impressão da ficha de cargo";
    fr.className = "uniforms-print-frame";
    fr.srcdoc = R.paginaDeImpressao(
      (j?.j.nome || r.jobName) + (vaga ? " — vaga " + V.rotuloDaVaga(vaga.posto, vaga.lugares) : ""),
      j?.j.cbo || r.cbo,
      daFicha.concat(linhasDosRiscos(r, pgr)).concat(exigidas.map(([n, l]): [string, string] => [n, l.join(" · ")])),
    );
    fr.onload = () => {
      try {
        fr.contentWindow?.print();
      } finally {
        setTimeout(() => fr.remove(), 60000);
      }
    };
    document.body.append(fr);
  }
  /** Riscos na impressão (DP bloco 13): os do PGR e a anotação antiga, se ainda houver. */
  function linhasDosRiscos(r: Vinculo, pgr: PgrResposta | null): [string, string][] {
    const antiga = R.listaDa(ficha(r.sourceId) || {}, R.CAMPO_ANTIGO_RISCOS).join(" · ");
    const doPgr = !pgr
      ? "Não consultado (sem acesso ao PGR ou sem conexão)"
      : textoDosRiscos(pgr, cargoDe(r)?.id) || "Nenhum risco cadastrado no PGR para este cargo";
    return [
      ["Riscos ocupacionais (PGR)", doPgr],
      ...(antiga ? [["Riscos — anotação antiga", antiga] as [string, string]] : []),
    ];
  }
  function linhasDaFicha(r: Vinculo) {
    const c = ficha(r.sourceId) || {};
    const w = site();
    const O = w.CicluzOrg;
    const J = w.CicluzJornada;
    const nomes = (ids: string[] | undefined, nivel: number) => (O ? O.namesOf(ids || [], nivel).join(", ") : "");
    const jornadas = (c.jornadaIds || [])
      .map((id) => (J?.get().jornadas || []).find((s) => s.id === id))
      .filter((s) => !!s)
      .map((s) => s.name + " (" + J!.jornadaText(s) + ")")
      .join(", ");
    return R.linhasDaFicha(r, c, cargoDe(r), nomes, jornadas);
  }
  /** As linhas da ficha que vale para a vaga, com a origem de cada uma. */
  const linhasDaVaga = (r: Vinculo, posto: PostoDp, lugares: readonly LugarDp[]) =>
    V.linhasDaVaga(r, ficha(r.sourceId) || {}, V.situacaoDaVaga(dados, posto), cargoDe(r), posto, lugares);
  /** Áreas da Matriz na ordem da estrutura organizacional. */
  const areasEmOrdem = () =>
    R.areasEmOrdem(
      areas(),
      (site().CicluzOrg?.areas() || []).map((a) => "location:" + a.id),
    );

  /** Semente da "FICHA Caixa" (uma vez). */
  function semear() {
    if (erroDeLeitura || dados.seeded?.["cashier"]) return;
    const org = site().CicluzOrg;
    if (!org) return;
    const cargos = catalogo();
    const flat = org.flat();
    gravar(() => {
      R.semearCaixa(dados, cargos, flat, novoId, new Date().toISOString());
    });
  }

  return {
    loja,
    mudar,
    dados: () => dados,
    erroDeLeitura,
    gravar,
    novoId,
    catalogo,
    cargoDe,
    nomeDoCargo,
    nomeDoLugar,
    paiDoLugar,
    areas,
    areasEmOrdem,
    ficha,
    fichaAtiva,
    linhasDaFicha,
    linhasDaVaga,
    fichaDaVaga,
    gravarVagas,
    daVaga,
    voltar: () => voltar(),
    mostrarQuadro,
    mostrarPerfil,
    escolherVaga,
    abrirVaga,
    mostrarGlobal,
    redesenhar,
    escolherArea,
    alternarBusca,
    buscar: (texto: string) => redesenhar({ busca: texto }),
    marcar,
    marcarNaMatriz,
    alternarFicha,
    imprimir,
    semear,
    /** O nome da área escolhida no quadro (como o texto da opção do select). */
    nomeDaAreaEscolhida: () => areas().find((a) => a.id === loja.ler().areaId)?.name || "",
    exigenciasDoGrupo: (areaId: string, g: Grupo) =>
      dados.requirements.filter((q) => q.areaId === areaId && q.group === g),
  };
}
export type Controle = ReturnType<typeof criarControle>;
