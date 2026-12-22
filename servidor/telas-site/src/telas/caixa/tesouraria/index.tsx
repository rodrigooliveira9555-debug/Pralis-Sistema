import { useReducer } from "react";
import { createRoot, type Root } from "react-dom/client";
import { flushSync } from "react-dom";
import { voltarAoMenu } from "../../../site/globais-vendas-caixa.ts";
import { Chips } from "../../extrato-tnp/Filtros.tsx";
import { Nota, Secao } from "../../vendas-pdv/VendasTela.tsx";
import { criarTela, type TelaDoCaixa } from "../moldura.tsx";
import { Corpo, FaixaDemo } from "../pecas.tsx";
import { caixa, registrar } from "../ponte.ts";
import { Contas } from "./Contas.tsx";
import { Lista, reiniciarLista } from "./Lista.tsx";
import { Nova, reiniciarNova } from "./Nova.tsx";

// CNT - Tesouraria: três abas (Transferências, Nova transferência e Contas e saldos). A sangria e o retorno final dos caixas chegam aqui
// pendentes; ao conferir, o Cofre recebe e o saldo das contas muda. Acesso: Tesoureiro, Financeiro e Gerente. Sem cartão no menu desde
// 24/11/2026 (decisão pendente, DESIGN_SYSTEM.md): abre só por CicluzCaixa.abrir("tesouraria"). Antes: dist/caixa/tesouraria.js,
// tesouraria-lista.js, tesouraria-conferir.js, tesouraria-transferencia.js e tesouraria-contas.js (migração de 22/12/2026).

const TITULO = "CNT - Tesouraria";
type Aba = "transferencias" | "nova" | "contas";
const ABAS: [Aba, string][] = [
  ["transferencias", "Transferências"],
  ["nova", "Nova transferência"],
  ["contas", "Contas e saldos"],
];
let aba: Aba = "transferencias";

function Conteudo({ vez, atualizar }: { vez: number; atualizar: () => void }) {
  if (!caixa().pode("tesouraria"))
    return (
      <Secao titulo="Sem permissão">
        <Corpo>
          <Nota
            texto={
              'A Tesouraria é do Tesoureiro, do Financeiro e do Gerente. Operador de caixa não vê transferências nem contas. Troque o "Ver como".'
            }
          />
        </Corpo>
      </Secao>
    );
  const irPara = (v: Aba) => {
    aba = v;
    atualizar();
  };
  return (
    <>
      <Chips opcoes={ABAS} valor={aba} aoEscolher={irPara} />
      {aba === "nova" ? (
        <Nova key={vez} atualizar={atualizar} aoCriar={() => irPara("transferencias")} />
      ) : aba === "contas" ? (
        <Contas atualizar={atualizar} />
      ) : (
        <Lista atualizar={atualizar} />
      )}
    </>
  );
}

function Tesouraria() {
  const [vez, atualizar] = useReducer((n: number) => n + 1, 0);
  return (
    <>
      <FaixaDemo
        texto="Demonstração: dados fictícios, nada é gravado. A sangria e o retorno final dos caixas chegam aqui pendentes."
        perfis={["operador", "gerente", "tesoureiro", "financeiro"]}
        aoMudar={atualizar}
      />
      <div className="caixa-corpo">
        <Conteudo vez={vez} atualizar={atualizar} />
      </div>
    </>
  );
}

export function montarTesouraria() {
  let tela: TelaDoCaixa | null = null;
  let raiz: Root | null = null;
  let abertura = 0;
  const montar = () => {
    abertura += 1;
    flushSync(() => raiz!.render(<Tesouraria key={abertura} />));
  };
  registrar("tesouraria", () => {
    if (!tela) {
      tela = criarTela({
        id: "caixa-tesouraria",
        titulo: TITULO,
        caminho: "Transferências · Contas / Locais / Lançamentos / " + TITULO,
        voltar: () => voltarAoMenu(1, "Lançamentos"),
      });
      raiz = createRoot(tela.body);
    }
    tela.ativar();
    aba = "transferencias"; // ao entrar na tela começa sempre pelo painel
    montar();
  });
  caixa().aoReiniciar(() => {
    aba = "transferencias";
    reiniciarLista();
    reiniciarNova();
    if (tela) montar();
  });
}
