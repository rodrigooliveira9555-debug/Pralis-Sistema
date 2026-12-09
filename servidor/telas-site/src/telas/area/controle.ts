import { criarLoja } from "../../site/loja.ts";
import * as R from "./regras.ts";
import type { Lugar, PecasDaArea } from "./site.ts";

// Estado e ações da DES - Área / Setor. A árvore é a viva do site (CicluzLocationTree.arvore): a tela muda os próprios objetos,
// como o antigo, e grava tudo de uma vez. Cada mudança redesenha a árvore inteira (a geração troca), como o render() antigo.

export type EstadoArea = { geracao: number; busca: string; abertos: Set<string> };

export function criarControle(p: PecasDaArea) {
  const { L, preservacao } = p;
  const loja = criarLoja<EstadoArea>({ geracao: 0, busca: "", abertos: new Set() });
  const redesenhar = () => loja.mudar({ geracao: loja.ler().geracao + 1 });
  const gravar = () => {
    if (L.gravar()) return true;
    alert("Não foi possível salvar neste navegador.");
    return false;
  };
  const abrirNo = (id: string) => loja.ler().abertos.add(id);

  return {
    loja,
    L,
    /** Cada abertura começa tudo recolhido e sem busca. */
    reiniciar: () => loja.mudar({ geracao: loja.ler().geracao + 1, busca: "", abertos: new Set() }),
    buscar: (texto: string) => loja.mudar({ busca: texto.trim(), geracao: loja.ler().geracao + 1 }),
    alternar(id: string) {
      const a = loja.ler().abertos;
      if (a.has(id)) a.delete(id);
      else a.add(id);
      redesenhar();
    },
    expandirTudo(abrir: boolean) {
      const a = loja.ler().abertos;
      a.clear();
      if (abrir) {
        const andar = (lista: Lugar[]) => lista.forEach((n) => (a.add(n.id), andar(n.children || [])));
        andar(L.arvore());
      }
      redesenhar();
    },
    ordenarAZ() {
      R.ordenarAZ(L.arvore());
      gravar();
      redesenhar();
    },
    moverComTeclado(lista: Lugar[], lugar: Lugar, passo: -1 | 1) {
      if (!R.moverUm(lista, lugar, passo)) return;
      gravar();
      redesenhar();
    },
    /** Depois de arrastar a tela já está na ordem nova: só grava (como o antigo, sem redesenhar). */
    aposArrastar(lista: Lugar[], ids: string[]) {
      R.ordenarPelosIds(lista, ids);
      gravar();
    },
    novaArea: () => L.editarLugar({ aoSalvar: redesenhar }),
    novoAbaixo: (lugar: Lugar) =>
      L.editarLugar({
        paiId: lugar.id,
        aoSalvar: () => {
          abrirNo(lugar.id);
          redesenhar();
        },
      }),
    editar: (lugar: Lugar) => L.editarLugar({ id: lugar.id, aoSalvar: redesenhar }),
    historico: () => preservacao.history(L.transferencias()),
    /** Excluir leva o que está abaixo para outro lugar do mesmo nível e guarda a transferência no histórico. */
    excluir(lista: Lugar[], lugar: Lugar, nivel: number) {
      preservacao.choose({
        name: lugar.name,
        candidates: R.destinosDaExclusao(L.arvore(), lugar, nivel),
        onCommit: (destino) => {
          const antes = structuredClone(L.arvore());
          const historicoAntes = structuredClone(L.transferencias());
          const registro = preservacao.record(lugar, destino.node, { level: nivel });
          destino.node.children.push(...(lugar.children || []));
          lista.splice(lista.indexOf(lugar), 1);
          L.transferencias().push(registro);
          if (!gravar()) {
            // A tela volta a desenhar a árvore restaurada (o antigo seguia com os objetos de antes da falha).
            L.restaurar(antes, historicoAntes);
            redesenhar();
            return false;
          }
          abrirNo(destino.node.id);
          redesenhar();
          return true;
        },
      });
    },
  };
}
export type ControleArea = ReturnType<typeof criarControle>;
