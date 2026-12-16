import { Fragment, useRef, useState } from "react";
import { Janela } from "../../componentes/Janela.tsx";
import { useNosDoSite } from "../../componentes/NoDoSite.ts";
import { dataBR } from "../../site/formato.ts";
import { useLoja } from "../../site/loja.ts";
import * as A from "./anexos.ts";
import type { ControleOcorrencias } from "./controle.ts";
import * as D from "./dados.ts";
import * as R from "./regras.ts";
import { doSite, type Achado, type Leitura } from "./site.ts";
import type { Anexo, Ocorrencia } from "./tipos.ts";

// Janelas de DES - Ocorrências (dialog do site, como em dist/occurrences.js): a ocorrência (os dados e o que fazer com ela, por
// extenso; antes, ícones em cada linha da tabela), cancelar, descartar o que não foi salvo, ver os anexos e conferir o que a leitura do
// documento achou.

export function JanelaDaOcorrencia({ ctl }: { ctl: ControleOcorrencias }) {
  const { janela } = useLoja(ctl.loja);
  useLoja(D.lojaDosDados);
  if (!janela) return null;
  const fechar = ctl.fecharJanela;
  switch (janela.tipo) {
    case "detalhes": {
      const r = D.ocorrenciaPorId(janela.id);
      return r ? <Detalhes key={r.id + r.versao} ctl={ctl} r={r} /> : null;
    }
    case "cancelar": {
      const r = D.ocorrenciaPorId(janela.id);
      if (!r) return null;
      return (
        <Janela
          titulo="Cancelar ocorrência?"
          salvar={() => ctl.cancelarOcorrencia(r)}
          rotuloSalvar="Confirmar cancelamento"
          aoFechar={fechar}
        >
          <p className="uniforms-confirm-text">
            {"A ocorrência " +
              dataBR(r.date) +
              " · " +
              r.collaboratorName +
              " · " +
              r.type +
              " continuará no histórico com o status " +
              (R.ehDisciplinar(r.type) ? "Cancelado" : "Cancelada") +
              "."}
          </p>
        </Janela>
      );
    }
    case "descartar":
      return (
        <Janela
          titulo="Descartar alterações?"
          salvar={() => (ctl.descartar(), null)}
          rotuloSalvar="Descartar alterações"
          aoFechar={fechar}
        >
          <p className="uniforms-confirm-text">
            As alterações não salvas deste formulário serão descartadas. Ocorrências já salvas não são alteradas nem
            excluídas.
          </p>
        </Janela>
      );
    case "arquivos":
      return <Arquivos anexos={janela.anexos} aoFechar={fechar} />;
    case "leitura":
      return <ConferirLeitura key={janela.anexo.id} ctl={ctl} {...janela} />;
    default:
      return null;
  }
}

function Arquivos({ anexos, aoFechar }: { anexos: Anexo[]; aoFechar: () => void }) {
  return (
    <Janela titulo={anexos.length > 1 ? "Documentos da ocorrência" : "Visualizar documento"} aoFechar={aoFechar}>
      {anexos.map((a) => (
        <figure key={a.id} className="occurrences-viewer">
          {a.type === "application/pdf" ? <iframe src={a.url} title={a.name} /> : <img src={a.url} alt={a.name} />}
          <figcaption>{a.name + " · " + R.tamanho(a.size)}</figcaption>
        </figure>
      ))}
    </Janela>
  );
}

