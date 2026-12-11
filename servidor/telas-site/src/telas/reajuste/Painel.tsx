import { useRef, useState } from "react";
import { createPortal } from "react-dom";
import { dataBr, lerPercentual, type AtualizacaoSalarial } from "@cicluz/shared/dp/reajuste.ts";
import { Atalho, ComoFunciona } from "../../componentes/PainelDaTela.tsx";
import { LinhaLista, Numero } from "../../componentes/LinhaLista.tsx";
import { SecaoLista } from "../../componentes/SecaoLista.tsx";
import * as A from "../../site/atalhos.ts";
import { useLoja, type Loja } from "../../site/loja.ts";
import * as R from "./regras.ts";

// DES - Atualização Salários Dissídio Coletivo (10/12/2026, pedido do Marco: telas do DP mais ricas): em volta dos campos do site,
// o passo a passo, o Resumo, o "Aplicar um percentual" (preenche os campos com aplicarPercentual) e a Prévia do que está digitado.
// Quem grava continua sendo o "Salvar atualização" do site (validarReajuste); nada aqui grava.

export type EstadoReajuste = {
  geracao: number;
  cargos: R.CargoDaTela[];
  historico: AtualizacaoSalarial[];
  hoje: string;
  /** Início da vigência digitado (AAAA-MM-DD) ou "". */
  inicio: string;
  digitados: Record<string, string>;
};

