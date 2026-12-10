import { textoDaFaixa, textoDaRegra, reais, type CarreiraLinha } from "@cicluz/shared/dp/plano-cargos-regras.ts";
import { BotaoIcone, Selo } from "../../componentes/Basicos.tsx";
import { textoDaFaixaFora } from "./regras.ts";

// As carreiras (10/12/2026, pedido do Marco: "degraus em linha com quem está em cada um"): cada carreira é uma escada de cartões
// numerados, do primeiro degrau ao último, ligados por seta (o número do passo do site: .regra-numero). Cada degrau mostra o cargo,
// o salário de hoje (da Atualização Salários) com o aviso quando sai da faixa, a faixa, a regra para chegar e quem está nele hoje.

/** Pessoas ativas de cada cargo (id do cargo → nomes), quando quem vê tem acesso às pessoas; senão só o número do servidor. */
export type PessoasPorCargo = ReadonlyMap<string, readonly string[]> | null;

const pessoasTexto = (n: number) => (n === 1 ? "1 pessoa" : n + " pessoas");

export function Carreiras({
  lista,
  pessoas,
  aoEditar,
}: {
  lista: CarreiraLinha[];
  pessoas: PessoasPorCargo;
  aoEditar: (id: string) => void;
}) {
  if (!lista.length)
    return (
      <p className="profiles-empty">
        Nenhuma carreira cadastrada. Use "Nova carreira" para montar os degraus de um cargo (ex.: Padeiro I, II e III).
      </p>
    );
  return (
    <>
      {lista.map((c) => (
        <section key={c.id} className="plano-carreira" aria-label={"Carreira " + c.nome}>
          <h3 className="uniforms-heading">
            {c.nome} <Selo estado={c.ativo ? "feito" : "na"}>{c.ativo ? "Ativa" : "Desativada"}</Selo>{" "}
            <BotaoIcone rotulo={"Editar a carreira " + c.nome} icone="editar" destaque onClick={() => aoEditar(c.id)} />
          </h3>
          {c.observacao ? <p className="profiles-note">{c.observacao}</p> : null}
          <ol className="plano-degraus" aria-label={"Degraus da carreira " + c.nome}>
            {c.degraus.map((d) => {
              const nomes = pessoas?.get(d.cargoId) ?? [];
              return (
                <li key={d.ordem} className="plano-degrau">
                  <p className="plano-degrau-topo">
                    <span className="regra-numero" aria-hidden="true">
                      {d.ordem}
                    </span>
                    <b>{d.cargoNome}</b>
                  </p>
                  <dl className="plano-degrau-dados">
                    <dt>Salário hoje</dt>
                    <dd>
                      {d.salarioCentavos === null ? "Sem salário" : reais(d.salarioCentavos)}
                      {d.foraDaFaixa ? (
                        <>
                          {" "}
                          <Selo estado="atencao">{textoDaFaixaFora(d.foraDaFaixa)}</Selo>
                        </>
                      ) : null}
                    </dd>
                    <dt>Faixa</dt>
                    <dd>{textoDaFaixa(d.faixaMinimaCentavos, d.faixaMaximaCentavos)}</dd>
                    <dt>Para chegar</dt>
                    <dd>{textoDaRegra(d, d.ordem)}</dd>
                    <dt>Quem está</dt>
                    <dd>
                      {d.pessoas ? (
                        <>
                          <b>{pessoasTexto(d.pessoas)}</b>
                          {nomes.length ? <span className="plano-degrau-nomes">{nomes.join(", ")}</span> : null}
                        </>
                      ) : (
                        "Ninguém neste degrau"
                      )}
                    </dd>
                  </dl>
                </li>
              );
            })}
          </ol>
        </section>
      ))}
    </>
  );
}
