import { site } from "../../site/globais.ts";
import { dataBR } from "../../site/formato.ts";
import { LinhaLista } from "../../componentes/LinhaLista.tsx";
import { SecaoLista } from "../../componentes/SecaoLista.tsx";
import * as RP from "../pessoas/regras.ts";
import { ETAPA, pillDoPrazo, type LinhaExperiencia } from "./experiencia.ts";

// Contrato de experiência no DES - Período de Teste (0074, P-89): os prazos de cada contrato, na aba própria. Só mostra: os dias são
// registrados em DES - Contrato de Trabalho (tocar na linha abre lá, na pessoa). Desde 16/12/2026 cada contrato é uma linha (antes,
// tabela de sete colunas com o botão de ícone); o aviso de vencimento está no "Para fazer agora" da aba Períodos.

const abrirContrato = (id: string) => site().showContracts?.({ personId: id });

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
          " antes do fim de cada etapa (muda nos Parâmetros, no fim da página). Os prazos são registrados em DES - Contrato de Trabalho: toque no contrato para abrir lá."}
      </p>
      {ativos.length ? (
        <div className="compras-lista exames-lista" role="group" aria-label="Contratos de experiência em curso">
          {ativos.map(({ p, s }) => {
            const pill = pillDoPrazo(s);
            const prorrogacao = s.fimProrrogacao
              ? "prorrogação até " + dataBR(s.fimProrrogacao) + " (" + s.totalDias + " dias no total)"
              : "sem prorrogação";
            return (
              <LinhaLista
                key={p.id}
                icone="contrato"
                titulo={p.name}
                texto={
                  "Início " +
                  dataBR(p.experience!.start) +
                  " · 1ª etapa até " +
                  dataBR(s.fimPrimeira) +
                  " (" +
                  p.experience!.stage1Days +
                  " dias) · " +
                  prorrogacao +
                  " · " +
                  ETAPA[s.etapa]
                }
                rotulo={"Abrir o contrato de experiência de " + p.name + ": " + pill.texto}
                aoClicar={() => abrirContrato(p.id)}
                direita={<span className={("pill " + pill.classe).trim()}>{pill.texto}</span>}
              />
            );
          })}
        </div>
      ) : (
        <p className="profiles-note">
          Nenhum contrato de experiência em curso. Registre os prazos em DES - Contrato de Trabalho, na admissão.
        </p>
      )}
      {encerrados ? (
        <p className="profiles-note">
          {RP.plural(encerrados, "contrato encerrado", "contratos encerrados") + " (não aparecem na lista)."}
        </p>
      ) : null}
    </SecaoLista>
  );
}
