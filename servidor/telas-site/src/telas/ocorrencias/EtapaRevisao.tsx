import { dataBR } from "../../site/formato.ts";
import { Blocos } from "../clientes/pecas.tsx";
import type { Secao } from "../clientes/regras.ts";
import type { ControleOcorrencias, EstadoOcorrencias } from "./controle.ts";
import * as D from "./dados.ts";
import * as F from "./falta.ts";
import * as M from "./matriz.ts";
import * as R from "./regras.ts";

// Etapa 5, "Revisar e salvar": os blocos de cada etapa com o Editar que leva a ela (a mesma revisão do Novo cliente e dos Exames) e o
// botão da prévia do documento. O resumo antes de salvar da tela antiga virou esta revisão.

function secoes(ctl: ControleOcorrencias, e: EstadoOcorrencias): Secao[] {
  const mx = M.valorDaMatriz(e.tipo, e.categoria, e.linha);
  const linha = M.linhaPorId(mx.rowId);
  const aviso = F.valorDoAviso(e.tipo, e.comunicado, e.avisoFalta);
  const prazo = e.atestado.vai ? F.prazoAtual(e.tipo, e.atestado) : "";
  const canal = (v: string) => F.CANAIS.find(([k]) => k === v)?.[1] || v;
  const nome = D.pessoas().find((c) => c.id === e.pessoa)?.name || ctl.editada()?.collaboratorName || "";
  const n = Number(e.dias),
    data = ctl.iso();
  const cfg = R.configDoTipo(e.tipo);
  const motivo: [string, string][] = [
    ["Motivo declarado", e.motivo.trim()],
    ["Observação", e.observacao.trim()],
    ["Observação em áudio", ctl.audio?.temNovo() ? "Gravada" : ""],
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
        ["Documento associado", M.documentoDaLinha(mx.rowId).texto],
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
        ["Aviso recebido", aviso?.em ? F.quandoTexto(aviso.em) + (aviso.canal ? " · " + canal(aviso.canal) : "") : ""],
        ["Exceção grave", aviso?.excecao ? aviso.justificativa || "Sem justificativa" : ""],
        ["Atestado", prazo ? "Prazo até " + F.quandoTexto(prazo) : ""],
      ],
    ],
  ];
}

export function EtapaRevisao({ ctl, e }: { ctl: ControleOcorrencias; e: EstadoOcorrencias }) {
  return (
    <>
      <Blocos
        secoes={secoes(ctl, e)}
        aoEditar={(titulo) => {
          const i = (R.ETAPAS as readonly string[]).indexOf(titulo);
          return i >= 0 ? () => ctl.irPara(i) : null;
        }}
      />
      <div className="compras-largo people-banner-tools">
        {/* A prévia do modelo com os dados do formulário: não emite documento nem muda o status. */}
        <button className="btn secondary" type="button" onClick={() => ctl.abrirJanela({ tipo: "previa" })}>
          Visualizar documento
        </button>
      </div>
    </>
  );
}
