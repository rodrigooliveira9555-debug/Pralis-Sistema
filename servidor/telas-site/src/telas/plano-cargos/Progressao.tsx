import { useState } from "react";
import { type Progressao as Linha } from "@cicluz/shared/dp/plano-cargos-regras.ts";
import { BotaoIcone, Selo } from "../../componentes/Basicos.tsx";
import { Rotulo, Tabela } from "../../componentes/Campos.tsx";
import { dataBR } from "../../site/formato.ts";
import { casaBusca } from "./regras.ts";

// Quem pode subir: cada pessoa que está num degrau que não é o último, com o que falta para o próximo. É SÓ SUGESTÃO: o salário não
// muda aqui. Para subir, quem edita pessoas troca o posto no Cadastro Simples (o caminho de sempre) e avisa a ConPlus.

const mesesTexto = (n: number) => (n === 1 ? "1 mês" : n + " meses");

export function Progressao({
  linhas,
  podeTrocarPosto,
  aoTrocarPosto,
}: {
  linhas: Linha[];
  podeTrocarPosto: boolean;
  aoTrocarPosto: (l: Linha) => void;
}) {
  const [busca, setBusca] = useState("");
  const vistas = linhas.filter((l) => casaBusca(l, busca));
  const aptas = linhas.filter((l) => !l.faltam.length).length;
  return (
    <>
      <h3 className="uniforms-heading">Quem pode subir</h3>
      <p className="profiles-note">
        {aptas === 1
          ? "1 pessoa cumpre a regra do próximo degrau."
          : aptas + " pessoas cumprem a regra do próximo degrau."}{" "}
        É só sugestão: para subir, troque o posto da pessoa no Cadastro Simples. O salário passa a ser o do cargo novo.
      </p>
      <div className="form-fields uniforms-selector">
        <Rotulo nome="Buscar por pessoa, carreira ou cargo">
          <input
            type="search"
            aria-label="Buscar por pessoa, carreira ou cargo"
            onInput={(e) => setBusca(e.currentTarget.value)}
          />
        </Rotulo>
      </div>
      <div className="uniforms-table-wrap">
        {vistas.length ? (
          <Tabela cabecalho={["Colaborador", "Carreira", "Está em", "Próximo", "No degrau", "Situação", "Ações"]}>
            {vistas.map((l) => (
              <tr key={l.carreiraId + ":" + l.colaboradorId}>
                <td>{l.nome}</td>
                <td>{l.carreiraNome}</td>
                <td>{l.deCargoNome}</td>
                <td>{l.paraCargoNome}</td>
                <td>{mesesTexto(l.meses) + " (desde " + dataBR(l.desde) + ")"}</td>
                <td>
                  {l.faltam.length ? (
                    <>
                      <Selo estado="pendente">Ainda não</Selo>
                      <ul className="profiles-note">
                        {l.faltam.map((f) => (
                          <li key={f}>{f}</li>
                        ))}
                      </ul>
                    </>
                  ) : (
                    <Selo estado="feito">Cumpre a regra</Selo>
                  )}
                  {l.avisoVaga ? <p className="profiles-note">{l.avisoVaga}</p> : null}
                </td>
                <td className="uniforms-row-actions">
                  {podeTrocarPosto && !l.faltam.length ? (
                    <BotaoIcone
                      rotulo={"Trocar o posto de " + l.nome}
                      icone="editar"
                      destaque
                      onClick={() => aoTrocarPosto(l)}
                    />
                  ) : null}
                </td>
              </tr>
            ))}
          </Tabela>
        ) : (
          <p className="profiles-empty">
            {linhas.length
              ? "Nada encontrado nesta busca."
              : "Ninguém está num degrau com próximo degrau (ou não há carreira ativa)."}
          </p>
        )}
      </div>
    </>
  );
}