export function Painel({
  loja,
  percentualEm,
  previaEm,
  preencher,
}: {
  loja: Loja<EstadoReajuste>;
  percentualEm: HTMLElement;
  previaEm: HTMLElement;
  preencher: (valores: Record<string, string>) => void;
}) {
  const e = useLoja(loja);
  const [aberto, setAberto] = useState<boolean | null>(null);
  const [aviso, setAviso] = useState("");
  const pct = useRef<HTMLInputElement>(null);
  const data = e.inicio || e.hoje;
  const r = R.resumoDoReajuste(e.historico, e.cargos, e.hoje);
  const linhas = R.previa(e.historico, e.cargos, e.digitados, data);
  const reducoes = linhas.filter((l) => l.reducao).length;
  const abaixo = linhas.filter((l) => l.abaixoDoCadastro).length;
  const mostrar = aberto ?? !e.historico.length;
  const aplicar = () => {
    const centesimos = lerPercentual(pct.current?.value || "");
    if (centesimos === null) {
      setAviso("Digite o percentual de 0,01 a 100 (ex.: 5,5).");
      pct.current?.focus();
      return;
    }
    // Só os campos vazios: o que já foi digitado (ajuste à mão) nunca é trocado sem a pessoa apagar antes.
    const todos = R.preencherComPercentual(e.historico, e.cargos, centesimos, data);
    const valores = Object.fromEntries(Object.entries(todos).filter(([k]) => !(e.digitados[k] || "").trim()));
    preencher(valores);
    const n = Object.keys(valores).length;
    const mantidos = Object.keys(todos).length - n;
    setAviso(
      n +
        (n === 1 ? " cargo preenchido" : " cargos preenchidos") +
        " com o salário de " +
        dataBr(data) +
        " + " +
        (pct.current?.value || "").trim().replace(/%$/, "") +
        "%." +
        (mantidos
          ? " " +
            mantidos +
            (mantidos === 1 ? " campo já digitado ficou" : " campos já digitados ficaram") +
            " como estava (apague para preencher)."
          : "") +
        " Confira a prévia antes de salvar. Trocou a data? Apague e preencha de novo.",
    );
  };
  return (
    <>
      <ComoFunciona
        id="salario-como-funciona"
        aberto={mostrar}
        alternar={() => setAberto(!mostrar)}
        passos={[
          {
            icone: "calendario",
            titulo: "Escolha o início da vigência",
            texto: "A data do acordo ou convenção. Data no passado é aceita com aviso (dissídio retroativo).",
          },
          {
            icone: "dinheiro",
            titulo: "Digite o novo salário de cada cargo",
            texto:
              'Um a um, ou use "Aplicar um percentual" para preencher todos e depois ajuste. Cargo em branco não muda.',
            atalho: <Atalho rotulo="Abrir Cargos C/Salários" abrir={A.abrirCargos()} />,
          },
          {
            icone: "lista",
            titulo: "Confira a prévia e salve",
            texto:
              "A prévia mostra de quanto para quanto. Redução é recusada (CF art. 7º, VI). Gravada, a atualização não muda.",
          },
          {
            icone: "escada",
            titulo: "As carreiras avisam a faixa",
            texto: "No Plano de Cargos, o degrau cujo salário sair da faixa de referência ganha o aviso.",
            atalho: <Atalho rotulo="Abrir Plano de Cargos" abrir={A.abrirPlanoCargos()} />,
          },
        ]}
      />
      <SecaoLista titulo="Resumo">
        <LinhaLista
          icone="calendario"
          titulo="Última atualização"
          texto={
            r.ultima
              ? (r.ultima.note || "Atualização salarial") +
                " · " +
                r.ultima.values.length +
                (r.ultima.values.length === 1 ? " cargo" : " cargos")
              : "Nenhuma atualização gravada ainda."
          }
          direita={<Numero valor={r.ultima ? dataBr(r.ultima.start) : "—"} />}
        />
        {r.proxima ? (
          <LinhaLista
            icone="calendario"
            titulo="Próxima, já agendada"
            texto={
              r.proxima.values.length +
              (r.proxima.values.length === 1 ? " cargo muda nesta data." : " cargos mudam nesta data.")
            }
            direita={<Numero valor={dataBr(r.proxima.start)} />}
          />
        ) : null}
        <LinhaLista
          icone="pessoa"
          titulo="Cargos ativos"
          texto={
            "Um campo de salário por cargo, abaixo. Histórico: " +
            r.total +
            (r.total === 1 ? " atualização gravada." : " atualizações gravadas.")
          }
          direita={<Numero valor={e.cargos.length} />}
        />
        <LinhaLista
          icone="alerta"
          titulo="Nunca atualizados aqui"
          texto={
            r.nuncaAtualizados.length
              ? R.algunsNomes(r.nuncaAtualizados) + ". O salário é o de referência do cadastro."
              : "Todos os cargos ativos já têm atualização."
          }
          direita={<Numero valor={r.nuncaAtualizados.length} alerta={r.nuncaAtualizados.length > 0} />}
        />
        <LinhaLista
          icone="alerta"
          titulo="Sem salário"
          texto={r.semSalario.length ? R.algunsNomes(r.semSalario) : "Todos os cargos ativos têm salário."}
          direita={<Numero valor={r.semSalario.length} alerta={r.semSalario.length > 0} />}
        />
      </SecaoLista>
      {createPortal(
        <div className="salario-percentual">
          <label>
            Aplicar um percentual a todos (%)
            <input ref={pct} inputMode="decimal" placeholder="Ex.: 5,5" aria-describedby="salario-percentual-nota" />
          </label>
          <button className="btn secondary" type="button" onClick={aplicar}>
            Preencher os campos
          </button>
          <p className="profiles-note" id="salario-percentual-nota" role="status">
            {aviso ||
              "Preenche os cargos ainda vazios com o salário vigente na data de início mais o percentual, arredondado em centavos."}
          </p>
        </div>,
        percentualEm,
      )}
      {createPortal(
        linhas.length ? (
          <SecaoLista titulo="Prévia da atualização" contagem={{ total: linhas.length, um: "cargo", varios: "cargos" }}>
            {reducoes ? (
              <p className="people-alert" role="status">
                {reducoes === 1
                  ? "1 cargo com redução: o Salvar recusa."
                  : reducoes + " cargos com redução: o Salvar recusa."}
              </p>
            ) : null}
            {abaixo ? (
              <p className="profiles-note compras-alerta-texto" role="status">
                {(abaixo === 1 ? "1 cargo fica abaixo" : abaixo + " cargos ficam abaixo") +
                  " do valor do cadastro. Sem atualização anterior, o Salvar não bloqueia: confira antes de salvar."}
              </p>
            ) : null}
            {linhas.map((l) => (
              <LinhaLista
                key={l.chave}
                icone="dinheiro"
                titulo={l.nome}
                texto={
                  (l.de === null ? "Sem salário hoje" : "De " + R.reais(l.de) + (l.doCadastro ? " (cadastro)" : "")) +
                  " para " +
                  R.reais(l.para)
                }
                direita={
                  <Numero
                    valor={
                      l.diferenca === null
                        ? "Novo"
                        : (l.diferenca >= 0 ? "+" : "−") +
                          R.reais(Math.abs(l.diferenca)) +
                          (l.percentual ? " (" + l.percentual + ")" : "")
                    }
                    alerta={l.reducao || l.abaixoDoCadastro}
                  />
                }
              />
            ))}
          </SecaoLista>
        ) : null,
        previaEm,
      )}
    </>
  );
}
