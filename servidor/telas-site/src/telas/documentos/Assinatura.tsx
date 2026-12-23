import { useRef, useState } from "react";
import { Botao } from "../../componentes/Basicos.tsx";
import { CampoData, Rotulo, useCampoData, useTexto } from "../../componentes/Campos.tsx";
import { Janela } from "../../componentes/Janela.tsx";
import { abrirJanela } from "../../componentes/Janelas.tsx";
import { useNosDoSite } from "../../componentes/NoDoSite.ts";
import { dataBR, hoje } from "../../site/formato.ts";
import { site, type Pessoa } from "../../site/globais.ts";
import { nomeDaSessao } from "../../site/sessao.ts";
import { Termos } from "../colaboradores/Pecas.tsx";
import { ACEITOS, receberArquivo } from "./arquivos.ts";
import { enderecoDoModelo, MODELOS, type Categoria } from "./categorias.ts";
import { coletada, guardarAnterior, mudarRegistro, NAO_SALVOU } from "./dados.ts";
import { useEntrada } from "./Janelas.tsx";
import { andamento, FISICA, FORMAS, type AssinaturaExterna, type Registro } from "./regras.ts";

// Assinatura e andamento de um registro. Física: preparar, visualizar, imprimir, coletar, anexar, conferir. Eletrônica: integração futura;
// aqui só se prepara a solicitação e se registra à mão o que um serviço externo já assinou. Imprimir não assina; anexar não confere; não há
// link, assinatura nem envio de mentira.

const MODALIDADES = [
  "Assinatura eletrônica simples",
  "Assinatura eletrônica avançada",
  "Assinatura eletrônica qualificada",
];
const SITUACAO = {
  prepared: "Preparada — aguardando integração com o serviço de assinatura",
  external: "Assinada em serviço externo — aguardando conferência",
};
type Mudar = (mudar: (r: Registro) => void, texto: string) => boolean;
type Alvo = { p: Pessoa; cat: Categoria; r: Registro; mudar: Mudar };

export function Assinatura({ p, cat, r, consulta }: { p: Pessoa; cat: Categoria; r: Registro; consulta: boolean }) {
  const mudar: Mudar = (f, texto) => mudarRegistro(p.id, cat, r.id, f, texto);
  const alvo = { p, cat, r, mudar };
  const forma = r.signMode || FISICA;
  const modelo = MODELOS[cat.id];
  const { passos, atual } = andamento(r, !!modelo);
  return (
    <section className="docs-sign">
      <h4 className="people-subtitle">Assinatura e andamento</h4>
      <LinhaDoTempo key={passos.map((x) => x.label + x.state).join()} passos={passos} atual={atual} />
      <label className="docs-sign-mode">
        Forma de assinatura
        <select
          aria-label="Forma de assinatura"
          disabled={consulta || undefined}
          value={forma}
          onChange={(e) => {
            const nova = e.currentTarget.value;
            mudar((x) => (x.signMode = nova), "forma de assinatura definida: " + nova + ".");
          }}
        >
          {FORMAS.map((f) => (
            <option key={f} value={f}>
              {f}
            </option>
          ))}
        </select>
      </label>
      {forma === FISICA ? <Fisica {...alvo} consulta={consulta} /> : <Externa {...alvo} consulta={consulta} />}
    </section>
  );
}

function LinhaDoTempo({ passos, atual }: { passos: ReturnType<typeof andamento>["passos"]; atual: number }) {
  const marca = useRef<HTMLSpanElement>(null);
  useNosDoSite(
    () => {
      const S = (window as unknown as { CicluzStepper?: { create(o: object): { el: HTMLElement } } }).CicluzStepper;
      return [S?.create({ layout: "timeline", label: "Andamento do documento", steps: passos, current: atual }).el];
    },
    (nos) => marca.current!.after(...nos),
  );
  return <span ref={marca} hidden />;
}

/** Botão do andamento: na consulta fica desligado, com o motivo na dica. */
const Acao = (p: { rotulo: string; consulta: boolean; desligado?: boolean; onClick: () => void }) => (
  <Botao
    key={p.rotulo}
    secundario
    desligado={p.consulta || !!p.desligado}
    dica={p.consulta ? "Somente consulta" : undefined}
    onClick={p.onClick}
  >
    {p.rotulo}
  </Botao>
);

