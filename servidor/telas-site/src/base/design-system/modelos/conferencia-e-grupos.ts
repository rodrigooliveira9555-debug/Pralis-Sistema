// Blocos do Modelo de lançamento (Rodrigo, 19/12/2026): Grupos (uma escolha por origem), Conferência em vídeo e Discriminação da conferência.
import { U, el, janela, type ItemDeEscolha, type PadraoDoFormulario } from "../site.ts";
import { quadroDeLista } from "./lista.ts";
import { T } from "./pecas.ts";

// As contas ativas do cadastro (dist/index.html, escopo global).
declare const contasAtivas: (() => string[]) | undefined;

type GrupoComSubgrupos = {
  id: string;
  nome: string;
  ativo: boolean;
  subgrupos?: { id: string; nome: string; ativo: boolean }[];
};
type Origem = {
  sigla: string;
  titulo: string;
  cor: string;
  sinal: "mais" | "menos" | "mais_menos";
  contas?: boolean;
  ler?: () => GrupoComSubgrupos[];
};

/* Grupos (Rodrigo, 19/12/2026): o bloco "Grupos" do Modelo de Lançamento, com uma linha de escolha por origem: VND - Grupos de Vendas, MER - Grupos de
   Mercadorias, DES - Grupos de Despesas e RET - Grupos de Retiradas. Cada linha abre a lista em níveis (o grupo e, dentro dele, os subgrupos ativos), lida do
   cadastro de cada origem por id (nada é copiado), com a mesma peça das Associações da Bandeira (U.escolhaNaLinha) e o selo do menu da origem. */
export function quadroGrupos(P: PadraoDoFormulario) {
  const dadosDe = <G>(ler: () => G[] | undefined): G[] => {
    try {
      return ler() || [];
    } catch {
      return [];
    }
  };
  const W = janela();
  const ORIGENS: Origem[] = [
    {
      sigla: "VND",
      titulo: "Grupos de Vendas",
      cor: "#eab308",
      sinal: "mais",
      ler: () =>
        dadosDe(() => W.CicluzCaixaDados?.gruposDeVendas?.()).map((g) => ({
          id: g.id,
          nome: g.nome,
          ativo: true,
          subgrupos: g.subgrupos.map((x) => ({ id: x.id, nome: x.nome, ativo: true })),
        })),
    },
    { sigla: "CNT", titulo: "Grupos de Contas", cor: "#f97316", sinal: "mais_menos", contas: true },
    {
      sigla: "DES",
      titulo: "Grupos de Despesas",
      cor: "#ef4444",
      sinal: "menos",
      ler: () => dadosDe(() => W.CicluzProducaoDados?.gruposDespesa?.()),
    },
    {
      sigla: "MER",
      titulo: "Grupos de Mercadorias",
      cor: "#22c55e",
      sinal: "menos",
      ler: () => dadosDe(() => W.CicluzComprasDados?.gruposMercadoria?.()),
    },
    {
      sigla: "RET",
      titulo: "Grupos de Retiradas",
      cor: "#2563eb",
      sinal: "menos",
      ler: () => dadosDe(() => W.CicluzComprasDados?.gruposRetirada?.()),
    },
  ];
  const linhas = ORIGENS.map((o) => {
    // CNT: o cadastro de contas é uma lista só (sem subgrupos): as contas ativas, com o ícone de cada uma.
    const itens = o.contas
      ? (): ItemDeEscolha[] =>
          P.itensDeContas ? P.itensDeContas(typeof contasAtivas === "function" ? contasAtivas() : []) : []
      : (): ItemDeEscolha[] =>
          (o.ler ? o.ler() : [])
            .filter((g) => g.ativo)
            .map((g) => {
              const subs = (g.subgrupos || []).filter((x) => x.ativo);
              return {
                id: g.id,
                nome: o.sigla + " - " + g.nome,
                detalhe: subs.length === 1 ? "1 subgrupo" : subs.length + " subgrupos",
                sigla: o.sigla,
                cor: o.cor,
                filhos: subs.map((x) => ({
                  id: g.id + "|" + x.id,
                  nome: x.nome,
                  detalhe: o.sigla + " - " + g.nome,
                  sigla: o.sigla,
                  cor: o.cor,
                })),
              };
            });
    const linha = U.escolhaNaLinha({
      rotulo: o.sigla + " - " + o.titulo,
      itens,
      textoVazio: "Selecione",
      vazio: o.contas ? "Nenhuma conta cadastrada." : "Nenhum grupo cadastrado.",
      rotuloBusca: o.contas ? "Buscar conta" : "Buscar grupo ou subgrupo",
    });
    P.seloDoMenu(linha, o.sinal, o.cor);
    return linha;
  });
  return P.quadro("Grupos", ...linhas);
}

/* Conferência em vídeo (Rodrigo, 19/12/2026): a linha "Filmar produto" no desenho do "Retorno (-)" (a peça quadroDeLista: Expandir e + Adicionar). Cada +
   abre a câmera em vídeo (ou a escolha do arquivo) e soma um vídeo; a pessoa vai anexando vários, um depois do outro. Com vídeos, o nome vira a contagem
   e abre e recolhe a lista; cada vídeo tem a lixeira. No modelo os vídeos ficam só na tela (nada é gravado). */
