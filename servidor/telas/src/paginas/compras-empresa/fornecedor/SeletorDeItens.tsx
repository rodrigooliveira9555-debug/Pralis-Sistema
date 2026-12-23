import { JanelaDeEscolha } from "@cicluz/pecas-contrato";
import { useState } from "react";
import type { NoDaArvore } from "./arvores";

// Botão que abre a escolha de vários itens (era U.seletorDeItens e U.seletorArvore do Compras). A janela é a de cada lugar (pecas.tsx).
export function SeletorDeItens(p: {
  botao: string;
  rotulo: string;
  titulo: string;
  nos: () => NoDaArvore[];
  marcados: readonly string[];
  aoConfirmar: (ids: string[]) => void;
  vazio: string;
  classe?: string;
}) {
  const [aberto, setAberto] = useState(false);
  return (
    <>
      <button type="button" className={p.classe ?? "botao"} aria-label={p.rotulo} onClick={() => setAberto(true)}>
        {p.botao}
      </button>
      {aberto ? <JanelaDeEscolha {...p} aoFechar={() => setAberto(false)} /> : null}
    </>
  );
}
