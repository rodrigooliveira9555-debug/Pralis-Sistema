import { createRef } from "react";
import { situacaoDe } from "@cicluz/shared/caixa/motor.ts";
import type { Fechado } from "@cicluz/shared/caixa/tipos.ts";
import { Linha } from "../../../componentes/JanelaDoSite.tsx";
import { Nota, Secao } from "../../vendas-pdv/VendasTela.tsx";
import { avisar, dialogo } from "../moldura.tsx";
import { Alerta, ChipsDaJanela, Corpo, Formulario, Grupo, LinhaCampo } from "../pecas.tsx";
import { caixa } from "../ponte.ts";

// Caixa — Fechamentos de Caixa: a decisão da Tesouraria ("Fechou certo", "Teve quebra" e "Alterar status da conferência"). Só o Tesoureiro
// decide. "Fechou certo" exige o retorno final já recebido em CNT - Tesouraria. Cada decisão entra no histórico e nada é apagado; a mesma
// decisão repetida não grava de novo. Mesmo HTML e mesmos textos de dist/caixa/fechamentos-decisao.js. Dados fictícios, em memória.

const agora = () => new Date().toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" }) + " " + caixa().hora();
const retornoPendente = (h: Fechado) =>
  Boolean(h.retornoId) && caixa().transferencia(h.retornoId!)?.situacao === "pendente";
const registrar = (h: Fechado, resultado: string, observacao: string) =>
  h.conferencias.push({ resultado, observacao, por: "Carla (Tesouraria)", em: agora() });

function perguntarFechouCerto(h: Fechado, situacao: string, atualizar: () => void) {
  dialogo({
    titulo: "O caixa fechou certo?",
    rotuloSalvar: "Sim, fechou certo",
    corpo: (
      <>
        <p>
          {h.retornoId
            ? "O retorno do caixa já foi recebido. Isto marca o caixa como Conferido pela Tesouraria."
            : "Sem retorno ao Cofre. Isto marca o caixa como Conferido pela Tesouraria."}
        </p>
        {situacao !== "fechado_sem_pendencias" ? (
          <Alerta>Há diferença ou pendência neste caixa. Confira o dossiê e use “Teve quebra” se for o caso.</Alerta>
        ) : null}
      </>
    ),
    salvar: () => {
      if (retornoPendente(h)) return "O retorno do caixa ainda não foi recebido. Confira em CNT - Tesouraria.";
      registrar(h, "conferido", "");
      avisar("Conferência registrada: fechou certo.");
      atualizar();
      return null;
    },
  });
}

function pedirQuebra(h: Fechado, atualizar: () => void) {
  const motivo = createRef<HTMLInputElement>();
  dialogo({
    titulo: "Teve quebra",
    subtitulo: "Este registro avisa a quebra, não altera os valores financeiros e fica no histórico.",
    rotuloSalvar: "Registrar quebra",
    padrao: true,
    corpo: (
      <Formulario>
        <Grupo
          titulo="Motivo"
          linhas={
            <LinhaCampo rotulo="Motivo da quebra" obrigatorio>
              <input ref={motivo} type="text" maxLength={1000} autoComplete="off" />
            </LinhaCampo>
          }
        >
          <Nota texto="Obrigatório, até 1000 caracteres." />
          {h.diferenca < 0 ? (
            <Alerta>O caixa fechou com diferença registrada. Descreva o motivo para registrar a quebra.</Alerta>
          ) : null}
        </Grupo>
      </Formulario>
    ),
    salvar: () => {
      const texto = (motivo.current?.value ?? "").trim();
      if (!texto) return "Informe o motivo da quebra.";
      registrar(h, "divergente", texto);
      avisar("Divergência registrada na conferência.");
      atualizar();
      return null;
    },
  });
}

