import { useReducer } from "react";
import { createRoot, type Root } from "react-dom/client";
import { flushSync } from "react-dom";
import { Nota, Secao } from "../../vendas-pdv/VendasTela.tsx";
import { criarTela, type TelaDoCaixa } from "../moldura.tsx";
import { Corpo, FaixaDemo, Situacao } from "../pecas.tsx";
import { abrir, caixa, registrar } from "../ponte.ts";
import {
  AlertasDeComandas,
  ComandasDoCaixa,
  EncerrarTurno,
  Mensagens,
  Pdv,
  Recebimentos,
  ResumoDaOperacao,
  Saidas,
  Sangrias,
} from "./Blocos.tsx";
import { caminhoDoGrupo } from "../grupo/posto.ts";

// VND - Turno do Caixa (etapa 2 do grupo de vendas, no Criar / Lançar de Entradas): o caixa já aberto, antes do fechamento. Tudo vem do
// estado único do motor, em centavos, fictício e só em memória. Contagem cega (R-232): o operador não vê o saldo.
// Antes: dist/caixa/turno.js e turno-dialogos.js (migração de 22/12/2026).

function SemCaixa() {
  return (
    <Secao titulo="Caixa ainda não aberto">
      <Corpo>
        <Nota texto="O turno só existe depois da abertura. Abra o caixa para acompanhar o resumo, a sangria, o PDV e as vendas." />
        <div className="caixa-acoes">
          <button className="btn" type="button" onClick={() => abrir("abertura")}>
            Ir para a Abertura do caixa
          </button>
        </div>
      </Corpo>
    </Secao>
  );
}

function VendasEncerradas() {
  const a = caixa().estado.abertura!;
  return (
    <Secao
      titulo={"Vendas encerradas · " + a.pdv + " · " + a.turno}
      acoes={<Situacao texto="Aguardando conferência" tom="atencao" />}
    >
      <Corpo>
        <Nota texto="O PDV parou de receber vendas e o caixa segue para a conferência final: gerente, contagem, folha, maquininha, lacre." />
        <div className="caixa-acoes">
          <button className="btn secondary" type="button" onClick={() => caixa().reiniciar()}>
            Recomeçar a demonstração
          </button>
          <button className="btn" type="button" onClick={() => abrir("fechamento")}>
            Ir para o Fechamento
          </button>
        </div>
      </Corpo>
    </Secao>
  );
}

function Conteudo({ atualizar }: { atualizar: () => void }) {
  const C = caixa();
  if (C.estado.status === "fechado") return <SemCaixa />;
  if (C.estado.status === "em_fechamento") return <VendasEncerradas />;
  const r = C.resumo()!;
  const comandas = C.alertasDeComandas()!;
  // Ordem (Washington, 01/12/2026): Controle do PDV, Comandas (e os alertas de todos os caixas, no Caixa 1), Resumo, Sangrias e Despesas;
  // os recebimentos pendentes no fim, logo antes de Encerrar turno: é o que resta resolver.
  return (
    <>
      <Mensagens atualizar={atualizar} />
      <Pdv atualizar={atualizar} />
      <ComandasDoCaixa info={comandas} />
      {C.caixaPrincipal() ? <AlertasDeComandas info={comandas} /> : null}
      <ResumoDaOperacao r={r} />
      <Sangrias atualizar={atualizar} />
      <Saidas atualizar={atualizar} />
      {r.pendentes.length ? <Recebimentos pendentes={r.pendentes} atualizar={atualizar} /> : null}
      <EncerrarTurno r={r} atualizar={atualizar} />
    </>
  );
}

function Turno() {
  const [, atualizar] = useReducer((n: number) => n + 1, 0);
  return (
    <>
      <FaixaDemo
        texto="Demonstração: dados fictícios, nada é gravado. O operador não vê o saldo esperado até o fechamento."
        perfis={["operador", "gerente"]}
        aoMudar={atualizar}
      />
      <div className="caixa-corpo">
        <Conteudo atualizar={atualizar} />
      </div>
    </>
  );
}

export function montarTurnoDoCaixa() {
  let tela: TelaDoCaixa | null = null;
  let raiz: Root | null = null;
  let abertura = 0;
  const montar = () => {
    abertura += 1;
    flushSync(() => raiz!.render(<Turno key={abertura} />));
  };
  registrar("turno", () => {
    if (!tela) {
      tela = criarTela({
        id: "caixa-turno",
        titulo: "VND - Turno do Caixa",
        caminho: caminhoDoGrupo() + " / Turno do Caixa",
        voltar: caixa().voltarVendas,
      });
      raiz = createRoot(tela.body);
    }
    tela.ativar();
    montar();
  });
  // Recomeçar a demonstração volta o "Ver como" para Operador: a tela inteira é refeita.
  caixa().aoReiniciar(() => {
    if (tela) montar();
  });
}
