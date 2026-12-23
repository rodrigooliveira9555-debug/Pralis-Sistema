import { quebrar } from "@cicluz/shared/agenda/mapa-layout.ts";
import type { Produto } from "../../base/compras/tipos.ts";
import { nomePagamento } from "./clt.ts";
import { horarioPorId, pessoasDoPosto, vagasDoPosto, type Leitura } from "./dados.ts";
import type { HorarioDoCadastro } from "./horario-regras.ts";
import {
  desenhoDoCargo,
  ICONE_CARGO,
  nomeDoCargo,
  nomeDoProduto,
  nomeNivel,
  recebeVinculo,
  type Bem,
  type Colaborador,
  type Lugar,
  type Posto,
} from "./site.ts";

// A árvore do desenho: Loja › lugares; no lugar aberto, os grupos (Cargos, Patrimônio, Produtos) antes dos lugares de baixo; no cargo aberto,
// o horário e as pessoas. Cada bloco já sai medido (texto em até duas linhas).

type Medido = {
  id: string;
  nome: string;
  meta: string;
  linhas: string[];
  w: number;
  h: number;
  filhos: No[];
  /** O desenho do bloco; o lugar mostra a sigla. */
  icone?: string;
  /** Tem o que abrir. */
  temFilhos?: boolean;
};
export type Grupo = "cargos" | "patrimonio" | "produtos" | "mover";
export type No = Medido &
  (
    | { tipo: "loja" }
    | { tipo: "lugar"; lugar: Lugar }
    | { tipo: "grupo"; lugar: Lugar; qual: Grupo }
    | { tipo: "posto"; lugar: Lugar; posto: Posto }
    | { tipo: "horario"; lugar: Lugar; posto: Posto; horario: HorarioDoCadastro }
    | { tipo: "falta" | "vaga"; lugar: Lugar; posto: Posto }
    | { tipo: "pessoa"; lugar: Lugar; pessoa: Colaborador }
    | { tipo: "bem"; lugar: Lugar; bem: Bem }
    | { tipo: "produto"; lugar: Lugar; produto: Produto }
    | { tipo: "mover"; lugar: Lugar; cargoId: string }
  );
type SemMedida<T> = T extends No ? Omit<T, "linhas" | "w" | "h" | "filhos"> & { filhos?: No[] } : never;

export const ICONE_LOJA = '<path d="M3 21V9l9-5 9 5v12M9 21v-6h6v6"/>';
export const ICONE_BEM = '<path d="M3 8l9-5 9 5v8l-9 5-9-5z"/><path d="M3 8l9 5 9-5M12 13v8"/>';
export const ICONE_PRODUTO = '<path d="M6 7h12l-1 13H7z"/><path d="M9 7a3 3 0 0 1 6 0"/>';
export const ICONE_PESSOA = ICONE_CARGO;
const ICONE_RELOGIO = '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>';
const ICONE_FALTA = '<path d="M12 7v6M12 17h.01"/><circle cx="12" cy="12" r="9"/>';

/* ---------- Medidas ---------- */
const FONTE = "Montserrat, Arial, sans-serif";
const FONTE_META = "500 11px " + FONTE;
let tela2d: CanvasRenderingContext2D | null = null;
const medir = (fonte: string) => (texto: string) => {
  tela2d ??= document.createElement("canvas").getContext("2d");
  if (!tela2d) return texto.length * 7;
  tela2d.font = fonte;
  return tela2d.measureText(texto).width;
};
/** O resumo embaixo do nome, cortado para caber no bloco. */
export const metaCurta = (meta: string) => quebrar(meta, 186, medir(FONTE_META), 1)[0] ?? "";
function medido(n: SemMedida<No>): No {
  const raiz = n.tipo === "loja";
  const largura = medir((raiz ? "700 15px " : "600 13px ") + FONTE);
  const linhas = quebrar(n.nome, 170, largura, 2);
  const texto = Math.max(...linhas.map(largura), medir(FONTE_META)(n.meta), 30);
  return {
    filhos: [],
    ...n,
    linhas,
    w: Math.ceil(10 + 28 + 9 + Math.min(texto, 190) + 12),
    h: Math.max(raiz ? 50 : 44, 10 + linhas.length * 16 + 14 + 8),
  };
}

