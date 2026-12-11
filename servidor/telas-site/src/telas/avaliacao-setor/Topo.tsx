import { LinhaLista, ValorResumo } from "../../componentes/LinhaLista.tsx";
import { SecaoLista } from "../../componentes/SecaoLista.tsx";
import { site } from "../../site/globais.ts";
import { dataBR } from "../../site/formato.ts";
import type { ResumoAvaliacao } from "./painel.ts";

// Topo da Avaliação do setor (pedido do Marco, 10/12/2026): o passo a passo e, para quem confirma, o resumo em números, como no
// DES - PGR / Riscos e no Quadro de Lotação.

const plural = (n: number, um: string, varios: string) => n + " " + (n === 1 ? um : varios);

export function ComoFunciona({
  aberto,
  aoAlternar,
  decide,
}: {
  aberto: boolean;
  aoAlternar: () => void;
  /** Quem confirma (DP ou gerente) vê o atalho do Patrimônio. */
  decide: boolean;
}) {
  return (
    <SecaoLista
      titulo="Como funciona"
      corpoId="avaliacao-como-funciona"
      escondido={!aberto}
      acao={
        <button
          className="btn secondary"
          type="button"
          aria-expanded={aberto}
          aria-controls="avaliacao-como-funciona"
          onClick={aoAlternar}
        >
          {aberto ? "Esconder o passo a passo" : "Ver o passo a passo"}
        </button>
      }
    >
      <LinhaLista
        icone="setor"
        titulo="1. Avalie o setor"
        texto="Escolha o setor e marque cada bem: funciona, funciona parcialmente, não funciona ou está faltando. Aponte também os insumos, embalagens e materiais que faltam."
      />
      <LinhaLista
        icone="lista"
        titulo="2. O DP ou o gerente confirma"
        texto="Equipamento parado ou parcial abre a manutenção com prazo no Patrimônio; bem faltando vira aquisição com prazo; insumo abre o pedido urgente de Compras. Ou descarta a pendência, com o motivo. Nada é pedido nem aberto sozinho."
      />
      <LinhaLista
        icone="calendario"
        titulo="3. Acompanhe os prazos"
        texto="Em andamento mostra cada manutenção e aquisição com o prazo; a vencida fica em vermelho. Quando o conserto acabar, a manutenção é marcada como feita no histórico do bem, no Patrimônio."
        direita={
          decide ? (
            <button
              className="btn secondary"
              type="button"
              onClick={() => site().CicluzComprasUI?.abrirTelaNova("/novo/patrimonios")}
            >
              Abrir RET - Patrimônios
            </button>
          ) : undefined
        }
      />
    </SecaoLista>
  );
}

/** Resumo para quem confirma (DP ou gerente): o âmbar marca o que pede atenção. */
export function Resumo({ r }: { r: ResumoAvaliacao }) {
  const bens = r.parcial + r.parado + r.faltando;
  return (
    <SecaoLista titulo="Resumo">
      <LinhaLista
        icone="alerta"
        titulo="Pendências para confirmar"
        texto={
          r.pendentes
            ? r.insumos
              ? plural(r.insumos, "é insumo, que espera", "são insumos, que esperam") + " o pedido urgente."
              : "Equipamentos e bens apontados esperando o DP ou o gerente."
            : "Nada esperando confirmação."
        }
        direita={<ValorResumo valor={r.pendentes} alerta={r.pendentes > 0} />}
      />
      <LinhaLista
        icone="setor"
        titulo="Bens com problema em aberto"
        texto={
          bens
            ? "Funciona parcialmente " + r.parcial + " · Não funciona " + r.parado + " · Está faltando " + r.faltando
            : "Nenhum bem apontado com problema em aberto."
        }
        direita={<ValorResumo valor={bens} />}
      />
      <LinhaLista
        icone="calendario"
        titulo="Manutenções abertas"
        texto={
          r.proximoPrazo
            ? "Próximo prazo (manutenção ou aquisição): " + dataBR(r.proximoPrazo) + "."
            : "Nenhum prazo aberto pela frente."
        }
        direita={<ValorResumo valor={r.manutencoes} />}
      />
      <LinhaLista
        icone="carrinho"
        titulo="Aquisições em andamento"
        texto="Bens faltando com a compra confirmada e o prazo."
        direita={<ValorResumo valor={r.aquisicoes} />}
      />
      <LinhaLista
        icone="alerta"
        titulo="Prazos vencidos"
        texto={r.vencidas ? "Manutenção ou aquisição que passou do prazo e segue aberta." : "Nenhum prazo vencido."}
        direita={<ValorResumo valor={r.vencidas} alerta={r.vencidas > 0} />}
      />
    </SecaoLista>
  );
}
