import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { site } from "../../site/globais.ts";
import { rotuloMes } from "../ponto/regras.ts";
import * as R from "./regras.ts";

// O detalhe de um valor da folha, na janela do site (CicluzComprasUI.dialogo). Só consulta: nada é criado, vinculado ou pago aqui.

export type Cores = { cor: string; corTexto: string };
export type Valor = { pessoa: R.PessoaDaFolha; coluna: R.Coluna; p: number | null; r: number | null };

export const quando = (iso: string) => new Date(iso).toLocaleDateString("pt-BR");
export const Termos = ({ linhas }: { linhas: [nome: string, valor: string][] }) => (
  <dl className="profiles-info compras-largo">
    {linhas.flatMap(([k, v]) => [<dt key={k}>{k}</dt>, <dd key={k + " valor"}>{v}</dd>])}
  </dl>
);

export function abrirValor(v: Valor, mes: string, importado: R.MesImportado | undefined, cores: Cores) {
  site().CicluzComprasUI?.dialogo({
    titulo: "Valor da folha",
    subtitulo: v.pessoa.nome + " · " + v.coluna.nome + " · " + rotuloMes(mes),
    ...cores,
    // O corpo é desenhado uma vez; o site põe o erro e o Fechar depois dele, no mesmo formulário.
    montar: (form) => flushSync(() => createRoot(form).render(<Detalhe v={v} mes={mes} importado={importado} />)),
  });
}

const SEM_DESPESAS = "Disponível quando existir lançamento de despesas no sistema";
function Detalhe({ v, mes, importado }: { v: Valor; mes: string; importado: R.MesImportado | undefined }) {
  const { pessoa, coluna, p, r } = v;
  return (
    <>
      <fieldset className="compras-fieldset">
        <legend>Identificação</legend>
        <Termos
          linhas={[
            ["Colaborador", pessoa.nome + (pessoa.cargo ? " · " + pessoa.cargo : "")],
            ["Competência", rotuloMes(mes)],
            ["Rubrica", coluna.nome],
            ["Tipo de folha", "Folha mensal"],
            ["Valor projetado", R.dinheiro(p)],
            ["Valor realizado", R.dinheiro(r)],
            ["Diferença", R.dinheiro(R.diferenca(p, r))],
            [
              "Origem do realizado",
              importado
                ? "Planilha da contabilidade" +
                  (importado.arquivo ? " (" + importado.arquivo + ")" : "") +
                  ", importada em " +
                  quando(importado.importadoEm)
                : "Ainda não importado",
            ],
            ["Origem do projetado", "Folha gerada pela Cicluz: ainda não calculada (aguarda as regras da folha)"],
            ["Situação da conciliação", R.situacaoDoValor(p, r)],
          ]}
        />
      </fieldset>
      <fieldset className="compras-fieldset">
        <legend>Despesa e pagamento</legend>
        <p className="profiles-note compras-largo">
          {"Grupo de despesa desta rubrica: " +
            coluna.nome +
            ". Vincular o valor a uma despesa e agendar o pagamento ainda não é possível: o sistema não tem lançamento de despesas nem agendamento de pagamento (DES - Despesas, em Lançamentos, é uma área prevista). Nada é criado, vinculado ou pago a partir desta tela, e a diferença não vira despesa."}
        </p>
        <div className="actions compras-largo">
          {["Vincular a uma despesa", "Agendar pagamento"].map((x) => (
            <button key={x} className="btn secondary" type="button" disabled title={SEM_DESPESAS}>
              {x}
            </button>
          ))}
        </div>
      </fieldset>
    </>
  );
}
