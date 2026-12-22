import { createRef } from "react";
import { flushSync } from "react-dom";
import { criarLoja } from "../../site/loja.ts";
import { site, type Anexo, type PecasDoSite, type Pessoa } from "../../site/globais.ts";
import type { Vista } from "../../site/vista.ts";
import { MENU_PESSOAS } from "../../site/vista.ts";

// Controle do DES - Cadastro Colaborador (antes dist/collaborators.js): as abas, a ficha individual e as janelas, com os mesmos
// passos da tela antiga (selectTab, openFile, renderTrack, refresh). Como na antiga, o que não foi desenhado fica vazio: a lista só
// aparece depois da primeira vez na aba, o acompanhamento idem, e a ficha aberta por último continua no quadro escondido.

export type Aba = "list" | "tracking";
export type JanelaColaborador =
  | null
  | { tipo: "ativar"; p: Pessoa; depois: () => void }
  | { tipo: "inativo"; p: Pessoa; inativo: boolean }
  | { tipo: "documento"; a: Anexo };

export type EstadoColaboradores = {
  /** Aba escolhida; null = nenhuma ainda (como no carregamento do antigo, nada escondido). */
  aba: Aba | null;
  /** Ficha aberta agora (o antigo currentFile). */
  ficha: string | null;
  /** O que está desenhado no quadro da ficha: fica, escondido, depois de voltar às abas. n remonta a ficha (openFile refazia tudo). */
  desenho: { id: string; n: number } | null;
  /** A lista e o acompanhamento já foram desenhados uma vez (renderList, renderTracking). */
  listou: boolean;
  acompanhou: boolean;
  busca: string;
  candidato: string;
  buscaCandidato: string;
  /** Sobe a cada renderTrack: o quadro do candidato é refeito (0 = ainda não desenhado). */
  trilha: number;
  /** Frase do role=status do acompanhamento (Copiar Link). */
  aviso: string;
  /** Sobe a cada leitura das pessoas do site (P.load). */
  versao: number;
  janela: JanelaColaborador;
};

export type ControleColaboradores = ReturnType<typeof criarControle>;

const TITULO = "DES - Cadastro Colaborador";

export function criarControle(pecas: PecasDoSite, vista: () => Vista) {
  const P = pecas.pessoas;
  const loja = criarLoja<EstadoColaboradores>({
    aba: null,
    ficha: null,
    desenho: null,
    listou: false,
    acompanhou: false,
    busca: "",
    candidato: "",
    buscaCandidato: "",
    trilha: 0,
    aviso: "",
    versao: 0,
    janela: null,
  });
  // Síncrono, como o JavaScript antigo: quem chama já encontra a tela desenhada.
  const mudar = (parcial: Partial<EstadoColaboradores>) => flushSync(() => loja.mudar(parcial));
  const e = () => loja.ler();
  const carregar = () => {
    P.load();
    return e().versao + 1;
  };
  const trilha = createRef<HTMLDivElement>();
  const voltarAoMenu = () => pecas.menuBack(MENU_PESSOAS, "Relatórios")();
  let voltar = voltarAoMenu;

  const cabecalho = (titulo: string, subtitulo: string) => {
    vista().titulo.textContent = titulo;
    vista().subtitulo.textContent = subtitulo;
  };

  // Máscaras de CPF e WhatsApp da ficha: lidas na montagem, como a tela antiga lia ao carregar.
  const F = site().CicluzFieldRules,
    PH = site().CicluzPhoneBR;
  const c = {
    P,
    loja,
    trilha,
    cpf: F ? (v: string) => F.cpfMask(v) : undefined,
    telefone: PH ? (v: string) => PH.mask(v) : undefined,
    voltar: () => voltar(),
    selecionarAba(aba: Aba): void {
      cabecalho(TITULO, vista().caminho);
      voltar = voltarAoMenu;
      const versao = carregar();
      if (aba === "list") mudar({ aba, ficha: null, listou: true, versao });
      else mudar({ aba, ficha: null, acompanhou: true, trilha: e().trilha + 1, versao });
    },
    abrirFicha(id: string): void {
      const versao = carregar();
      const p = P.byId(id);
      if (!p) {
        c.selecionarAba("list");
        return;
      }
      cabecalho(p.name, TITULO + " / Ficha individual");
      voltar = () => c.selecionarAba(e().aba ?? "list");
      mudar({ ficha: id, desenho: { id, n: (e().desenho?.n ?? 0) + 1 }, versao });
      pecas.normalizeHeaderActions(vista().view);
      vista().view.querySelector(".content")?.scrollTo?.({ top: 0 });
    },
    /** Depois de ativar, inativar ou reativar: refaz a ficha aberta ou a aba. */
    repintar(): void {
      const id = e().ficha;
      if (id) c.abrirFicha(id);
      else c.selecionarAba(e().aba ?? "list");
    },
    buscar(texto: string) {
      mudar({ busca: texto, versao: carregar() });
    },
    buscarCandidato(texto: string) {
      mudar({ buscaCandidato: texto });
    },
    escolherCandidato(id: string) {
      mudar({ candidato: id, trilha: e().trilha + 1 });
    },
    refazerTrilha(): void {
      mudar({ trilha: e().trilha + 1 });
    },
    verAcompanhamento(p: Pessoa) {
      mudar({ candidato: p.id, trilha: e().trilha + 1 });
      trilha.current?.scrollIntoView({ block: "start", behavior: "smooth" });
    },
    async copiarLink(p: Pessoa) {
      const ok = await P.copyLink(p.id);
      mudar({ aviso: ok ? "Link copiado. Ele funciona somente neste navegador." : "Não foi possível copiar o link." });
    },
    gerarLink(p: Pessoa): void {
      site().CicluzExams?.linkDialog(p.id);
      c.refazerTrilha();
    },
    pedirAtivacao(p: Pessoa, depois?: () => void): void {
      depois ??= () => c.repintar();
      mudar({ janela: { tipo: "ativar", p, depois } });
    },
    pedirInativo(p: Pessoa, inativo: boolean) {
      mudar({ janela: { tipo: "inativo", p, inativo } });
    },
    verDocumento(a: Anexo) {
      mudar({ janela: { tipo: "documento", a } });
    },
    fecharJanela() {
      mudar({ janela: null });
    },
    /** window.showCollaborators: abre na lista, na ficha (personId) ou no acompanhamento (tab: "tracking"). */
    abrir(o: { personId?: string; tab?: string }): void {
      vista().mostrar();
      P.load();
      mudar({ ficha: null });
      if (o.personId && o.tab !== "tracking") {
        c.selecionarAba("list");
        c.abrirFicha(o.personId);
      } else {
        c.selecionarAba(o.tab === "tracking" ? "tracking" : "list");
        if (o.personId) mudar({ candidato: o.personId, trilha: e().trilha + 1 });
      }
      pecas.normalizeHeaderActions(vista().view);
    },
  };
  return c;
}
