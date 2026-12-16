import { useRef } from "react";
import { temAviso } from "@cicluz/shared/dp/ocorrencias-aviso.ts";
import { tipoDoRotulo } from "@cicluz/shared/dp/ocorrencias-regras.ts";
import { Campo, Nota, Quadro } from "../../componentes/Etapas.tsx";
import * as A from "./anexos.ts";
import type { ControleOcorrencias, EstadoOcorrencias } from "./controle.ts";
import * as D from "./dados.ts";
import { QuadroDoSite } from "./Encaixe.tsx";
import * as R from "./regras.ts";
import { doSite } from "./site.ts";

// Etapas 3 e 4 do lançamento de ocorrência: o motivo, a observação (com o áudio), os anexos com a leitura do documento e os dados
// médicos (só de quem tem "Dado de saúde"); depois a situação, se foi comunicada, o aviso da falta e o atestado (peças do site).

type P = { ctl: ControleOcorrencias; e: EstadoOcorrencias };
const ICO = {
  olho: "M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z",
  trocar: "M4 4h11l5 5v11H4zM9 13l2 2 4-4",
  lixo: "M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3",
  clipe: "M21 12.5l-8.5 8.5a6 6 0 0 1-8.5-8.5L12.5 4a4 4 0 0 1 5.7 5.7L9.7 18.2a2 2 0 0 1-2.8-2.8L15 7.3",
  camera: "M3 8h4l2-3h6l2 3h4v12H3zM12 17a4 4 0 1 0 0-8 4 4 0 0 0 0 8z",
};
const ACEITA = ".jpg,.jpeg,.png,.pdf,image/jpeg,image/png,application/pdf";

export function EtapaMotivo({ ctl, e }: P) {
  const cfg = R.configDoTipo(e.tipo);
  const saude = D.dados().podeVerSaude;
  const nota = !saude
    ? "Clínica, CID, médico e CRM são dado de saúde: só quem edita pessoas e tem “Dado de saúde” liberado na conta vê e preenche. O que já estiver gravado é mantido."
    : e.lidos.length
      ? "Preenchido pela leitura do documento: " +
        R.MEDICOS.filter(([k]) => e.lidos.includes(k))
          .map(([, n]) => n)
          .join(", ") +
        ". Confira e corrija antes de salvar."
      : "Clínica, CID, médico e CRM: preenchimento manual ou pela leitura do documento anexado. CID não é exigido quando não constar no documento.";
  // Texto livre e códigos ficam como digitados: o site põe a inicial maiúscula ao sair do campo, e isso não vale aqui.
  const semMaiuscula = (ev: { stopPropagation(): void }) => ev.stopPropagation();
  return (
    <>
      <QuadroDoSite titulo="Motivo" nos={ctl.matriz ? [ctl.matriz.audioBox] : []} antes={2}>
        <Campo rotulo="Motivo declarado pelo colaborador" iconeDe="Motivo">
          <textarea
            rows={4}
            maxLength={1000}
            value={e.motivo}
            onBlur={semMaiuscula}
            onChange={(ev) => ctl.campo("motivo", ev.currentTarget.value)}
          />
        </Campo>
        <Campo rotulo="Observação" iconeDe="Observação">
          <textarea
            rows={3}
            maxLength={1000}
            data-texto-livre="1"
            value={e.observacao}
            onChange={(ev) => ctl.campo("observacao", ev.currentTarget.value)}
          />
        </Campo>
      </QuadroDoSite>
      <Anexos ctl={ctl} e={e} />
      <Quadro titulo="Dados do documento médico" visivel={!!cfg.medical}>
        {saude
          ? R.MEDICOS.map(([k, nome]) => (
              <Campo key={k} rotulo={nome} iconeDe={nome}>
                <input
                  type="text"
                  maxLength={k === "cid" ? 10 : k === "crm" ? 20 : 160}
                  placeholder={k === "cid" ? "Somente se constar no documento" : k === "crm" ? "Ex.: 12345-MG" : ""}
                  value={e.medico[k]}
                  onBlur={k === "cid" || k === "crm" ? semMaiuscula : undefined}
                  onChange={(ev) => ctl.medico(k, ev.currentTarget.value)}
                />
              </Campo>
            ))
          : null}
        <p className="profiles-note compras-largo" role="status">
          {nota}
        </p>
      </Quadro>
    </>
  );
}