/** As linhas de "Detalhes da ocorrência" (a impressão usa as mesmas, sem os dados de saúde). */
function linhas(r: Ocorrencia, anexos: Anexo[]): [string, string][] {
  const S = doSite();
  const l: [string, string][] = [
    ["Colaborador", r.collaboratorName + (r.collaboratorActive === false ? " (inativo)" : "")],
    ["Tipo de ocorrência", r.type],
    ...(r.matrixLabel ? [["Categoria · subcategoria", r.matrixLabel] as [string, string]] : []),
    ["Data da ocorrência", dataBR(r.date)],
    ["Quantidade de dias", r.days ? String(r.days) : "Não informada"],
    ...(r.days ? [["Período demonstrativo", R.textoDoPeriodo(r.date, r.days)] as [string, string]] : []),
    ["Status", r.status],
    ["Foi comunicado?", r.communicated],
    ...(S.CicluzOcorrenciasAvisoTela?.linhasDetalhe(r) || []),
    ...(S.CicluzOcorrenciasAtestadoTela?.linhasDetalhe(r) || []),
    ["Motivo declarado", r.reason || "Não informado"],
    ["Observação", r.note || "Não informada"],
    ...(r.documentName ? [["Documento associado", r.documentName] as [string, string]] : []),
  ];
  if (r.medical) for (const [k, nome] of R.MEDICOS) l.push([nome, r.medical[k] || "Não informado"]);
  else if (r.hasMedical)
    l.push(["Dados médicos", "Registrados; só quem edita pessoas e tem “Dado de saúde” liberado vê."]);
  const rel = S.CicluzAvaliacoes?.relatedToOccurrence?.(r) || [];
  if (rel.length)
    l.push([
      "Avaliações relacionadas",
      rel
        .map(
          (x) =>
            dataBR(x.date) +
            " · " +
            (x.mode === "individual" ? "individual" : "equipe") +
            (x.pct == null ? "" : " · " + String(x.pct).replace(".", ",") + "%") +
            (x.bad.length ? " · a melhorar: " + x.bad.join(", ") : ""),
        )
        .join(" | "),
    ]);
  if (r.audio) l.push(["Observação em áudio", r.audio.seconds + " s (guardado só neste aparelho)"]);
  if (r.decisions?.length)
    l.push([
      "Histórico de decisões",
      r.decisions
        .map(
          (d) =>
            dataBR(d.at.slice(0, 10)) + ": " + (d.from ? d.from + " → " : "") + d.to + (d.by ? " (" + d.by + ")" : ""),
        )
        .join(" | "),
    ]);
  l.push(
    [
      "Documentos",
      anexos.length ? anexos.map((a) => a.name).join(", ") : "Nenhum nesta página (anexos não vão ao servidor)",
    ],
    ["Registrada em", new Date(r.createdAt).toLocaleString("pt-BR")],
    ["Última alteração", new Date(r.updatedAt).toLocaleString("pt-BR")],
  );
  return l;
}
const DE_SAUDE = new Set<string>(["Dados médicos", "Exceção grave", ...R.MEDICOS.map(([, n]) => n)]);

