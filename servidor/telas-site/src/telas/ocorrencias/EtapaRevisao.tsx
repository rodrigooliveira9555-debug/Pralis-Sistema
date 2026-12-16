import { useLayoutEffect, useRef } from "react";
import { dataBR } from "../../site/formato.ts";
import { Blocos } from "../clientes/pecas.tsx";
import type { Secao } from "../clientes/regras.ts";
import type { ControleOcorrencias, EstadoOcorrencias } from "./controle.ts";
import * as D from "./dados.ts";
import * as R from "./regras.ts";

// Etapa 5, "Revisar e salvar": os blocos de cada etapa com o Editar que leva a ela (a mesma revisão do Novo cliente e dos Exames) e o
// botão da prévia do documento (da matriz do site). O resumo antes de salvar da tela antiga virou esta revisão.

function secoes(ctl: ControleOcorrencias, e: EstadoOcorrencias): Secao[] {
  const linha = ctl.matriz?.row() || null;
  const nome = D.pessoas().find((c) => c.id === e.pessoa)?.name || ctl.editada()?.collaboratorName || "";
  const n = Number(e.dias),
    data = ctl.iso();
  const cfg = R.configDoTipo(e.tipo);
  const motivo: [string, string][] = [
    ["Motivo declarado", e.motivo.trim()],
    ["Observação", e.observacao.trim()],
    ["Observação em áudio", ctl.matriz?.hasAudio() ? "Gravada" : ""],
    ["Anexos", e.anexos.length ? R.conta(e.anexos.length, "anexo", "anexos") : ""],
  ];
  if (cfg.medical && D.dados().podeVerSaude)
    for (const [k, rotulo] of R.MEDICOS) motivo.push([rotulo, e.medico[k].trim()]);
  return [
    [
      R.ETAPAS[R.ETAPA.quem],
      [
        ["Colaborador", nome],
        ["Data da ocorrência", data ? dataBR(data) : ""],
        ["Tipo de ocorrência", e.tipo],
      ],
    ],
    [
      R.ETAPAS[R.ETAPA.categoria],
      [
        ["Categoria", linha?.name || ""],
        ["Subcategoria", linha ? linha.subcategory || "—" : ""],
        ["Documento associado", ctl.matriz?.docText() || ""],
        ["Quantidade de dias", n >= 1 ? R.conta(n, "dia", "dias") : ""],
        ["Período demonstrativo", n >= 1 && data ? R.textoDoPeriodo(data, n) : ""],
      ],
    ],
    [R.ETAPAS[R.ETAPA.motivo], motivo],
    [
      R.ETAPAS[R.ETAPA.situacao],
      [
        ["Status", e.situacao],
        ["Foi comunicado?", e.comunicado === "SIM" ? "Sim" : e.comunicado === "NÃO" ? "Não" : ""],
      ],
    ],
  ];
}

export function EtapaRevisao({ ctl, e }: { ctl: ControleOcorrencias; e: EstadoOcorrencias }) {
  const caixa = useRef<HTMLDivElement>(null);
  // "Visualizar documento" é da matriz do site (a prévia do modelo com os dados do formulário): o mesmo nó, posto aqui uma vez.
  useLayoutEffect(() => {
    const b = ctl.matriz?.previewBtn;
    if (b && caixa.current && b.parentElement !== caixa.current) caixa.current.append(b);
  });
  return (
    <>
      <Blocos
        secoes={secoes(ctl, e)}
        aoEditar={(titulo) => {
          const i = (R.ETAPAS as readonly string[]).indexOf(titulo);
          return i >= 0 ? () => ctl.irPara(i) : null;
        }}
      />
      <div className="compras-largo people-banner-tools" ref={caixa} />
    </>
  );
}
