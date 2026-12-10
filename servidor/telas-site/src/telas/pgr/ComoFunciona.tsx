import type { ReactNode } from "react";
import { site } from "../../site/globais.ts";
import { SecaoLista } from "../../componentes/SecaoLista.tsx";
import type { ControlePgr } from "./controle.ts";
import * as R from "./regras.ts";

// Topo do DES - PGR / Riscos (pedido do Marco, 10/12/2026: "mostra como funciona tudo"): o passo a passo do PGR até a compra e o
// resumo em números. Mesmas peças do Quadro de Lotação (seção, linha da lista, âmbar para o que pede atenção), sem visual novo.

const ICONES = {
  frasco: "M9 3h6M10 3v6L4.5 18.5A1.7 1.7 0 0 0 6 21h12a1.7 1.7 0 0 0 1.5-2.5L14 9V3M7 15h10",
  pessoa: "M12 4a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7zM5 20v-1a7 7 0 0 1 14 0v1",
  produto: "M4 8l8-4 8 4v9l-8 4-8-4zM4 8l8 4 8-4M12 12v9",
  carrinho: "M3 4h2l2.4 11h10.2L20 8H6.2M9 20h.01M17 20h.01",
  alerta: "M12 4 2.5 20h19zM12 10v4M12 17h.01",
  lista: "M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01",
} as const;

const Icone = ({ nome }: { nome: keyof typeof ICONES }) => (
  <span className="compras-linha-icone">
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d={ICONES[nome]} />
    </svg>
  </span>
);

/** Linha da lista do site: ícone, título, explicação e, à direita, o valor ou o botão. */
const Linha = ({
  icone,
  titulo,
  texto,
  direita,
}: {
  icone: keyof typeof ICONES;
  titulo: string;
  texto: string;
  direita?: ReactNode;
}) => (
  <div className="compras-linha">
    <Icone nome={icone} />
    <span className="compras-linha-texto">
      <b>{titulo}</b>
      <small>{texto}</small>
    </span>
    {direita ? <span className="compras-linha-direita">{direita}</span> : null}
  </div>
);

/** Abre o MER - Produtos (a ficha de cada produto tem o bloco do saneante: Anvisa, FDS e componentes). */
export const abrirProdutos = () => site().CicluzCompras?.abrir("produtos");
/** Abre a ficha do produto direto na etapa de Produção, onde fica o bloco do saneante. */
export const abrirProduto = (id: string) =>
  site().CicluzComprasUI?.abrirTelaNova("/novo/produtos/" + encodeURIComponent(id) + "?etapa=1");

export function ComoFunciona({ ctl, aberto, componentes }: { ctl: ControlePgr; aberto: boolean; componentes: number }) {
  return (
    <SecaoLista
      titulo="Como funciona"
      corpoId="pgr-como-funciona"
      escondido={!aberto}
      acao={
        <button
          className="btn secondary"
          type="button"
          aria-expanded={aberto}
          aria-controls="pgr-como-funciona"
          onClick={() => ctl.mudar({ comoFunciona: !aberto })}
        >
          {aberto ? "Esconder" : "Ver passo a passo"}
        </button>
      }
    >
        <Linha
          icone="frasco"
          titulo="1. Cadastre os componentes químicos"
          texto={
            "Em Componentes químicos, no fim desta tela. Marque como restrito o que o PGR diz que a empresa não usa, " +
            "sempre com o motivo (ex.: NR-15, anexo 11)." +
            (componentes ? "" : " Ainda não há nenhum.")
          }
        />
        <Linha
          icone="pessoa"
          titulo="2. Cadastre os riscos de cada cargo"
          texto={
            "O tipo (físico, químico, biológico, ergonômico, acidente ou psicossocial), o perigo, o nível, as medidas " +
            "de prevenção e o EPI. A Ficha de Cargos mostra estes riscos e os imprime."
          }
        />
        <Linha
          icone="produto"
          titulo="3. Marque os produtos de limpeza"
          texto={
            'No MER - Produtos, etapa Produção: ligue "É produto de limpeza (saneante)?" e preencha o nº da Anvisa, ' +
            "a FDS e os componentes."
          }
          direita={
            <button className="btn secondary" type="button" onClick={abrirProdutos}>
              Abrir MER - Produtos
            </button>
          }
        />
        <Linha
          icone="carrinho"
          titulo="4. A compra avisa"
          texto={
            "O MER - Pedido de Compra e o Pedido urgente mostram um aviso em âmbar quando o produto tem componente " +
            "restrito, com o nome e o motivo. O pedido não é bloqueado."
          }
        />
    </SecaoLista>
  );
}

/** Resumo em números (como o Resumo do Quadro de Lotação): o âmbar marca o que pede atenção. */
export function Resumo({ r }: { r: R.ResumoDoPgr }) {
  const valor = (v: string | number, alerta: boolean) => (
    <b className={alerta ? "compras-alerta-texto" : undefined}>{String(v)}</b>
  );
  const niveis = r.porNivel.map((n) => n.rotulo + " " + n.total).join(" · ");
  return (
    <SecaoLista titulo="Resumo">
        <Linha
          icone="pessoa"
          titulo="Cargos com risco cadastrado"
          texto={"De " + r.cargos + (r.cargos === 1 ? " cargo ativo" : " cargos ativos") + " em DES - Cargos C/Salários."}
          direita={valor(r.cargosComRisco + " de " + r.cargos, false)}
        />
        <Linha
          icone="alerta"
          titulo="Cargos sem risco"
          texto={
            r.semRisco.length
              ? R.algunsNomes(r.semRisco.map((c) => c.nome))
              : "Todos os cargos ativos têm risco cadastrado."
          }
          direita={valor(r.semRisco.length, r.semRisco.length > 0)}
        />
        <Linha icone="lista" titulo="Riscos cadastrados" texto={niveis} direita={valor(r.riscos, false)} />
        <Linha
          icone="frasco"
          titulo="Componentes restritos"
          texto={"De " + r.componentes + (r.componentes === 1 ? " componente ativo." : " componentes ativos.")}
          direita={valor(r.restritos, false)}
        />
        <Linha
          icone="carrinho"
          titulo="Produtos com aviso na compra"
          texto="Produtos de limpeza que têm componente restrito na composição."
          direita={valor(r.produtosComAlerta, r.produtosComAlerta > 0)}
        />
    </SecaoLista>
  );
}