const contar = (n: number, um: string, varios: string) => n + " " + (n === 1 ? um : varios);

export function arvoreDoMapa(d: Leitura, abertos: ReadonlySet<string>): No {
  const visiveis = (paiId: string | null) => d.todos.filter((l) => l.paiId === paiId && !l.fora);
  const grupo = (lugar: Lugar, qual: Grupo, nome: string, icone: string, itens: No[]) => {
    const id = "g:" + lugar.id + ":" + qual;
    const aberto = abertos.has(id);
    return medido({
      id,
      tipo: "grupo",
      qual,
      lugar,
      icone,
      nome: nome + " (" + itens.length + ")",
      temFilhos: itens.length > 0,
      meta: aberto ? "Toque para fechar" : itens.length ? "Toque para ver" : "Nenhum ainda",
      filhos: aberto ? itens : [],
    });
  };
  const dentroDoPosto = (lugar: Lugar, posto: Posto, gente: Colaborador[]): No[] => {
    const h = horarioPorId(posto.horarioId);
    const comum = { lugar, posto };
    return [
      h
        ? medido({
            id: "h:" + posto.id,
            tipo: "horario",
            nome: h.nome,
            horario: h,
            icone: ICONE_RELOGIO,
            meta: "Horário / Escala",
            ...comum,
          })
        : medido({
            id: "f:" + posto.id,
            tipo: "falta",
            nome: "Sem horário / escala",
            icone: ICONE_FALTA,
            meta: "Toque em Editar cargo",
            ...comum,
          }),
      ...(gente.length
        ? gente.map((pessoa) =>
            medido({
              id: "u:" + posto.id + ":" + pessoa.id,
              tipo: "pessoa",
              nome: pessoa.name,
              pessoa,
              lugar,
              icone: ICONE_PESSOA,
              meta: "Colaborador",
            }),
          )
        : [
            medido({
              id: "v:" + posto.id,
              tipo: "vaga",
              nome: "Sem pessoa",
              icone: ICONE_PESSOA,
              meta: "Use Vincular pessoa",
              ...comum,
            }),
          ]),
    ];
  };
  const cargo = (lugar: Lugar, posto: Posto) => {
    const id = "p:" + posto.id;
    const gente = pessoasDoPosto(posto, d.pessoas);
    const pagamento = nomePagamento(posto);
    return medido({
      id,
      tipo: "posto",
      posto,
      lugar,
      nome: nomeDoCargo(posto.cargoId),
      icone: desenhoDoCargo(posto.cargoId),
      temFilhos: true,
      meta:
        (horarioPorId(posto.horarioId) ? "" : "Sem horário · ") +
        gente.length +
        " de " +
        contar(vagasDoPosto(posto), "vaga", "vagas") +
        (pagamento ? " · " + pagamento : ""),
      filhos: abertos.has(id) ? dentroDoPosto(lugar, posto, gente) : [],
    });
  };
  const gruposDe = (l: Lugar): No[] => {
    if (!recebeVinculo(l))
      return l.cargoIds.length
        ? [
            grupo(
              l,
              "mover",
              "Cargos a mover",
              ICONE_CARGO,
              l.cargoIds.map((cargoId) =>
                medido({
                  id: "a:" + l.id + ":" + cargoId,
                  tipo: "mover",
                  nome: nomeDoCargo(cargoId),
                  cargoId,
                  lugar: l,
                  icone: ICONE_CARGO,
                  meta: "Mover para um setor",
                }),
              ),
            ),
          ]
        : [];
    const bens = (d.bens.get(l.id) ?? []).map((bem) =>
      medido({
        id: "b:" + bem.id,
        tipo: "bem",
        nome: bem.nome || "Bem",
        bem,
        lugar: l,
        icone: ICONE_BEM,
        meta: bem.numeroPatrimonio ? "Patrimônio " + bem.numeroPatrimonio : "Patrimônio",
      }),
    );
    const produtos = (d.produtos.get(l.id) ?? []).map((produto) =>
      medido({
        id: "m:" + l.id + ":" + produto.id,
        tipo: "produto",
        nome: nomeDoProduto(produto),
        produto,
        lugar: l,
        icone: ICONE_PRODUTO,
        meta: produto.codigoInterno ? "Código " + produto.codigoInterno : "Produto",
      }),
    );
    return [
      grupo(
        l,
        "cargos",
        "Cargos",
        ICONE_CARGO,
        l.postos.map((p) => cargo(l, p)),
      ),
      grupo(l, "patrimonio", "Patrimônio", ICONE_BEM, bens),
      grupo(l, "produtos", "Produtos", ICONE_PRODUTO, produtos),
    ];
  };
  const doLugar = (l: Lugar): No => {
    const abaixo = visiveis(l.id);
    const resumo = [
      abaixo.length && l.nivel < 4
        ? contar(abaixo.length, nomeNivel(l.nivel + 1).toLowerCase(), l.nivel === 1 ? "setores" : "subsetores")
        : "",
      recebeVinculo(l) && l.postos.length ? contar(l.postos.length, "cargo", "cargos") : "",
    ].filter(Boolean);
    return medido({
      id: "l:" + l.id,
      tipo: "lugar",
      lugar: l,
      nome: l.nome,
      temFilhos: recebeVinculo(l) || l.cargoIds.length > 0,
      meta: [nomeNivel(l.nivel), ...resumo].join(" · "),
      filhos: [...(abertos.has("l:" + l.id) ? gruposDe(l) : []), ...abaixo.map(doLugar)],
    });
  };
  const areas = visiveis(null);
  return medido({
    id: "raiz",
    tipo: "loja",
    nome: "Loja",
    icone: ICONE_LOJA,
    meta: contar(areas.length, "área", "áreas"),
    filhos: areas.map(doLugar),
  });
}

