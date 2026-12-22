import type { ReactNode } from "react";
import { site } from "../../site/globais.ts";
import { dataBR } from "../../site/formato.ts";
import * as R from "./regras.ts";
import type { GuiaDeExame, Unidade } from "./tipos.ts";

// A guia de encaminhamento como folha (guide() do antigo dist/exams.js): o prestador, a empresa com a área do carimbo, o colaborador,
// a troca de função (se houver), o exame, o responsável com a assinatura desenhada e o rodapé do prestador. Usada na pré-visualização
// do formulário e nos detalhes do exame.

const Linha = ({ k, v }: { k: string; v: string | undefined }) => (
  <div className="exams-guide-row">
    <span>{k}</span>
    <b>{v || "—"}</b>
  </div>
);
const Bloco = ({ titulo, children }: { titulo: string; children: ReactNode }) => (
  <section className="exams-guide-block">
    <h4>{titulo}</h4>
    {children}
  </section>
);

export function Previa({
  e,
  u,
  nome,
  assinatura,
  preparos,
}: {
  e: GuiaDeExame;
  u: Unidade | null;
  /** Nome na guia (o do exame ou, sem ele, o do cadastro). */
  nome: string;
  assinatura: string | null;
  /** O que fazer antes de cada exame (DES - Tipos de Exame). */
  preparos: R.Preparo[];
}) {
  const w = site();
  const tel = (t: string) => (t ? w.CicluzPhoneBR!.mask(t) : "");
  const { company: c, snapshot: s, change: m } = e;
  return (
    <article className="exams-guide-sheet">
      <header className="exams-guide-top">
        <b>{u?.clinic.name || "Prestador não informado"}</b>
        <span>Guia de encaminhamento de exames</span>
      </header>
      <Bloco titulo="Empresa">
        <Linha k="Empresa" v={c.name} />
        <Linha k="CNPJ" v={c.cnpj ? R.mascaraCnpj(c.cnpj) : ""} />
        <Linha k="Autorizado por" v={c.authorizer} />
        <Linha k="Telefone" v={tel(c.authorizerPhone)} />
      </Bloco>
      <div className="exams-stamp">
        {c.name || c.cnpj ? (
          <>
            <b>{c.name || "Empresa não informada"}</b>
            <span>{c.cnpj ? "CNPJ " + R.mascaraCnpj(c.cnpj) : "CNPJ não informado"}</span>
          </>
        ) : (
          <span>Área do carimbo e número do CNPJ</span>
        )}
        <small>Representação visual para pré-visualização — não é carimbo oficial.</small>
      </div>
      <Bloco titulo="Colaborador">
        <Linha k="Nome" v={e.personName || nome} />
        <Linha k="Nascimento" v={dataBR(s.birthDate)} />
        <Linha k="CPF" v={s.cpf ? w.CicluzFieldRules!.cpfMask(s.cpf) : ""} />
        <Linha k="RG" v={s.rg} />
        <Linha k="Setor atual" v={s.sector} />
        <Linha k="Cargo atual" v={s.jobName} />
        <Linha k="Admissão" v={dataBR(s.admissionDate)} />
      </Bloco>
      {m.sector || m.jobName ? (
        <Bloco titulo="Se trocar de função e setor">
          <Linha k="Novo setor" v={m.sector} />
          <Linha k="Novo cargo" v={m.jobName} />
          <Linha k="CBO" v={m.cbo} />
        </Bloco>
      ) : null}
      <Bloco titulo="Exame">
        <Linha k="Tipo de exame clínico" v={e.type} />
        <Linha
          k="Exames complementares"
          v={e.complementary + (e.complementaryList?.length ? ": " + e.complementaryList.join(", ") : "")}
        />
        {preparos.map((p) => (
          <Linha key={p.exame} k={"Preparo — " + p.exame} v={p.preparo} />
        ))}
        <Linha k="Unidade" v={u ? u.label + " — " + u.address + ", " + u.city : ""} />
        <Linha k="Agendado para" v={e.date ? dataBR(e.date) + (e.time ? " às " + e.time : "") : ""} />
        <Linha k="Status" v={e.scheduleStatus} />
      </Bloco>
      <Bloco titulo="Responsável pelo encaminhamento">
        <div className="exams-guide-sign">
          {assinatura ? <img src={assinatura} alt="Assinatura desenhada (demonstração)" /> : null}
          <span>
            {(e.referrer.name || "Responsável pelo encaminhamento") +
              (e.referrer.date ? " · " + dataBR(e.referrer.date) : "")}
          </span>
        </div>
      </Bloco>
      <footer className="exams-guide-foot">
        <p>{u?.clinic.hours || ""}</p>
        <p>{u?.clinic.payment ? "Condições: " + u.clinic.payment : ""}</p>
        <p>
          {[
            u?.clinic.phone && "Telefone: " + u.clinic.phone,
            u?.clinic.mobile && "Celular: " + u.clinic.mobile,
            u?.clinic.site && "Site: " + u.clinic.site,
          ]
            .filter(Boolean)
            .join(" · ")}
        </p>
      </footer>
    </article>
  );
}
