import { Fragment, useSyncExternalStore, type ReactNode } from "react";
import { createRoot } from "react-dom/client";

// Janelas abertas por função, de qualquer tela (também das antigas, em cima de outra janela): abrirJanela((fechar) => <Janela … />).
// Têm raiz React própria: a janela continua aberta mesmo que a tela que a chamou se redesenhe ou troque de lista ao gravar.

type Aberta = { id: number; no: ReactNode };
let abertas: Aberta[] = [];
let ultima = 0;
let raiz: ReturnType<typeof createRoot> | null = null;
const ouvintes = new Set<() => void>();
const trocar = (novas: Aberta[]) => {
  abertas = novas;
  for (const f of ouvintes) f();
};
const assinar = (f: () => void) => {
  ouvintes.add(f);
  return () => ouvintes.delete(f);
};
const Todas = () => useSyncExternalStore(assinar, () => abertas).map((j) => <Fragment key={j.id}>{j.no}</Fragment>);

export function abrirJanela(desenhar: (fechar: () => void) => ReactNode) {
  if (!raiz) {
    raiz = createRoot(document.createElement("div"));
    raiz.render(<Todas />);
  }
  const id = ++ultima;
  trocar([...abertas, { id, no: desenhar(() => trocar(abertas.filter((j) => j.id !== id))) }]);
}
