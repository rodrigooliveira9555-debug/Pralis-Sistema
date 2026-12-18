import { useState, type ReactNode } from "react";
import { GuiaEmEtapas } from "../../componentes/GuiaEmEtapas.tsx";
import { Blocos } from "../clientes/pecas.tsx";

// A janela "Ficha do cargo" em etapas (Marco, 15/12/2026: "trabalhar por etapa", no molde dos Exames): o cartão de etapas de anel, um
// quadro à vista e Voltar · Cancelar · Avançar; a última etapa é a revisão do Novo cliente, com "Editar" em cada bloco. Os campos da
// ficha não têm obrigatório: o Avançar sempre passa e, editando uma ficha que já existe, o Salvar aparece em todas as etapas.

export type ParteDaFicha = { titulo: string; corpo: ReactNode; revisao: () => [string, string][] };

export function EtapasDaFicha({
  form,
  partes,
  editando,
}: {
  form: HTMLFormElement;
  partes: ParteDaFicha[];
  editando: boolean;
}) {
  const [passo, setPasso] = useState(0);
  const etapas = [...partes.map((p) => p.titulo), "Revisar e salvar"];
  const irPara = (i: number) => setPasso(Math.max(0, Math.min(etapas.length - 1, i)));
  // Cancelar é o da própria janela do site (fecha a janela, solta ou como folha dentro de outra).
  const cancelar = () => form.querySelector<HTMLButtonElement>(".compras-dialog-acoes .btn.ghost")?.click();
  const revisao = passo === etapas.length - 1;
  return (
    <GuiaEmEtapas
      form={form}
      etapas={etapas}
      rotuloDoAnel="Etapas da ficha do cargo"
      passo={passo}
      podeIr={() => true}
      irPara={irPara}
      avancar={() => {
        irPara(passo + 1);
        return true;
      }}
      cancelar={cancelar}
      salvando={false}
      salvarSempre={editando}
      rotuloSalvar="Salvar ficha"
      pintura={passo}
      erro=""
      aviso=""
    >
      {[
        ...partes.map((p) => <div key={p.titulo}>{p.corpo}</div>),
        <div key="revisao">
          {revisao ? (
            <Blocos
              secoes={partes.map((p) => [p.titulo, p.revisao()])}
              aoEditar={(titulo) => {
                const i = partes.findIndex((p) => p.titulo === titulo);
                return i >= 0 ? () => irPara(i) : null;
              }}
            />
          ) : null}
        </div>,
      ]}
    </GuiaEmEtapas>
  );
}
