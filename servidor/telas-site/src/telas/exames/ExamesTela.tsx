import { useRef, useState } from "react";
import { Abas, PainelDaAba } from "../../componentes/Abas.tsx";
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
const ABAS: readonly (readonly [Aba, string])[] = [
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
  return (
    <>
      <Abas
        prefixo="exames"
        rotulo="Exames Ocupacionais"
        abas={ABAS}
        atual={aba}
        aoTrocar={setAba}
        classe="exames-abas"
      />
      <PainelDaAba prefixo="exames" chave="exames" atual={aba}>
        {/* O que a guia ou o resultado acabou de gravar (com a guia aberta, o aviso aparece dentro dela). */}
        <p className="profiles-note exames-aviso" role="status">
          {ctl.form.hidden ? avisoDaGuia : ""}
        </p>
        {saude && vencimentos.length ? (
          <ResumoExames lista={vencimentos} aviso={aviso} aoVer={ver} asoParaConferir={asoParaConferir} />
        ) : null}
        <Historico ctl={ctl} saude={saude} todos={todos} />
      </PainelDaAba>
      <PainelDaAba prefixo="exames" chave="vencimentos" atual={aba}>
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
      </PainelDaAba>
      <PainelDaAba prefixo="exames" chave="cargo" atual={aba}>
        <PorCargo ctl={cargo} />
      </PainelDaAba>
      <ParametrosDoDp grupos={GRUPOS_PARAMETRO} />
      <JanelaDoExame ctl={ctl} />
    </>
  );
}
