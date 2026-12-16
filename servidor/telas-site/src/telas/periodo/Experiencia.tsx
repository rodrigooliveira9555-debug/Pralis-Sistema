import { site } from "../../site/globais.ts";
import { dataBR } from "../../site/formato.ts";
import { Botao, BotaoIcone } from "../../componentes/Basicos.tsx";
import { Tabela } from "../../componentes/Campos.tsx";
import { SecaoLista } from "../../componentes/SecaoLista.tsx";
import * as RP from "../pessoas/regras.ts";
import { ETAPA, pillDoPrazo, textoDoAviso, type LinhaExperiencia } from "./experiencia.ts";

// Contrato de experiência no DES - Período de Teste (0074, P-89): os prazos de cada contrato e o aviso de vencimento. Só mostra: os
// dias são registrados em DES - Contrato de Trabalho (o atalho de cada linha abre lá, na pessoa). Antes a lista de vencimentos ficava
// em DES - Contrato de Trabalho, só no aparelho.

const abrirContrato = (id: string) => site().showContracts?.({ personId: id });

/** Os avisos de vencimento, junto dos avisos do período de teste. */
export function AvisosDeExperiencia({ linhas }: { linhas: LinhaExperiencia[] }) {
  return (
    <>
      {linhas
        .filter((l) => l.s.aviso)
        .map(({ p, s }) => (
          <div key={"exp-" + p.id} className="people-alert">
            <b>{p.name + " — contrato de experiência"}</b>
            <span>{textoDoAviso(s)}</span>
            <Botao secundario onClick={() => abrirContrato(p.id)}>
              Abrir contrato
            </Botao>
          </div>
        ))}
    </>
  );
}

export function SecaoExperiencia({ linhas, avisoDias }: { linhas: LinhaExperiencia[]; avisoDias: number }) {
  const ativos = linhas.filter((l) => l.s.etapa !== "encerrada");
  const encerrados = linhas.length - ativos.length;
  return (
    <SecaoLista
      titulo="Contrato de experiência"
      corpo="livre"
      contagem={{ total: ativos.length, um: "contrato em curso", varios: "contratos em curso" }}
    >
      <p className="profiles-note">
        {"Até 90 dias somados, com uma prorrogação só. O aviso aparece " +
          RP.plural(avisoDias, "dia", "dias") +
          " antes do fim de cada etapa (muda nos Parâmetros, logo abaixo). Os prazos são registrados em DES - Contrato de Trabalho."}
      </p>
      {ativos.length ? (
        <div className="uniforms-table-wrap">
          <Tabela cabecalho={["Colaborador", "Início", "1ª etapa até", "Prorrogação até", "Etapa", "Prazo", "Ações"]}>
            {ativos.map(({ p, s }) => {
              const pill = pillDoPrazo(s);
              return (
                <tr key={p.id} className={s.aviso ? "is-attention" : undefined}>
                  <td>{p.name}</td>
                  <td>{dataBR(p.experience!.start)}</td>
                  <td>{dataBR(s.fimPrimeira) + " · " + p.experience!.stage1Days + " dias"}</td>
                  <td>
                    {s.fimProrrogacao
                      ? dataBR(s.fimProrrogacao) + " · " + s.totalDias + " dias no total"
                      : "Sem prorrogação"}
                  </td>
                  <td>{ETAPA[s.etapa]}</td>
                  <td>
                    <span className={("pill " + pill.classe).trim()}>{pill.texto}</span>
                  </td>
                  <td className="uniforms-row-actions">
                    <BotaoIcone
                      rotulo={"Abrir o contrato de experiência de " + p.name}
                      icone="editar"
                      onClick={() => abrirContrato(p.id)}
                    />
                  </td>
                </tr>
              );
            })}
          </Tabela>
        </div>
      ) : (
        <p className="profiles-note">
          Nenhum contrato de experiência em curso. Registre os prazos em DES - Contrato de Trabalho, na admissão.
        </p>
      )}
      {encerrados ? (
        <p className="profiles-note">
          {RP.plural(encerrados, "contrato encerrado", "contratos encerrados") + " (não aparecem na tabela)."}
        </p>
      ) : null}
    </SecaoLista>
  );
}
