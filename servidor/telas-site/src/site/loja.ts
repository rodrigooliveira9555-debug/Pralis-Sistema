import { useSyncExternalStore } from "react";

// Estado pequeno compartilhado por mais de uma raiz React da mesma tela (ex.: a tela e o formulário que o site leva para a janela de
// edição, que precisa de raiz própria porque sai de dentro do corpo da tela). Quem muda chama mudar(); quem desenha usa useLoja().

export type Loja<T> = { ler(): T; mudar(parcial: Partial<T>): void; assinar(f: () => void): () => void };

export function criarLoja<T extends object>(inicial: T): Loja<T> {
  let estado = inicial;
  const ouvintes = new Set<() => void>();
  return {
    ler: () => estado,
    mudar(parcial) {
      estado = { ...estado, ...parcial };
      for (const f of ouvintes) f();
    },
    assinar(f) {
      ouvintes.add(f);
      return () => ouvintes.delete(f);
    },
  };
}

export const useLoja = <T extends object>(loja: Loja<T>) => useSyncExternalStore(loja.assinar, loja.ler);
