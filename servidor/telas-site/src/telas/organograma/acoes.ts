import type { No } from "./arvore.ts";
import type { Leitura } from "./dados.ts";
import { editarHorario } from "./janela-horario.ts";
import { editarPosto } from "./janela-posto.ts";
import {
  editarLugar,
  escondidosEm,
  moverCargoDaArea,
  mostrarEscondidos,
  novoLugar,
} from "./lugares.ts";
import { nomeNivel, recebeVinculo } from "./site.ts";
import {
  tirarBem,
  tirarPessoa,
  tirarProduto,
  vincularBens,
  vincularPessoa,
  vincularProdutos,
} from "./vinculos.ts";

/** O que dá para fazer com o bloco selecionado: com desenho é um botão redondo; sem ele, um botão com o texto. */
export type Acao = { rotulo: string; fazer: () => void; desenho?: string; editar?: boolean };

const LAPIS = '<path d="M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4"/>';
const TIRAR = '<path d="M5 12h14"/>';
const OLHO = '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>';
const editar = (rotulo: string, fazer: () => void): Acao => ({ rotulo, fazer, desenho: LAPIS, editar: true });
const tirar = (nome: string, fazer: () => void): Acao[] => [
  { rotulo: "Tirar " + nome + " deste lugar", fazer, desenho: TIRAR },
];

/** Lugares do cadastro que estão fora do organograma, abaixo de paiId: "Mostrar …" traz de volta. */
function mostrar(paiId: string | null, d: Leitura): Acao[] {
  const fora = escondidosEm(paiId, d);
  if (!fora.length) return [];
  const nivel = paiId ? (d.porId.get(paiId)?.nivel ?? 0) + 1 : 1;
  const quais =
    fora.length === 1
      ? nomeNivel(nivel).toLowerCase() + " escondid" + (nivel === 1 ? "a" : "o")
      : fora.length + " escondidos";
  return [{ rotulo: "Mostrar " + quais, fazer: () => mostrarEscondidos(fora, nivel), desenho: OLHO }];
}

export function acoesDe(n: No, d: Leitura): Acao[] {
  if (n.tipo === "loja") return mostrar(null, d);
  const l = n.lugar;
  const cargo: Acao = { rotulo: "Vincular cargo", fazer: () => editarPosto(l, null) };
  const bens: Acao = { rotulo: "Vincular patrimônio", fazer: () => vincularBens(l, d) };
  const produtos: Acao = { rotulo: "Vincular produto", fazer: () => vincularProdutos(l, d) };
  switch (n.tipo) {
    case "lugar":
      return [
        editar("Editar " + nomeNivel(l.nivel).toLowerCase(), () => editarLugar(l)),
        ...(l.nivel < 4 ? mostrar(l.id, d) : []),
        ...(recebeVinculo(l) ? [cargo, bens, produtos] : []),
      ];
    case "grupo":
      return { cargos: [cargo], patrimonio: [bens], produtos: [produtos], mover: [] }[n.qual];
    case "posto":
      return [
        editar("Editar cargo", () => editarPosto(l, n.posto)),
        { rotulo: "Vincular pessoa", fazer: () => vincularPessoa(l, n.posto, d) },
      ];
    case "horario":
      return [
        editar("Editar horário", () => editarHorario(n.horario)),
        { rotulo: "Vincular pessoa", fazer: () => vincularPessoa(l, n.posto, d) },
      ];
    case "falta":
      return [editar("Editar cargo", () => editarPosto(l, n.posto))];
    case "vaga":
      return [{ rotulo: "Vincular pessoa", fazer: () => vincularPessoa(l, n.posto, d) }];
    case "pessoa":
      return tirar(n.nome, () => tirarPessoa(l, n.pessoa));
    case "bem":
      return tirar(n.nome, () => tirarBem(l, n.bem));
    case "produto":
      return tirar(n.nome, () => tirarProduto(l, n.produto));
    case "mover":
      return [{ rotulo: "Mover para um setor", fazer: () => moverCargoDaArea(l, n.cargoId, d) }];
  }
}

/** Criar um lugar pelo "+" da borda do bloco: ao lado (mesmo nível, mesmo pai) ou dentro dele. */
export function criarDentro(n: No): Acao | null {
  if (n.tipo === "loja") return { rotulo: "Nova área", fazer: () => novoLugar(null) };
  if (n.tipo !== "lugar" || n.lugar.nivel >= 4) return null;
  return {
    rotulo: "Novo " + nomeNivel(n.lugar.nivel + 1).toLowerCase() + " dentro de " + n.nome,
    fazer: () => novoLugar(n.lugar),
  };
}
export function criarAoLado(n: No, d: Leitura): Acao | null {
  if (n.tipo !== "lugar") return null;
  const { nivel, paiId } = n.lugar;
  return {
    rotulo: (nivel === 1 ? "Nova área" : "Novo " + nomeNivel(nivel).toLowerCase()) + " ao lado de " + n.nome,
    fazer: () => novoLugar(paiId ? d.porId.get(paiId) : null),
  };
}