export const DESENHO_RELOGIO = '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'; // o reloginho do campo de hora (Horários do Agendar)
const DESENHO_VIDEO =
  '<path d="m16 13 5.2 3.5a.5.5 0 0 0 .8-.4V7.9a.5.5 0 0 0-.8-.4L16 11"/><rect x="2" y="6" width="14" height="12" rx="2"/>';
const DESENHO_CAMERA_MAIS = DESENHO_VIDEO + '<path d="M9 9.2v5.6M6.2 12h5.6"/>'; // a mesma câmera, com um + dentro: só no botão Adicionar (Rodrigo, 19/12/2026)
export function conferenciaEmVideo(P: PadraoDoFormulario, repintar: () => void) {
  const arquivo = el("input");
  arquivo.type = "file";
  arquivo.accept = "video/*";
  arquivo.setAttribute("capture", "environment");
  arquivo.multiple = true;
  arquivo.hidden = true;
  const tamanho = (b: number) =>
    b >= 1048576 ? (b / 1048576).toFixed(1).replace(".", ",") + " MB" : Math.max(1, Math.round(b / 1024)) + " KB";
  const lista = quadroDeLista<File>(P, repintar, {
    titulo: "Conferência",
    rotulo: "Filmar produto",
    ariaAdicionar: "Adicionar vídeo da conferência",
    iconeBotao: DESENHO_CAMERA_MAIS,
    singular: "Vídeo da conferência",
    plural: "Vídeos da conferência",
    desenho: DESENHO_VIDEO,
    nomeDoItem: (k) => "Vídeo " + (k + 1),
    textoDoItem: (v) => v.name + " · " + tamanho(v.size),
    aoAdicionar: () => arquivo.click(),
  });
  arquivo.addEventListener("change", () => {
    lista.adicionar(...(arquivo.files ? [...arquivo.files] : []));
    arquivo.value = "";
  });
  lista.quadro.append(arquivo);
  return lista.quadro;
}

/* Discriminação da conferência (Rodrigo, 19/12/2026): a MESMA peça dos itens da Lançar Mercadoria (lancamentos/itens-da-nota.js), com as mesmas regras:
   Adicionar item abre os campos (produto, grupo, quantidade, valor unitário, total, desconto ou acréscimo do item) e, embaixo, o desconto ou acréscimo da
   nota, em R$ e em %, para todos os itens ou só para os escolhidos. No modelo o estado fica só na tela (nada é gravado). */
export function discriminacaoDaConferencia(P: PadraoDoFormulario, repintar: () => void): HTMLElement[] {
  const IT = janela().CicluzItensDaNota;
  const X = T();
  if (!IT || !X) return [];
  const ICONE = X.pecas.ICONE;
  const estado: EstadoDosItens = {
    notaAjuste: "",
    notaValor: "",
    notaTodos: "",
    notaItens: new Set(),
    discriminar: true,
    itens: [],
    descontoTipo: "",
    descontoValor: "",
    linhaComErro: null,
  };
  const itensBox = el("div", "compras-etapa lancamento-lista");
  const avisoSoma = el("p", "profiles-error");
  avisoSoma.setAttribute("role", "status");
  const totaisLinha: HTMLInputElement[] = [];
  let bloco: BlocoDosItens | null = null;
  const previa = (): PreviaDosItens => {
    const c = estado.itens.length ? IT.calcular(estado) : null;
    const desconto = c ? c.descontoGeralCentavos : 0;
    return {
      total: c ? Math.max(0, c.totalItensCentavos - desconto) : 0,
      desconto,
      juros: 0,
      linhas: c ? c.itens.map((i) => i.valorTotalCentavos) : [],
      diferenca: 0,
    };
  };
  const recalcular = () => {
    const p = previa();
    totaisLinha.forEach((no, i) => {
      no.value = IT.reais(p.linhas[i] || 0);
    });
    if (bloco) bloco.recalculado(p);
  };
  const chave = P.chave("Discriminar conferência", true, ["Sim", "Não"], (sim) => {
    estado.discriminar = sim;
    bloco?.desenhar();
  });
  const quadro = P.quadro("Discriminação da conferência", chave);
  bloco = IT.criar({
    estado,
    P,
    ICONE,
    repintar,
    recalcular,
    previa,
    totaisLinha,
    itensBox,
    avisoSoma,
    cadastros: { grupos: [] },
    comAtual: (lista) => lista,
    redesenhar: () => bloco?.desenhar(),
    textos: { itens: "Itens da conferência", totalNota: "Total da conferência", vazio: "Nenhum item na conferência." },
  });
  bloco.definirQuadro(quadro, chave);
  bloco.desenhar();
  return [quadro, itensBox];
}

/** O estado da peça dos itens (lancamentos/itens-da-nota.js): o que ela lê e muda. */
export type EstadoDosItens = {
  notaAjuste: string;
  notaValor: string;
  notaTodos: string;
  notaItens: Set<number>;
  discriminar: boolean;
  itens: unknown[];
  descontoTipo: string;
  descontoValor: string;
  linhaComErro: number | null;
};
export type PreviaDosItens = {
  total: number;
  desconto: number;
  juros: number;
  linhas: number[];
  diferenca: number;
};
export type BlocoDosItens = {
  desenhar(): void;
  erroNota(): string;
  recalculado(p: PreviaDosItens): void;
  aberto(): number | null;
  definirQuadro(quadro: HTMLElement, chave: HTMLElement): void;
};
