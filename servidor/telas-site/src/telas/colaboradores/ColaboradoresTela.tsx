import { useLoja } from "../../site/loja.ts";
import { Janela } from "../../componentes/Janela.tsx";
import { Acompanhamento } from "./Acompanhamento.tsx";
import type { Aba, ControleColaboradores } from "./controle.ts";
import { Ficha } from "./Ficha.tsx";
import { Lista } from "./Lista.tsx";
import * as R from "./regras.ts";

// Corpo do DES - Cadastro Colaborador (antes dist/collaborators.js): a nota, as abas, os dois painéis e o quadro da ficha. Antes da
// primeira aba escolhida nada fica escondido (como o antigo ao carregar); a ficha esconde as abas e os painéis.

const NOTA =
  "Central do Departamento Pessoal neste navegador. Exames, ocorrências e uniformes aparecem na ficha pelo identificador do colaborador. Colaboradores marcados como demonstrativos vieram dos exemplos anteriores.";
const ABAS: [Aba, string][] = [
  ["list", "Colaboradores"],
  ["tracking", "Acompanhamento da admissão"],
];

export function ColaboradoresTela({ ctl }: { ctl: ControleColaboradores }) {
  const e = useLoja(ctl.loja);
  const escolhida = e.aba !== null;
  const naFicha = !!e.ficha;
  return (
    <>
      <div className="form-note">{NOTA}</div>
      <div className="uniforms-tabs" role="tablist" hidden={naFicha}>
        {ABAS.map(([k, rotulo]) => (
          <button
            key={k}
            className="uniforms-tab"
            type="button"
            role="tab"
            id={"collab-tab-" + k}
            aria-selected={escolhida ? e.aba === k : undefined}
            tabIndex={escolhida ? (e.aba === k ? 0 : -1) : undefined}
            onClick={() => ctl.selecionarAba(k)}
          >
            {rotulo}
          </button>
        ))}
      </div>
      <div
        className="uniforms-section"
        role="tabpanel"
        aria-labelledby="collab-tab-list"
        hidden={escolhida && (naFicha || e.aba !== "list")}
      >
        <Lista ctl={ctl} />
      </div>
      <div
        className="uniforms-section"
        role="tabpanel"
        aria-labelledby="collab-tab-tracking"
        hidden={escolhida && (naFicha || e.aba !== "tracking")}
      >
        <Acompanhamento ctl={ctl} />
      </div>
      <div className="uniforms-section people-file" hidden={escolhida && !naFicha}>
        {e.desenho ? <Ficha key={e.desenho.n} ctl={ctl} id={e.desenho.id} /> : null}
      </div>
      <JanelaDoColaborador ctl={ctl} />
    </>
  );
}

/** Janela aberta (confirmar ativação, inativar/reativar, ver o anexo), no fim do <body> como a antiga. */
function JanelaDoColaborador({ ctl }: { ctl: ControleColaboradores }) {
  const { janela } = useLoja(ctl.loja);
  if (!janela) return null;
  if (janela.tipo === "documento") {
    const { a } = janela;
    return (
      <Janela titulo={a.name} aoFechar={ctl.fecharJanela}>
        <figure className="occurrences-viewer">
          {a.type === "application/pdf" ? <iframe src={a.url} title={a.name} /> : <img src={a.url} alt={a.name} />}
        </figure>
      </Janela>
    );
  }
  const { p } = janela;
  if (janela.tipo === "ativar")
    return (
      <Janela
        titulo="Ativar colaborador?"
        salvar={() => ctl.P.activate(p.id)}
        rotuloSalvar="Ativar Colaborador"
        aoFechar={ctl.fecharJanela}
        depois={janela.depois}
      >
        <p className="uniforms-confirm-text">{R.textoAtivar(p)}</p>
      </Janela>
    );
  const { inativo } = janela;
  return (
    <Janela
      titulo={inativo ? "Marcar como inativo?" : "Reativar colaborador?"}
      salvar={() => ctl.P.setInactive(p.id, inativo)}
      rotuloSalvar="Confirmar"
      aoFechar={ctl.fecharJanela}
      depois={ctl.repintar}
    >
      <p className="uniforms-confirm-text">{R.textoInativo(p, inativo)}</p>
    </Janela>
  );
}