function Fisica({ consulta, ...alvo }: Alvo & { consulta: boolean }) {
  const { cat, r, mudar } = alvo;
  const modelo = MODELOS[cat.id];
  const abrir = () => window.open(enderecoDoModelo(modelo!.pdf), "_blank", "noopener");
  const impresso = r.printedAt ? "Impressão registrada em " + dataBR(r.printedAt.slice(0, 10)) : "Registrar impressão";
  const coleta = r.signedCollectedAt
    ? "Assinatura coletada em " + dataBR(r.signedCollectedAt)
    : "Registrar assinatura coletada";
  return (
    <>
      {modelo ? null : (
        <p className="profiles-note">
          Não há modelo da empresa para este documento: imprima o documento recebido pela empresa e registre as etapas.
        </p>
      )}
      <div className="people-banner-tools docs-actions">
        <Acao
          rotulo="Visualizar modelo"
          consulta={consulta}
          desligado={!modelo}
          onClick={() => {
            abrir();
            mudar((x) => (x.viewedAt = new Date().toISOString()), "modelo visualizado.");
          }}
        />
        <Acao rotulo="Imprimir" consulta={consulta} desligado={!modelo} onClick={abrir} />
        <Acao
          key={impresso}
          rotulo={impresso}
          consulta={consulta}
          desligado={!!r.printedAt}
          onClick={() =>
            mudar((x) => {
              x.printedAt = new Date().toISOString();
              x.printedBy = nomeDaSessao();
            }, "impressão registrada (não significa assinado).")
          }
        />
        <Acao
          key={coleta}
          rotulo={coleta}
          consulta={consulta}
          desligado={!!r.signedCollectedAt}
          onClick={() => abrirJanela((fechar) => <Coletada {...alvo} aoFechar={fechar} />)}
        />
      </div>
    </>
  );
}
function Coletada({ p, mudar, aoFechar }: Alvo & { aoFechar: () => void }) {
  const [aoAbrir] = useState(hoje);
  const data = useCampoData(aoAbrir);
  const salvar = () => {
    const iso = data.iso();
    if (!iso) return "Informe a data (DD/MM/AAAA).";
    if (iso > hoje()) return "A data não pode ser futura.";
    return mudar((x) => (x.signedCollectedAt = iso), coletada(iso)) ? null : NAO_SALVOU;
  };
  return (
    <Janela
      porExtenso
      titulo={"Assinatura coletada — " + p.name}
      rotuloSalvar="Registrar"
      salvar={salvar}
      aoFechar={aoFechar}
    >
      <CampoData nome="Data em que a assinatura foi coletada *" campo={data} />
      <p className="profiles-note">
        Isso só registra que a via foi assinada. O documento só conta como concluído depois de anexar o arquivo e
        conferir.
      </p>
    </Janela>
  );
}