function Detalhes({ ctl, r }: { ctl: ControleOcorrencias; r: Ocorrencia }) {
  const S = doSite();
  const anexos = D.anexosDe(r.id);
  const rows = linhas(r, anexos);
  const pode = D.dados().podeEditar;
  const ferramentas = useRef<HTMLDivElement>(null);
  const [audio, setAudio] = useState("");
  // A impressão e o PDF (dist/occurrence-tools.js) e o lembrete do atestado pelo WhatsApp: nós prontos do site.
  useNosDoSite(
    () => [
      S.CicluzOccTools?.docActions(
        "Ocorrência — " + r.collaboratorName,
        rows.filter(([k]) => !DE_SAUDE.has(k)),
      ),
      ...(pode && S.CicluzOcorrenciasAtestadoTela?.podeLembrar(r)
        ? S.CicluzOcorrenciasAtestadoTela.lembrete(r, (texto, fazer, classe) => {
            const b = document.createElement("button");
            b.type = "button";
            b.className = classe || "btn";
            b.textContent = texto;
            b.onclick = fazer;
            return b;
          })
        : []),
    ],
    (nos) => ferramentas.current?.append(...nos),
  );
  const cancelada = R.ehCancelada(r.status);
  const acoes: [string, () => void, string][] = [];
  if (pode) acoes.push(["Editar ocorrência", () => ctl.editar(r), "btn"]);
  if (pode && !cancelada)
    acoes.push(["Cancelar ocorrência", () => ctl.abrirJanela({ tipo: "cancelar", id: r.id }), "btn ghost"]);
  if (anexos.length)
    acoes.push(["Visualizar documento", () => ctl.abrirJanela({ tipo: "arquivos", anexos }), "btn secondary"]);
  if (pode && S.CicluzOcorrenciasAvisoTela?.cabeMedida(r, D.registros()))
    acoes.push(["Lançar medida pela falta de aviso", () => ctl.lancarMedida(r), "btn secondary"]);
  if (r.audio && S.CicluzMatrix)
    acoes.push([
      "Ouvir áudio",
      () => void S.CicluzMatrix!.playAudio(r.audio).then((u) => u && setAudio(u)),
      "btn secondary",
    ]);
  return (
    <Janela titulo="Detalhes da ocorrência" aoFechar={ctl.fecharJanela}>
      <dl className="profiles-info">
        {rows.map(([k, v], i) => (
          <Fragment key={i}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </Fragment>
        ))}
      </dl>
      <div className="exames-acoes" role="group" aria-label={"O que fazer com a ocorrência de " + r.collaboratorName}>
        {acoes.map(([rotulo, fazer, classe]) => (
          <button key={rotulo} type="button" className={classe} onClick={fazer}>
            {rotulo}
          </button>
        ))}
      </div>
      <div className="ocorrencias-ferramentas" ref={ferramentas} />
      {audio ? <audio controls autoPlay src={audio} /> : null}
    </Janela>
  );
}

function ConferirLeitura({
  ctl,
  achado,
  leitura,
  anexo,
}: {
  ctl: ControleOcorrencias;
  achado: Achado;
  leitura: Leitura;
  anexo: Anexo;
}) {
  const [lista, setLista] = useState(() => A.sugestoes(ctl, achado));
  const faltam = A.naoAchados(achado);
  const saude = D.dados().podeVerSaude;
  const muda = (i: number, p: Partial<A.Sugestao>) => setLista((l) => l.map((s, k) => (k === i ? { ...s, ...p } : s)));
  return (
    <Janela
      titulo="Conferir dados lidos do documento"
      {...(lista.length ? { salvar: () => A.aplicarLeitura(ctl, lista), rotuloSalvar: "Aplicar ao formulário" } : {})}
      aoFechar={ctl.fecharJanela}
    >
      <p className="profiles-note">{A.comoLeu(leitura)}</p>
      {!lista.length ? (
        <p className="uniforms-confirm-text">
          {(saude
            ? "Nenhum dado de clínica, CID, médico, CRM, data ou dias foi identificado em "
            : "Nenhuma data ou quantidade de dias foi identificada em ") +
            anexo.name +
            ". Preencha manualmente."}
        </p>
      ) : null}
      {lista.map((s, i) => (
        <div key={s.chave} className="occurrences-suggestion">
          <input
            type="checkbox"
            checked={s.marcado}
            aria-label={"Aplicar " + s.nome}
            onChange={(ev) => muda(i, { marcado: ev.currentTarget.checked })}
          />
          <label>
            {s.nome}
            <input
              type="text"
              aria-label={s.nome}
              value={s.valor}
              onChange={(ev) => muda(i, { valor: ev.currentTarget.value })}
            />
            {s.digitado && s.digitado !== s.valor.trim() ? (
              <small className="profiles-note">
                {'Já preenchido manualmente: "' + s.digitado + '". Marque para substituir.'}
              </small>
            ) : null}
          </label>
        </div>
      ))}
      {lista.length && faltam.length ? (
        <p className="profiles-note">{"Não identificado: " + faltam.join(", ") + "."}</p>
      ) : null}
      {leitura.text.trim() && saude ? (
        <details className="occurrences-raw">
          <summary>Ver texto lido</summary>
          <pre>{leitura.text.trim().slice(0, 4000)}</pre>
        </details>
      ) : null}
    </Janela>
  );
}
