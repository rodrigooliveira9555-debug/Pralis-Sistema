import { useReducer } from "react";
import { createRoot, type Root } from "react-dom/client";
import { flushSync } from "react-dom";
import { Nota, Secao } from "../../vendas-pdv/VendasTela.tsx";
import { criarTela, type TelaDoCaixa } from "../moldura.tsx";
import { Corpo, FaixaDemo } from "../pecas.tsx";
import { caixa, registrar } from "../ponte.ts";
import { Decisao } from "./Decisao.tsx";
import { DetalheGerencia, Dossie } from "./Dossie.tsx";
import { caixasDaLista, Lista } from "./Lista.tsx";
import { ctx, fechados, linhas, reiniciarTela, veTudo } from "./regras.ts";

// VND - Fechamentos de Caixa (Entradas › Relatórios; cartão "caixa:fechamentos"): a fila de conferência da Tesouraria e o histórico de
// caixas. Acesso: Tesoureiro (vê e decide), Financeiro (consulta), Gerente (histórico e detalhe sem contagem); Operador não entra.
// Antes: dist/caixa/fechamentos.js, fechamentos-lista.js, fechamentos-dossie.js e fechamentos-decisao.js (migração de 22/12/2026).

const TITULO = "VND - Fechamentos de Caixa";

function Conteudo({ atualizar }: { atualizar: () => void }) {
  const C = caixa();
  if (!C.pode("fechamentos"))
    return (
      <Secao titulo="Sem permissão">
        <Corpo>
          <Nota texto="Os fechamentos de caixa são da Tesouraria, do Financeiro (consulta) e da Gerência (histórico). O Operador não tem este acesso. Troque o “Ver como”." />
        </Corpo>
      </Secao>
    );
  const tudo = veTudo();
  const sel = ctx.selecionado;
  const l = sel ? (tudo ? linhas() : fechados()).find((x) => x.id === sel) : undefined;
  return (
    <>
      <Lista atualizar={atualizar} />
      {l && tudo ? <DetalheGerencia l={l} /> : null}
      {l && !tudo ? (
        <>
          <Dossie h={l} />
          <Decisao h={l} atualizar={atualizar} />
        </>
      ) : null}
      {!sel && caixasDaLista().length ? (
        <Nota
          texto={
            tudo
              ? "Selecione um caixa na lista para ver o detalhe."
              : "Selecione um caixa na lista para ver o dossiê" + (C.pode("conferir") ? " e decidir." : ".")
          }
        />
      ) : null}
    </>
  );
}

function Fechamentos() {
  const [, atualizar] = useReducer((n: number) => n + 1, 0);
  return (
    <>
      <FaixaDemo
        texto="Demonstração: dados fictícios, nada é gravado. A Tesouraria decide; o Financeiro consulta; a Gerência vê o histórico sem a contagem. Mude o “Ver como”."
        perfis={["operador", "gerente", "tesoureiro", "financeiro"]}
        aoMudar={atualizar}
      />
      <div className="caixa-corpo">
        <Conteudo atualizar={atualizar} />
      </div>
    </>
  );
}

export function montarFechamentosDeCaixa() {
  let tela: TelaDoCaixa | null = null;
  let raiz: Root | null = null;
  let abertura = 0;
  // Cada abertura desenha de novo (o caixa pode ter mudado nas outras telas); a aba, o filtro e o caixa escolhido continuam em regras.ts.
  const montar = () => {
    abertura += 1;
    flushSync(() => raiz!.render(<Fechamentos key={abertura} />));
  };
  registrar("fechamentos", () => {
    if (!tela) {
      tela = criarTela({
        id: "caixa-fechamentos",
        titulo: TITULO,
        caminho: "Entradas · Vendas / Faturamento / Relatórios / " + TITULO,
      });
      raiz = createRoot(tela.body);
    }
    tela.ativar();
    montar();
  });
  caixa().aoReiniciar(() => {
    reiniciarTela();
    if (tela) montar();
  });
}