function Anexos({ ctl, e }: P) {
  const escolher = useRef<HTMLInputElement>(null),
    camera = useRef<HTMLInputElement>(null),
    trocar = useRef<HTMLInputElement>(null),
    qual = useRef<number | null>(null);
  const T = doSite().CicluzOccTools;
  const tirarFoto = () =>
    T
      ? T.camera(
          (f) => A.adicionar(ctl, [f]),
          () => camera.current?.click(),
        )
      : camera.current?.click();
  const pegar = (ev: { currentTarget: HTMLInputElement }, troca?: number) => {
    const l = [...(ev.currentTarget.files || [])];
    ev.currentTarget.value = "";
    if (l.length) A.adicionar(ctl, troca === undefined ? l : l.slice(0, 1), troca);
  };
  return (
    <fieldset className="compras-fieldset compras-largo occurrences-attachments">
      <legend>Foto ou documento da ocorrência</legend>
      <div className="compras-largo occurrences-tools">
        <Redondo rotulo="Selecionar arquivo" d={ICO.clipe} fazer={() => escolher.current?.click()} />
        <Redondo rotulo="Usar câmera" d={ICO.camera} fazer={tirarFoto} />
      </div>
      <p className="profiles-note compras-largo">
        JPG, JPEG, PNG ou PDF, até 10 MB cada. Os arquivos não são enviados a servidores.
      </p>
      <div className="compras-largo occurrences-files">
        {e.anexos.length ? (
          e.anexos.map((a, i) => (
            <div key={a.id} className="occurrences-file">
              <div className="occurrences-preview">
                {a.type === "application/pdf" ? (
                  <span className="occurrences-pdf">
                    <b>PDF</b>
                  </span>
                ) : (
                  <img src={a.url} alt={"Pré-visualização de " + a.name} />
                )}
              </div>
              <div className="occurrences-file-info">
                <b>{a.name}</b>
                <small>{(a.type === "application/pdf" ? "PDF" : "Imagem") + " · " + R.tamanho(a.size)}</small>
              </div>
              <div className="occurrences-file-tools">
                <button
                  className="btn"
                  type="button"
                  disabled={!!e.lendo}
                  aria-busy={e.lendo?.id === a.id || undefined}
                  onClick={() => void A.analisar(ctl, a)}
                >
                  <span>
                    {e.lendo?.id === a.id
                      ? "Lendo documento…" + (e.lendo.pct ? " " + e.lendo.pct + "%" : "")
                      : "Analisar Documento"}
                  </span>
                </button>
                <Redondo
                  rotulo={"Visualizar " + a.name}
                  d={ICO.olho}
                  fazer={() => ctl.abrirJanela({ tipo: "arquivos", anexos: [a] })}
                />
                <Redondo
                  rotulo={"Substituir " + a.name}
                  d={ICO.trocar}
                  fazer={() => {
                    qual.current = i;
                    trocar.current?.click();
                  }}
                />
                <Redondo rotulo={"Remover " + a.name} d={ICO.lixo} fazer={() => A.remover(ctl, i)} />
              </div>
            </div>
          ))
        ) : (
          <p className="profiles-note">Nenhum arquivo anexado.</p>
        )}
      </div>
      <p className="profiles-note compras-largo" role="status">
        {e.avisoDosAnexos}
      </p>
      <input ref={escolher} type="file" accept={ACEITA} multiple hidden onChange={(ev) => pegar(ev)} />
      <input ref={camera} type="file" accept="image/*" capture="environment" hidden onChange={(ev) => pegar(ev)} />
      <input
        ref={trocar}
        type="file"
        accept={ACEITA}
        hidden
        onChange={(ev) => {
          if (qual.current !== null) pegar(ev, qual.current);
          qual.current = null;
        }}
      />
    </fieldset>
  );
}

export function EtapaSituacao({ ctl, e }: P) {
  const lista = R.ehDisciplinar(e.tipo) && ctl.fluxo().length ? ctl.fluxo() : R.SITUACOES;
  const situacoes = lista.map(([s]) => s);
  if (e.situacao && !situacoes.includes(e.situacao)) situacoes.push(e.situacao);
  const aviso = ctl.pecaAviso?.nodes || [],
    atestado = ctl.pecaAtestado?.nodes || [];
  // O aviso da falta e o atestado são só das faltas (09a e 09b); nos outros tipos, os quadros nem aparecem.
  const falta = temAviso(tipoDoRotulo(e.tipo) || "");
  return (
    <>
      <Quadro titulo="Situação">
        <Campo rotulo="Status da ocorrência *" iconeDe="Situação">
          <select value={e.situacao} onChange={(ev) => ctl.campo("situacao", ev.currentTarget.value)}>
            {situacoes.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </Campo>
        <Campo rotulo="Foi comunicado? *" iconeDe="Comunicado">
          <select value={e.comunicado} onChange={(ev) => ctl.campo("comunicado", ev.currentTarget.value)}>
            <option value="">Selecione</option>
            <option value="SIM">Sim</option>
            <option value="NÃO">Não</option>
          </select>
        </Campo>
      </Quadro>
      {aviso.length ? <QuadroDoSite titulo="Aviso da falta" nos={aviso} visivel={falta} /> : null}
      {atestado.length ? <QuadroDoSite titulo="Atestado" nos={atestado} visivel={falta} /> : null}
      {falta && !aviso.length && !atestado.length ? (
        <Nota>O aviso da falta e o atestado não carregaram: recarregue a página.</Nota>
      ) : null}
    </>
  );
}

const Redondo = ({ rotulo, d, fazer }: { rotulo: string; d: string; fazer: () => void }) => (
  <button className="shortcut-circle compras-redondo" type="button" title={rotulo} aria-label={rotulo} onClick={fazer}>
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d={d} />
    </svg>
  </button>
);
