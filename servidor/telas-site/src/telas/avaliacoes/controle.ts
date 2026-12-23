import { flushSync } from "react-dom";
import { criarLoja } from "../../site/loja.ts";
import type { Contexto, Resposta } from "./regras.ts";

// Por onde a pessoa passou: uma pilha de passos, como a da tela antiga. Voltar refaz o passo anterior do zero (a chave muda a cada
// passo), por isso as escolhas e os critérios voltam em branco.

export type Passo =
  | { tela: "inicio" | "individual" | "equipe" | "produto" | "ambiente" | "servico" | "geral" | "salvas" }
  | { tela: "criterios"; contexto: Contexto }
  | { tela: "resultado"; contexto: Contexto; respostas: Resposta[] }
  | { tela: "detalhe"; id: string };
export type Navegacao = ReturnType<typeof criarNavegacao>;

/** desenhou: depois de cada passo (o site acerta o cabeçalho); sair: Voltar no primeiro passo. */
export function criarNavegacao(desenhou: () => void, sair: () => void) {
  let pilha: Passo[] = [];
  const loja = criarLoja<{ chave: number; passo: Passo | null }>({ chave: 0, passo: null });
  function ir(passo: Passo) {
    pilha.push(passo);
    flushSync(() => loja.mudar({ chave: loja.ler().chave + 1, passo }));
    desenhou();
  }
  return {
    loja,
    ir,
    voltar() {
      const anterior = pilha.at(-2);
      if (!anterior) return sair();
      pilha = pilha.slice(0, -2);
      ir(anterior);
    },
    /** Esquece o caminho e recomeça neste passo. */
    recomecar(passo: Passo) {
      pilha = [];
      ir(passo);
    },
  };
}
