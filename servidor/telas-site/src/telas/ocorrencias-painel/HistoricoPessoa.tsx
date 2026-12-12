import { useState } from "react";
import { BotaoIcone } from "../../componentes/Basicos.tsx";
import { IconeDaLinha } from "../../componentes/LinhaDaLista.tsx";
import { SecaoLista } from "../../componentes/SecaoLista.tsx";
import { dataBR } from "../../site/formato.ts";
import { novaParaPessoa, podeEditar, verDetalhes } from "./fonte.ts";
import * as R from "./regras.ts";

// Histórico de uma pessoa (pedido do Marco, 10/12/2026): escolha a pessoa e veja as ocorrências dela da mais recente à mais antiga,
// com os números no alto (ativas, disciplinares, canceladas e dias). Cada linha abre os detalhes da própria tela; "Nova ocorrência para
// …" abre o formulário já com a pessoa. Sem dado médico: só tipo, categoria, situação e dias.

const tipoBonito = (t: string) => t.charAt(0) + t.slice(1).toLocaleLowerCase("pt-BR");

export function HistoricoPessoa({ lista }: { lista: R.RegistroOcorrencia[] }) {
  const pessoas = R.pessoasComOcorrencia(lista);
  const [escolhida, setEscolhida] = useState("");
  const id = pessoas.some((p) => p.id === escolhida) ? escolhida : "";
  const h = id ? R.historicoDaPessoa(lista, id) : null;
  const nome = pessoas.find((p) => p.id === id)?.nome ?? "";
  return (
    <SecaoLista
      titulo="Histórico da pessoa"
      corpo="livre"
      contagem={{ total: pessoas.length, um: "pessoa com ocorrência", varios: "pessoas com ocorrência" }}
    >
      {pessoas.length ? (
        <div className="form-fields uniforms-selector dp-painel-filtros">
          <label>
            Colaborador
            <select
              aria-label="Colaborador do histórico"
              value={id}
              onChange={(ev) => setEscolhida(ev.currentTarget.value)}
            >
              <option value="">Escolha a pessoa</option>
              {pessoas.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nome + " (" + p.total + ")"}
                </option>
              ))}
            </select>
          </label>
        </div>
      ) : (
        <div className="compras-vazio">
          <b>Nenhuma ocorrência registrada ainda.</b>
          <p>Cada ocorrência lançada aqui entra no histórico da pessoa, com a situação e os dias.</p>
        </div>
      )}
      {h ? (
        <>
          <p className="profiles-note" role="status">
            {R.plural(h.ativas, "ocorrência ativa", "ocorrências ativas") +
              " · " +
              R.plural(h.disciplinares, "disciplinar", "disciplinares") +
              " · " +
              R.plural(h.canceladas, "cancelada", "canceladas") +
              (h.dias ? " · " + R.plural(h.dias, "dia", "dias") + " de ausência ou afastamento" : "")}
          </p>
          <div className="compras-lista" role="list" aria-label={"Ocorrências de " + nome}>
            {h.lista.map((r) => (
              <div key={r.id} className={"compras-linha" + (R.cancelada(r) ? " inativo" : "")} role="listitem">
                <IconeDaLinha nome="documento" />
                <span className="compras-linha-texto">
                  <b>{dataBR(r.date) + " · " + tipoBonito(r.type)}</b>
                  <small>
                    {[r.matrixLabel || "Sem categoria", r.days ? R.plural(r.days, "dia", "dias") : ""]
                      .filter(Boolean)
                      .join(" · ")}
                  </small>
                </span>
                <span className="compras-linha-direita">
                  <span className={"pill " + R.corDaSituacao(r.status)}>{r.status}</span>
                  <BotaoIcone
                    rotulo={"Ver a ocorrência de " + dataBR(r.date)}
                    icone="ver"
                    onClick={() => verDetalhes(r.id)}
                  />
                </span>
              </div>
            ))}
          </div>
          {podeEditar() ? (
            <div className="actions">
              <button key={"nova-" + id} className="btn" type="button" onClick={() => novaParaPessoa(id)}>
                {"Nova ocorrência para " + nome.replace(/ \(inativo\)$/, "")}
              </button>
            </div>
          ) : null}
        </>
      ) : null}
    </SecaoLista>
  );
}
