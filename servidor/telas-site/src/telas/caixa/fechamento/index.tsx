import { useReducer } from "react";
import { createRoot, type Root } from "react-dom/client";
import { flushSync } from "react-dom";
import { moeda, ROTULO_SITUACAO, situacaoDe, TOM_SITUACAO } from "@cicluz/shared/caixa/motor.ts";
import type { Fechado, Fechamento } from "@cicluz/shared/caixa/tipos.ts";
import { Quadro, Secao } from "../../../componentes/JanelaDoSite.tsx";
import { Nota } from "../../vendas-pdv/VendasTela.tsx";
import { caminhoDoGrupo } from "../grupo/posto.ts";
import { criarTela, type TelaDoCaixa } from "../moldura.tsx";
import { Acoes, LinhaSituacao } from "../pecas-formulario.tsx";
import { FaixaDemo, Formulario, Leituras } from "../pecas.tsx";
import { abrir, caixa, registrar } from "../ponte.ts";
import { EtapaFechamento } from "./Encerrar.tsx";
import { EtapaMaquininhas, EtapaRelatorio } from "./Maquininhas.tsx";
import { concluirEtapa1, ctx, pendenciasDaEtapa1, recomecar, resolverGerente } from "./regras.ts";
import { EtapaVendas } from "./Vendas.tsx";

// VND - Fechamento de Caixa (atalho FCH do menu rápido): 1 Vendas (contagem cega + folha CREARE) → 2 Maquininha → 3 Relatório final →
// 4 Fechamento. Contagem por DOIS totais (cédulas e moedas), esperado congelado ao conferir, diferença = contado − esperado sem tolerância;
// folha e maquininha só INFORMAM; o lacre é o reservado pela Tesouraria; a observação é obrigatória se houver falta OU sobra.
// Mesmo HTML de dist/caixa/fechamento*.js (migração de 22/12/2026). Dados FICTÍCIOS, em centavos, só em memória.

const ETAPAS = ["Vendas", "Maquininha", "Relatório final", "Fechamento"];
type Etapa = { f: Fechamento; pintar: () => void };

/** As etapas no mesmo desenho do seletor de dias de Horários Empresa (Washington, 01/12/2026). */
function Navegacao({ f, pintar }: Etapa) {
  return (
    <div className="transferencia-tela caixa-etapas">
      <div className="transferencia-valor-cab">
        <span className="transferencia-valor-rotulo">Etapa do fechamento</span>
        <div className="compras-chips hr-dias caixa-etapas-circulos" role="group" aria-label="Etapa do fechamento">
          {ETAPAS.map((titulo, i) => {
            const n = i + 1;
            return (
              <button
                key={n}
                className={"compras-chip hr-dia" + (n === f.etapa ? " ativo" : "") + (n < f.etapa ? " tem" : "")}
                type="button"
                title={titulo}
                aria-label={"Etapa " + n + ": " + titulo + (n < f.etapa ? " (feita)" : n === f.etapa ? " (atual)" : "")}
                aria-current={n === f.etapa ? "step" : undefined}
                onClick={() => {
                  f.etapa = n;
                  pintar();
                }}
              >
                {n}
              </button>
            );
          })}
        </div>
        <span className="hr-dia-nome" aria-live="polite">
          {f.etapa + " · " + ETAPAS[f.etapa - 1]}
        </span>
      </div>
    </div>
  );
}

function Rodape({ f, pintar }: Etapa) {
  const ir = (etapa: number) => () => {
    f.etapa = etapa;
    pintar();
  };
  const falta =
    f.etapa === 1
      ? pendenciasDaEtapa1(f)
      : f.etapa === 2
        ? f.maq.itens.filter((i) => !i.comprovante).map((i) => "Anexe o relatório da maquininha " + i.rotulo + ".")
        : [];
  const acoes = (
    <Acoes>
      {f.etapa > 1 ? (
        <button key="voltar" className="btn secondary" type="button" onClick={ir(f.etapa - 1)}>
          Voltar
        </button>
      ) : null}
      {f.etapa === 1 ? (
        <button
          key="maquininha"
          className="btn"
          type="button"
          disabled={falta.length > 0}
          onClick={() =>
            void concluirEtapa1(f).then((erro) => {
              ctx.erroGerar = erro;
              if (!erro) f.etapa = 2;
              pintar();
            })
          }
        >
          Conferir maquininha
        </button>
      ) : null}
      {f.etapa === 2 ? (
        <button key="relatorio" className="btn" type="button" disabled={falta.length > 0} onClick={ir(3)}>
          Ver relatório final
        </button>
      ) : null}
      {f.etapa === 3 ? (
        <button key="fechamento" className="btn" type="button" onClick={ir(4)}>
          Ir para fechamento
        </button>
      ) : null}
    </Acoes>
  );
  if (f.etapa !== 1 && !falta.length) return acoes;
  return (
    <div>
      <ul className="caixa-lista-pend" hidden={!falta.length}>
        {falta.map((x, i) => (
          <li key={i}>{x}</li>
        ))}
      </ul>
      {f.etapa === 1 ? (
        <div className="caixa-pendencias" role="alert">
          {ctx.erroGerar ? <b>{ctx.erroGerar}</b> : null}
        </div>
      ) : null}
      {acoes}
    </div>
  );
}