function Externa({ consulta, ...alvo }: Alvo & { consulta: boolean }) {
  const { p, cat, r } = alvo;
  const e = r.esign;
  const preparar = e ? "Atualizar solicitação preparada" : "Preparar solicitação";
  const evidencias = e?.evidence
    ? e.evidence.name + (e.evidenceNote ? " · " + e.evidenceNote : "")
    : e?.evidenceNote || "";
  return (
    <>
      <p className="profiles-note">
        Assinatura eletrônica — integração futura. Nenhum serviço está ligado e nenhum link é gerado: aqui se prepara a
        solicitação e se registra à mão o documento assinado por um serviço externo.
      </p>
      <Termos
        linhas={[
          ["Documento", cat.name + (r.label ? " — " + r.label : "")],
          ["Colaborador", p.name],
          ["Signatário", e?.signer ?? ""],
          ["E-mail ou telefone", e?.contact ?? ""],
          ["Modalidade", e?.modality ?? ""],
          ["Situação", e ? (e.status ? SITUACAO[e.status] : "") : "Não preparada"],
          ["Identificador externo", e?.externalId ?? ""],
          ["Data da assinatura", e?.signedAt ? dataBR(e.signedAt) : ""],
          ["Arquivo final", e?.finalFile?.name ?? ""],
          ["Evidências", evidencias],
        ]}
      />
      <div className="people-banner-tools docs-actions">
        <Acao
          key={preparar}
          rotulo={preparar}
          consulta={consulta}
          onClick={() => abrirJanela((fechar) => <Preparar {...alvo} aoFechar={fechar} />)}
        />
        <Acao
          rotulo="Registrar assinatura feita em serviço externo"
          consulta={consulta}
          onClick={() => abrirJanela((fechar) => <RegistrarExterna {...alvo} aoFechar={fechar} />)}
        />
      </div>
    </>
  );
}
function Preparar({ p, cat, r, mudar, aoFechar }: Alvo & { aoFechar: () => void }) {
  const cadastro = site().CicluzPeople?.byId(p.id);
  const signatario = useEntrada(r.esign?.signer || p.name || "");
  const contato = useEntrada(r.esign?.contact || cadastro?.email || cadastro?.whatsapp || "");
  const modalidade = useRef<HTMLSelectElement>(null);
  const salvar = () => {
    const signer = signatario.valor(),
      contact = contato.valor(),
      modality = modalidade.current!.value;
    if (!signer || !contact) return "Informe o signatário e o e-mail ou telefone.";
    const ok = mudar(
      (x) => {
        const status = x.esign?.signedAt ? x.esign.status : "prepared";
        x.esign = {
          ...x.esign,
          signer,
          contact,
          modality,
          ...(status ? { status } : {}),
          preparedAt: new Date().toISOString(),
          preparedBy: nomeDaSessao(),
        };
      },
      "solicitação de assinatura eletrônica preparada (" + modality + "); integração futura.",
    );
    return ok ? null : NAO_SALVOU;
  };
  return (
    <Janela
      porExtenso
      titulo={"Preparar assinatura eletrônica — " + p.name}
      rotuloSalvar="Salvar solicitação"
      salvar={salvar}
      aoFechar={aoFechar}
    >
      <Rotulo nome="Signatário *">
        <input ref={signatario.ref} maxLength={100} aria-label="Signatário" />
      </Rotulo>
      <Rotulo nome="Contato do signatário (e-mail ou celular) *">
        <input
          ref={contato.ref}
          maxLength={100}
          data-texto-livre="1"
          aria-label="Contato do signatário (e-mail ou celular)"
        />
      </Rotulo>
      <Rotulo nome="Modalidade de assinatura *">
        <select
          ref={modalidade}
          aria-label="Modalidade de assinatura"
          defaultValue={r.esign?.modality || MODALIDADES[0]}
        >
          {MODALIDADES.map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </select>
      </Rotulo>
      <p className="profiles-note">
        {"Documento: " + cat.name + (r.label ? " — " + r.label : "") + " · Colaborador: " + p.name + "."}
      </p>
    </Janela>
  );
}

function RegistrarExterna({ p, r, mudar, aoFechar }: Alvo & { aoFechar: () => void }) {
  const e: AssinaturaExterna = r.esign ?? {};
  const identificador = useEntrada(e.externalId);
  const [aoAbrir] = useState(hoje);
  const data = useCampoData(e.signedAt || aoAbrir);
  const final = useRef<HTMLInputElement>(null);
  const evidencia = useRef<HTMLInputElement>(null);
  const obs = useTexto(e.evidenceNote ?? "");
  const salvar = async () => {
    const externalId = identificador.valor(),
      iso = data.iso();
    const arquivo = final.current!.files?.[0],
      relatorio = evidencia.current!.files?.[0],
      evidenceNote = obs.valor().trim();
    const erros: string[] = [];
    if (!externalId) erros.push("Informe o identificador externo.");
    if (!iso) erros.push("Informe a data da assinatura.");
    else if (iso > hoje()) erros.push("A data da assinatura não pode ser futura.");
    if (!arquivo) erros.push("Anexe o arquivo final assinado.");
    if (erros.length || !arquivo) return erros.join(" ");
    const a = await receberArquivo(arquivo);
    if ("erro" in a) return a.erro;
    const b = relatorio ? await receberArquivo(relatorio) : null;
    if (b && "erro" in b) return b.erro;
    const ok = mudar(
      (x) => {
        if (x.files?.length) guardarAnterior(x, "substituído");
        Object.assign(x, {
          files: [a.ficha],
          receivedAt: hoje(),
          checkedAt: null,
          checkedBy: "",
          origin: "Assinatura eletrônica (serviço externo)",
        });
        x.esign = {
          ...x.esign,
          externalId,
          signedAt: iso,
          finalFile: a.ficha,
          evidence: b?.ficha ?? x.esign?.evidence ?? null,
          evidenceNote,
          status: "external",
          registeredAt: new Date().toISOString(),
          registeredBy: nomeDaSessao(),
        };
      },
      "assinatura eletrônica registrada manualmente (identificador " + externalId + "); aguardando conferência.",
    );
    return ok ? null : NAO_SALVOU;
  };
  return (
    <Janela
      porExtenso
      titulo={"Registrar assinatura externa — " + p.name}
      rotuloSalvar="Registrar assinatura"
      salvar={salvar}
      aoFechar={aoFechar}
    >
      <p className="profiles-note">
        Use só quando o documento foi realmente assinado em um serviço externo. Sem o arquivo final e o identificador,
        nada é registrado como assinado.
      </p>
      <Rotulo nome="Identificador externo *">
        <input ref={identificador.ref} maxLength={120} data-texto-livre="1" aria-label="Identificador externo" />
      </Rotulo>
      <CampoData nome="Data da assinatura *" campo={data} />
      <CampoArquivo nome="Arquivo final assinado *" campo={final} />
      <CampoArquivo nome="Evidências (relatório/certificado, opcional)" campo={evidencia} />
      <Rotulo nome="Observações das evidências">
        <textarea ref={obs.ref} rows={2} aria-label="Observações das evidências" />
      </Rotulo>
    </Janela>
  );
}
/** Campo de arquivo das telas de Gestão de Pessoas. */
export const CampoArquivo = ({ nome, campo }: { nome: string; campo: React.RefObject<HTMLInputElement | null> }) => (
  <Rotulo nome={nome}>
    <input ref={campo} type="file" accept={ACEITOS.join(",")} aria-label={nome} />
  </Rotulo>
);
