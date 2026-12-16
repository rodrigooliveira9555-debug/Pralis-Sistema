import { useRef, useState, type KeyboardEvent } from "react";
import { hoje } from "../../site/formato.ts";
import { useLoja } from "../../site/loja.ts";
import { ParametrosDoDp } from "../../componentes/ParametrosDoDp.tsx";
import type { ControleExames } from "./controle.ts";
import { Historico } from "./Historico.tsx";
import { JanelaDoExame } from "./Janelas.tsx";
import { PorCargo, type ControlePorCargo } from "./PorCargo.tsx";
import * as V from "./vencimento.ts";
import { PorColaborador, ResumoExames, type Filtro } from "./Vencimentos.tsx";

// Corpo de DES - Exames Ocupacionais (antes dist/exams.js e dist/dp/exames-cargo.js). Desde 15/12/2026 (Marco: "muita informação em
// todas as páginas", "trabalhar por etapa"), em três abas, uma coisa por vez: Exames (o que fazer agora e a lista, em que cada exame
// abre com as ações dele), Vencimentos (o vencimento de cada pessoa, com a linha do tempo) e Por cargo (periodicidade e sugestão de
// cada cargo). O formulário da guia não está aqui: tem raiz própria (Formulario.tsx), abre na janela de edição em cinco etapas.

/** O aviso do exame periódico muda aqui (15/12/2026, antes na tela DES - Parâmetros do DP): no fim da página, fora das abas. */
const GRUPOS_PARAMETRO = ["exames"] as const;

type Aba = "exames" | "vencimentos" | "cargo";
const ABAS: [Aba, string][] = [
  ["exames", "Exames"],
  ["vencimentos", "Vencimentos"],
  ["cargo", "Por cargo"],
];

export function ExamesTela({ ctl, cargo }: { ctl: ControleExames; cargo: ControlePorCargo }) {
  const { aviso: avisoDaGuia } = useLoja(ctl.loja);
  const avisoDias = useLoja(cargo.loja).avisoDias;
  const [aba, setAba] = useState<Aba>("exames");
  const [filtro, mudarFiltro] = useState<Filtro>({ situacao: "", busca: "" });
  const secao = useRef<HTMLDivElement>(null);
  const abas = useRef<HTMLDivElement>(null);
  const { P } = ctl;
  // Sem a permissão de saúde o servidor não manda exame nenhum: o resumo e o vencimento não aparecem (a lista diz por quê).
  const saude = P.podeVerSaude();
  const todos = saude ? ctl.exames() : [];
  // A antecedência é o parâmetro do DP (no fim desta tela); até a primeira leitura dos exames por cargo, o padrão dele (30 dias).
  const aviso = avisoDias ?? 30;
  const vencimentos = saude ? V.vencimentoPorPessoa(P.get().people, todos, hoje(), aviso) : [];
  const asoParaConferir = todos.filter((x) => x.scheduleStatus !== "Cancelado" && x.aso && !x.aso.checkedAt);
  // "Ver" do que fazer agora: abre Vencimentos já filtrado na situação.
  const ver = (s: V.Situacao) => {
    mudarFiltro({ situacao: s, busca: "" });
    setAba("vencimentos");
    requestAnimationFrame(() => {
      secao.current?.scrollIntoView({
        block: "start",
        behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
      });
      secao.current
        ?.querySelector<HTMLSelectElement>("select[aria-label='Situação do vencimento']")
        ?.focus({ preventScroll: true });
    });
  };
  // Setas do teclado andam entre as abas (o padrão das abas do site).
  const teclas = (ev: KeyboardEvent<HTMLDivElement>) => {
    const i = ABAS.findIndex(([k]) => k === aba);
    const j =
      ev.key === "ArrowRight"
        ? (i + 1) % ABAS.length
        : ev.key === "ArrowLeft"
          ? (i + ABAS.length - 1) % ABAS.length
          : ev.key === "Home"
            ? 0
            : ev.key === "End"
              ? ABAS.length - 1
              : -1;
    if (j < 0) return;
    ev.preventDefault();
    setAba(ABAS[j]![0]);
    abas.current?.querySelectorAll<HTMLButtonElement>("[role=tab]")[j]?.focus();
  };
  return (
    <>
      <div
        className="uniforms-tabs exames-abas"
        role="tablist"
        aria-label="Exames Ocupacionais"
        ref={abas}
        onKeyDown={teclas}
      >
        {ABAS.map(([k, rotulo]) => (
          <button
            key={k}
            className="uniforms-tab"
            type="button"
            role="tab"
            id={"exames-aba-" + k}
            aria-controls={"exames-painel-" + k}
            aria-selected={aba === k}
            tabIndex={aba === k ? 0 : -1}
            onClick={() => setAba(k)}
          >
            {rotulo}
          </button>
        ))}
      </div>
      <div
        className="uniforms-section"
        role="tabpanel"
        id="exames-painel-exames"
        aria-labelledby="exames-aba-exames"
        hidden={aba !== "exames"}
      >
        {/* O que a guia ou o resultado acabou de gravar (com a guia aberta, o aviso aparece dentro dela). */}
        <p className="profiles-note exames-aviso" role="status">
          {ctl.form.hidden ? avisoDaGuia : ""}
        </p>
        {saude && vencimentos.length ? (
          <ResumoExames lista={vencimentos} aviso={aviso} aoVer={ver} asoParaConferir={asoParaConferir} />
        ) : null}
        <Historico ctl={ctl} saude={saude} todos={todos} />
      </div>
      <div
        className="uniforms-section"
        role="tabpanel"
        id="exames-painel-vencimentos"
        aria-labelledby="exames-aba-vencimentos"
        hidden={aba !== "vencimentos"}
      >
        {saude ? (
          <PorColaborador
            lista={vencimentos}
            todos={todos}
            filtro={filtro}
            mudar={(f) => mudarFiltro((a) => ({ ...a, ...f }))}
            tituloRef={secao}
          />
        ) : (
          <p className="people-alert">
            Seu acesso não inclui dado de saúde (exames e ASO): o vencimento de cada pessoa não aparece.
          </p>
        )}
      </div>
      <div
        className="uniforms-section"
        role="tabpanel"
        id="exames-painel-cargo"
        aria-labelledby="exames-aba-cargo"
        hidden={aba !== "cargo"}
      >
        <PorCargo ctl={cargo} />
      </div>
      <ParametrosDoDp grupos={GRUPOS_PARAMETRO} />
      <JanelaDoExame ctl={ctl} />
    </>
  );
}
