import { useRef } from "react";
import { site, type Pessoa } from "../../site/globais.ts";
import { SecaoLista } from "../../componentes/SecaoLista.tsx";
import { LinhaLista, Numero } from "../../componentes/LinhaLista.tsx";
import { etapaAtual } from "../pessoas/regras.ts";
import type { ControleColaboradores } from "./controle.ts";
import { blocosDaPasta } from "./pasta.ts";

// A "pasta" do colaborador no alto da ficha (10/12/2026, pedido do Marco): um bloco por assunto, com a contagem, que leva à seção da
// ficha (rola até ela e põe o foco no título). Os dados são os mesmos que as seções de baixo leem do site, pelo id da pessoa.

function documentos(p: Pessoa) {
  const D = site().CicluzDocuments;
  if (!D) return null;
  let feitos = 0,
    na = 0,
    revisao = 0;
  const cats = D.CATS.filter((c) => c.id !== "contrato");
  for (const c of cats) {
    const s = D.catState(p.id, c.id);
    if (s === "done") feitos++;
    else if (s === "na") na++;
    else if (s === "review") revisao++;
  }
  return { feitos, aplicaveis: cats.length - na, revisao };
}

export function Pasta({ ctl, p }: { ctl: ControleColaboradores; p: Pessoa }) {
  const raiz = useRef<HTMLDivElement>(null);
  const w = site();
  const { P } = ctl;
  const info = P.trialInfo(p);
  const blocos = blocosDaPasta({
    p,
    etapa: etapaAtual(P.stages(p)),
    periodo: p.trial
      ? {
          texto: info?.text ?? p.trial.status,
          alerta: !p.trial.decision && (info?.kind === "ended" || info?.kind === "today"),
        }
      : null,
    documentos: documentos(p),
    exames: P.get()
      .exams.filter((e) => e.personId === p.id)
      .sort((a, b) => String(b.date || b.createdAt).localeCompare(String(a.date || a.createdAt))),
    ocorrencias: (w.CicluzOccurrences?.list() || []).filter((r) => r.collaboratorId === p.id),
    avaliacoes: w.CicluzAvaliacoes?.evaluationsOf({ personId: p.id }) || [],
    podeVerSaude: P.podeVerSaude(),
    pecas: w.CicluzUniformStore?.pecasComColaborador(p.id) ?? 0,
    contratos: w.CicluzContracts?.versionsOf(p.id).length ?? 0,
  });
  /** Rola até a seção da ficha e põe o foco no título dela (o leitor de tela anuncia onde chegou). */
  const ir = (secao: string) => {
    const ficha = raiz.current?.closest(".people-file");
    const h = [...(ficha?.querySelectorAll<HTMLElement>("section.profiles-section > h3") ?? [])].find(
      (x) => x.textContent?.trim() === secao,
    );
    if (!h) return;
    h.tabIndex = -1;
    h.scrollIntoView({
      block: "start",
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
    });
    h.focus({ preventScroll: true });
  };
  return (
    <div className="dp-pasta" ref={raiz}>
      <SecaoLista titulo={"Pasta de " + p.name} contagem={{ total: blocos.length, um: "assunto", varios: "assuntos" }}>
        {blocos.map((b) => (
          <LinhaLista
            key={b.titulo}
            icone={b.icone}
            titulo={b.titulo}
            texto={b.texto}
            direita={<Numero valor={b.valor} alerta={b.alerta} />}
            aoClicar={() => ir(b.secao)}
            rotulo={b.titulo + " (" + b.valor + "): " + b.texto + " Ir para a seção " + b.secao + "."}
          />
        ))}
      </SecaoLista>
    </div>
  );
}
