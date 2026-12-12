import { useState } from "react";
import { textoDaNota, type RegistroLinha, type TreinamentosResposta } from "@cicluz/shared/dp/treinamentos-regras.ts";
import { BotaoIcone } from "../../componentes/Basicos.tsx";
import { Tabela } from "../../componentes/Campos.tsx";
import { SecaoLista } from "../../componentes/SecaoLista.tsx";
import { site } from "../../site/globais.ts";
import { dataBR } from "../../site/formato.ts";
import { casaBusca } from "./regras.ts";

// "Quem fez": cada quiz lançado (o mais recente primeiro), com busca por pessoa ou treinamento e o filtro do treinamento.

export function QuemFez({ d, aoVer }: { d: TreinamentosResposta; aoVer: (r: RegistroLinha) => void }) {
  const [busca, setBusca] = useState("");
  const [treinamento, setTreinamento] = useState("");
  const feitos = d.registros.filter((r) => casaBusca(r, busca) && (!treinamento || r.treinamentoId === treinamento));
  const filtrando = Boolean(busca.trim() || treinamento);
  return (
    <SecaoLista
      titulo="Quem fez"
      corpo="livre"
      contagem={{ total: d.registros.length, um: "quiz lançado", varios: "quizzes lançados" }}
    >
      {d.registros.length ? (
        <div className="form-fields uniforms-selector capacitacao-filtros">
          <label>
            Buscar
            <input
              type="search"
              placeholder="Pessoa ou treinamento"
              aria-label="Buscar por pessoa ou treinamento"
              onInput={(e) => setBusca(e.currentTarget.value)}
            />
          </label>
          <label>
            Treinamento
            <select
              aria-label="Treinamento"
              value={treinamento}
              onChange={(e) => setTreinamento(e.currentTarget.value)}
            >
              <option value="">Todos os treinamentos</option>
              {d.treinamentos.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.titulo}
                </option>
              ))}
            </select>
          </label>
        </div>
      ) : null}
      {(d.totalRegistros ?? 0) > d.registros.length ? (
        <p className="profiles-note">
          {"A lista mostra " +
            (d.registros.length === 1
              ? "o lançamento mais recente"
              : "os " + d.registros.length + " lançamentos mais recentes") +
            " de " +
            d.totalRegistros +
            ". Quem fez, Quem falta e a nota média contam todos; o histórico inteiro de cada pessoa fica na pasta dela."}
        </p>
      ) : null}
      <p className="profiles-note" role="status">
        {filtrando && d.registros.length ? "Mostrando " + feitos.length + " de " + d.registros.length + "." : ""}
      </p>
      {feitos.length ? (
        <Tabela cabecalho={["Data", "Colaborador", "Treinamento", "Nota", "Lançado por", "Ações"]}>
          {feitos.map((r) => (
            <tr key={r.id}>
              <td>{dataBR(r.data)}</td>
              <td>{r.colaboradorNome}</td>
              <td>{r.treinamentoTitulo}</td>
              <td className="uniforms-num">{textoDaNota(r)}</td>
              <td>{r.registradoPorNome}</td>
              <td className="uniforms-row-actions">
                <BotaoIcone rotulo={"Ver respostas de " + r.colaboradorNome} icone="ver" onClick={() => aoVer(r)} />
                <BotaoIcone
                  rotulo={"Abrir a pasta de " + r.colaboradorNome}
                  icone="link"
                  onClick={() => site().showCollaborators?.({ personId: r.colaboradorId })}
                />
              </td>
            </tr>
          ))}
        </Tabela>
      ) : (
        <p className="profiles-empty">
          {d.registros.length
            ? "Nada encontrado nesta busca."
            : "Ninguém fez treinamento ainda. A nota aparece aqui depois que a pessoa assiste ao vídeo e responde o quiz."}
        </p>
      )}
    </SecaoLista>
  );
}