function pedirRevisao(h: Fechado, atualizar: () => void) {
  const ultima = h.conferencias[h.conferencias.length - 1]!;
  const motivo = createRef<HTMLInputElement>();
  let novo: "conferido" | "divergente" = ultima.resultado === "conferido" ? "divergente" : "conferido";
  dialogo({
    titulo: "Alterar status da conferência",
    subtitulo:
      "Atual: " +
      (ultima.resultado === "conferido" ? "Conferido" : "Divergência registrada") +
      ". A decisão anterior permanece no histórico.",
    rotuloSalvar: "Registrar alteração",
    padrao: true,
    corpo: (
      <Formulario>
        <Grupo
          titulo="Alteração"
          linhas={
            <>
              <Linha rotulo="Novo status">
                <ChipsDaJanela
                  opcoes={[
                    ["conferido", "Conferido"],
                    ["divergente", "Divergência"],
                  ]}
                  inicial={novo}
                  aoEscolher={(v) => {
                    novo = v;
                  }}
                />
              </Linha>
              <LinhaCampo rotulo="Motivo da alteração" obrigatorio>
                <input ref={motivo} type="text" maxLength={1000} autoComplete="off" />
              </LinhaCampo>
            </>
          }
        />
      </Formulario>
    ),
    salvar: () => {
      const texto = (motivo.current?.value ?? "").trim();
      if (!texto) return "Informe o motivo da alteração de status.";
      if (novo === ultima.resultado && texto === ultima.observacao) {
        avisar("Nada mudou: a mesma decisão já está registrada.");
        return null;
      }
      if (novo === "conferido" && retornoPendente(h))
        return "Há transferência pendente de conferência pela Tesouraria.";
      registrar(h, novo, texto);
      avisar("Conferência atualizada. O histórico anterior foi mantido.");
      atualizar();
      return null;
    },
  });
}

/** A seção "Decisão": os botões para o Tesoureiro; para os demais, o aviso de consulta. */
export function Decisao({ h, atualizar }: { h: Fechado; atualizar: () => void }) {
  if (!caixa().pode("conferir"))
    return (
      <Secao titulo="Decisão da Tesouraria">
        <Corpo>
          <Nota texto="Consulta: a conferência (“Fechou certo” ou “Teve quebra”) é decidida pela Tesouraria. Troque o “Ver como” para Tesoureiro para decidir." />
        </Corpo>
      </Secao>
    );
  const situacao = situacaoDe(h);
  const lacreOk = h.lacreFechamento === h.lacreReservado;
  const conferido = h.conferencias.length > 0;
  // Com falta registrada só cabe "Teve quebra".
  const podeCerto = !conferido && lacreOk && ["aguardando_tesouraria", "fechado_sem_pendencias"].includes(situacao);
  const travado = podeCerto && retornoPendente(h);
  return (
    <Secao titulo="Decisão da Tesouraria">
      <Corpo>
        {!conferido && !lacreOk ? (
          <Alerta>O lacre de fechamento não bate com o reservado pela Tesouraria. Resolva antes de confirmar.</Alerta>
        ) : null}
        {travado ? (
          <Nota texto="O retorno do caixa ainda não foi recebido: a Tesouraria o confere (contagem e lacre) em CNT - Tesouraria antes de “Fechou certo”." />
        ) : null}
        <div className="caixa-acoes">
          {conferido ? (
            <button key="alterar" className="btn secondary" type="button" onClick={() => pedirRevisao(h, atualizar)}>
              Alterar status da conferência
            </button>
          ) : (
            <>
              {podeCerto ? (
                <button
                  key="certo"
                  className="btn"
                  type="button"
                  disabled={travado}
                  title={travado ? "Confira o retorno em CNT - Tesouraria antes." : undefined}
                  onClick={() => perguntarFechouCerto(h, situacao, atualizar)}
                >
                  Fechou certo
                </button>
              ) : null}
              <button
                key="quebra"
                className="btn secondary caixa-perigo"
                type="button"
                onClick={() => pedirQuebra(h, atualizar)}
              >
                Teve quebra
              </button>
            </>
          )}
        </div>
      </Corpo>
    </Secao>
  );
}