/* ---------- Abrir e fechar, um nível por toque (Rodrigo, 29/11/2026) ---------- */
export const podeAbrir = (n: No) => n.tipo === "lugar" || n.tipo === "grupo" || n.tipo === "posto";
export type Direcao = "abrir" | "fechar";
/**
 * Cada toque abre mais um nível embaixo do bloco (lugares, grupos, cargos, até as pessoas); com tudo aberto, cada toque fecha um nível, de baixo
 * para cima, até ficar só o bloco, e recomeça. null: não há o que abrir.
 */
export function planoDoToque(
  no: No,
  abertos: ReadonlySet<string>,
  ultima: Direcao = "abrir",
): { direcao: Direcao; alvos: string[] } | null {
  const fechados: [string, number][] = [];
  const jaAbertos: [string, number][] = [];
  const ver = (n: No, nivel: number) => {
    if (podeAbrir(n) && n.temFilhos) (abertos.has(n.id) ? jaAbertos : fechados).push([n.id, nivel]);
    n.filhos.forEach((f) => ver(f, nivel + 1));
  };
  ver(no, 0);
  if (!fechados.length && !jaAbertos.length) return null;
  const direcao = !fechados.length ? "fechar" : !jaAbertos.length ? "abrir" : ultima;
  const lista = direcao === "abrir" ? fechados : jaAbertos;
  const niveis = lista.map((x) => x[1]);
  const nivel = direcao === "abrir" ? Math.min(...niveis) : Math.max(...niveis);
  return { direcao, alvos: lista.filter((x) => x[1] === nivel).map((x) => x[0]) };
}
