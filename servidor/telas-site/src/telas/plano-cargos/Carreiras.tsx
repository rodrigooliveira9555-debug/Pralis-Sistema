import { textoDaFaixa, textoDaRegra, reais, type CarreiraLinha } from "@cicluz/shared/dp/plano-cargos-regras.ts";
import { BotaoIcone, Selo } from "../../componentes/Basicos.tsx";
import { Tabela } from "../../componentes/Campos.tsx";
import { textoDaFaixaFora } from "./regras.ts";

// As carreiras, uma tabela por carreira: degrau, cargo, salário de hoje (da Atualização Salários), faixa de referência com o aviso
// quando o salário sai dela, a regra para chegar ao degrau e quantas pessoas estão nele hoje.

export function Carreiras({ lista, aoEditar }: { lista: CarreiraLinha[]; aoEditar: (id: string) => void }) {
  if (!lista.length)
    return (
      <p className="profiles-empty">
        Nenhuma carreira cadastrada. Use "Nova carreira" para montar os degraus de um cargo (ex.: Padeiro I, II e III).
      </p>
    );
  return (
    <>
      {lista.map((c) => (
        <section key={c.id} aria-label={"Carreira " + c.nome}>
          <h3 className="uniforms-heading">
            {c.nome} <Selo estado={c.ativo ? "feito" : "na"}>{c.ativo ? "Ativa" : "Desativada"}</Selo>{" "}
            <BotaoIcone rotulo={"Editar a carreira " + c.nome} icone="editar" destaque onClick={() => aoEditar(c.id)} />
          </h3>
          {c.observacao ? <p className="profiles-note">{c.observacao}</p> : null}
          <div className="uniforms-table-wrap">
            <Tabela cabecalho={["Degrau", "Cargo", "Salário hoje", "Faixa", "Para chegar", "Pessoas"]}>
              {c.degraus.map((d) => (
                <tr key={d.ordem}>
                  <td className="uniforms-num">{d.ordem}º</td>
                  <td>{d.cargoNome}</td>
                  <td>
                    {d.salarioCentavos === null ? "Sem salário" : reais(d.salarioCentavos)}
                    {d.foraDaFaixa ? (
                      <>
                        {" "}
                        <Selo estado="atencao">{textoDaFaixaFora(d.foraDaFaixa)}</Selo>
                      </>
                    ) : null}
                  </td>
                  <td>{textoDaFaixa(d.faixaMinimaCentavos, d.faixaMaximaCentavos)}</td>
                  <td>{textoDaRegra(d, d.ordem)}</td>
                  <td className="uniforms-num">{d.pessoas}</td>
                </tr>
              ))}
            </Tabela>
          </div>
        </section>
      ))}
    </>
  );
}