function Fechado({ h }: { h: Fechado }) {
  const C = caixa();
  const d = h.diferenca;
  const q = h.quebraAceita;
  return (
    <Secao titulo={"Caixa fechado · " + h.pdv + " · " + h.turno}>
      <Quadro>
        <LinhaSituacao rotulo="Situação" texto={ROTULO_SITUACAO[situacaoDe(h)]!} tom={TOM_SITUACAO[situacaoDe(h)]!} />
        <Leituras
          pares={[
            ["Fechado por", h.fechadoPor],
            ["Gerente", h.supervisor ?? ""],
            ["Lacre de fechamento", h.lacreFechamento],
            ["Esperado", moeda(h.esperado)],
            ["Contado", moeda(h.contado)],
            ["Diferença", (d > 0 ? "+" : "") + moeda(d)],
          ]}
        />
      </Quadro>
      <p className={"caixa-diferenca " + (d < 0 ? "falta" : d > 0 ? "sobra" : "bateu")}>
        {d < 0
          ? "▼ Falta de " + moeda(-d) + ": quebra registrada e Tesouraria avisada."
          : d > 0
            ? "▲ Sobra de " + moeda(d) + ": Tesouraria avisada (sem quebra)."
            : "✓ Bateu: sem diferença."}
      </p>
      {h.retornoId ? (
        <Nota
          texto={
            "Retorno final ao Cofre: " +
            moeda(C.transferencia(h.retornoId)!.valor) +
            " (sem lacre próprio, aguardando conferência da Tesouraria)."
          }
        />
      ) : null}
      {d < 0 ? (
        <Nota
          texto={
            q
              ? "Quebra aceita por " +
                q.por +
                " às " +
                q.em +
                ". Lançada em DES - Quebra de caixa (despesa de colaborador) de " +
                moeda(-d) +
                ", descontada da folha de pagamento (DES - Folha de Pagamento) no fim do mês."
              : "Quebra de " + moeda(-d) + " aguardando o aceite do operador que abriu o caixa."
          }
        />
      ) : null}
      <Acoes>
        <button className="btn secondary" type="button" onClick={() => C.reiniciar()}>
          Recomeçar a demonstração
        </button>
        <button className="btn" type="button" onClick={() => abrir("fechamentos")}>
          Ir para Fechamentos de Caixa
        </button>
      </Acoes>
    </Secao>
  );
}

function Conteudo({ pintar }: { pintar: () => void }) {
  const e = caixa().estado;
  const f = e.fechamento;
  if (e.status === "fechado" && f && f.resultado) return <Fechado h={f.resultado} />;
  if (e.status !== "em_fechamento" || !f) {
    const aberto = e.status === "aberto";
    return (
      <Secao titulo="Fechamento ainda não iniciado">
        <Nota texto='O fechamento começa depois de "Fechar caixa" → "Encerrar vendas e ir para conferência" no Turno do caixa.' />
        <Acoes>
          <button
            key={String(aberto)}
            className="btn"
            type="button"
            onClick={() => abrir(aberto ? "turno" : "abertura")}
          >
            {aberto ? "Ir para o Turno" : "Ir para a Abertura"}
          </button>
        </Acoes>
      </Secao>
    );
  }
  // O gerente responsável resolve-se aqui, em silêncio; a escolha (quando há mais de um) fica na etapa 4.
  resolverGerente(f);
  return (
    <>
      <Navegacao f={f} pintar={pintar} />
      {f.etapa === 1 ? <EtapaVendas f={f} pintar={pintar} /> : null}
      {f.etapa === 2 ? <EtapaMaquininhas f={f} pintar={pintar} /> : null}
      {f.etapa === 3 ? <EtapaRelatorio f={f} /> : null}
      {f.etapa === 4 ? <EtapaFechamento f={f} pintar={pintar} /> : null}
      <Rodape f={f} pintar={pintar} />
    </>
  );
}

function TelaDoFechamento() {
  const [, pintar] = useReducer((n: number) => n + 1, 0);
  return (
    <Formulario>
      <FaixaDemo
        texto="Demonstração: dados fictícios, nada é gravado. A leitura da folha e do comprovante (IA no principal) é simulada por botão."
        perfis={["operador", "gerente"]}
        aoMudar={pintar}
      />
      <Conteudo pintar={pintar} />
    </Formulario>
  );
}

export function montarFechamentoDeCaixa() {
  let tela: TelaDoCaixa | null = null;
  let raiz: Root | null = null;
  let vez = 0;
  const montar = () => {
    vez += 1;
    flushSync(() => raiz!.render(<TelaDoFechamento key={vez} />));
  };
  registrar("fechamento", () => {
    if (!tela) {
      tela = criarTela({
        id: "caixa-fechamento",
        titulo: "VND - Fechamento de Caixa",
        caminho: caminhoDoGrupo() + " / Fechamento de Caixa",
        voltar: caixa().voltarVendas,
      });
      raiz = createRoot(tela.body);
    }
    tela.ativar();
    montar();
  });
  caixa().aoReiniciar(() => {
    recomecar();
    if (tela) montar();
  });
}
