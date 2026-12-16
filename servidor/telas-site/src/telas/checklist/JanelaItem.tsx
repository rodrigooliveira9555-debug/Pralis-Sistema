import { useState } from "react";
import type { ChecklistResposta, ItemChecklist, Processo, Responsavel } from "@cicluz/shared/dp/checklist.ts";
import type { Pessoa } from "../../site/globais.ts";
import { gravarItemChecklist } from "../../api/dp.ts";
import { Janela } from "../../componentes/Janela.tsx";
import { CampoData, Rotulo, useCampoData, useTexto } from "../../componentes/Campos.tsx";
import { gravacao, marcaFeito, temSituacaoManual, type ItemTela } from "./regras.ts";

const NOTA = {
  etapa: "A situação vem da própria etapa; aqui ficam o responsável, o prazo e a observação.",
  tela: "A situação vem da tela de origem; aqui ficam o responsável, o prazo e a observação.",
};

/** Janela do item: responsável, prazo, observação e, onde o item aceita, a situação marcada pelo DP. Grava no servidor com a versão. */
export function JanelaItem({
  pessoa,
  def,
  manual,
  responsaveis,
  processo,
  aoGravar,
  aoFechar,
  depois,
  abrir,
}: {
  pessoa: Pessoa;
  def: ItemTela;
  manual: ItemChecklist | null;
  responsaveis: Responsavel[];
  processo: Processo;
  aoGravar: (dados: ChecklistResposta, mensagem: string) => void;
  aoFechar: () => void;
  depois: () => void;
  /** A tela de origem do item (Exames, Período de Teste, Documentos, Uniformes…), quando ele tem uma. */
  abrir?: () => void;
}) {
  const feito = marcaFeito(def);
  const [situacao, setSituacao] = useState(manual?.situacao || "");
  const [responsavel, setResponsavel] = useState(manual?.responsavelId || "");
  const feitoEm = useCampoData(manual?.concluidoEm);
  const prazo = useCampoData(manual?.prazo);
  const obs = useTexto(manual?.observacao || "");
  const inativo = manual?.responsavelId && !responsaveis.some((r) => r.id === manual.responsavelId);

  const salvar = () => {
    const g = gravacao(
      {
        situacao: temSituacaoManual(def) ? situacao : null,
        concluidoEm: feitoEm.iso(),
        responsavelId: responsavel,
        prazo: prazo.iso(),
        observacao: obs.valor(),
      },
      manual?.versao ?? null,
    );
    if ("erro" in g) return g.erro;
    return gravarItemChecklist(pessoa.id, processo, def.id, g.corpo).then((r) => {
      if (r.erro !== undefined) return r.erro;
      aoGravar(r.dados, def.nome + " de " + pessoa.name + " salvo.");
      return null;
    });
  };

  return (
    <Janela titulo={def.nome + " — " + pessoa.name} salvar={salvar} aoFechar={aoFechar} depois={depois}>
      {temSituacaoManual(def) ? (
        <Rotulo nome="Situação">
          <select aria-label="Situação" value={situacao} onChange={(e) => setSituacao(e.currentTarget.value)}>
            <option value="">{feito ? "Pendente" : def.segue || "Segue a tela de origem"}</option>
            {feito ? <option value="entregue">Feito</option> : null}
            <option value="nao_aplicavel">Não aplicável</option>
          </select>
        </Rotulo>
      ) : null}
      {temSituacaoManual(def) ? (
        <CampoData nome="Data em que foi feito *" campo={feitoEm} escondido={situacao !== "entregue"} />
      ) : null}
      <Rotulo nome="Responsável pela pendência">
        <select
          aria-label="Responsável pela pendência"
          value={responsavel}
          onChange={(e) => setResponsavel(e.currentTarget.value)}
        >
          <option value="">Sem responsável</option>
          {responsaveis.map((r) => (
            <option key={r.id} value={r.id}>
              {r.nome}
            </option>
          ))}
          {inativo ? <option value={manual.responsavelId!}>Conta inativa</option> : null}
        </select>
      </Rotulo>
      <CampoData nome="Prazo" campo={prazo} />
      <Rotulo nome="Observação">
        <textarea ref={obs.ref} aria-label="Observação" rows={3} maxLength={500} />
      </Rotulo>
      {feito ? null : <p className="profiles-note">{def.fonte === "servidor" ? NOTA.etapa : NOTA.tela}</p>}
      {abrir ? (
        <div className="people-banner-tools">
          <button
            className="btn secondary"
            type="button"
            onClick={() => {
              aoFechar();
              abrir();
            }}
          >
            {"Abrir a tela de " + def.nome}
          </button>
        </div>
      ) : null}
    </Janela>
  );
}
