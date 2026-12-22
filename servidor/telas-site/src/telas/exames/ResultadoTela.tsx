import { useRef, useState } from "react";
import { Abas, PainelDaAba } from "../../componentes/Abas.tsx";
import { ParametrosDoDp } from "../../componentes/ParametrosDoDp.tsx";
import { SecaoLista } from "../../componentes/SecaoLista.tsx";
import { hoje } from "../../site/formato.ts";
import { site } from "../../site/globais.ts";
import { useLoja } from "../../site/loja.ts";
import type { ControlePorCargo } from "../tipos-exame/PorCargo.tsx";
import type { ControleExames } from "./controle.ts";
import { ListaDeExames } from "./Historico.tsx";
import * as R from "./regras.ts";
import * as V from "./vencimento.ts";
import { PorColaborador, ResumoExames, type Filtro } from "./Vencimentos.tsx";

// DES - Resultado de Exames (Rodrigo, espec. de Gestão de Pessoas, seção 6; Marco, 21/12/2026): o que vem depois da guia, em duas
// abas. Resultados: o que fazer agora e a lista dos exames, em que cada um abre com as ações dele (apto ou não apto, ASO e a
// continuação da admissão ou do desligamento). Vencimentos: o vencimento de cada pessoa, com a linha do tempo.

/** O aviso do exame periódico muda aqui (15/12/2026, antes na tela DES - Parâmetros do DP): no fim da página, fora das abas. */
const GRUPOS_PARAMETRO = ["exames"] as const;

type Aba = "resultados" | "vencimentos";
const ABAS: readonly (readonly [Aba, string])[] = [
  ["resultados", "Resultados"],
  ["vencimentos", "Vencimentos"],
];

export function ResultadoTela({ ctl, cargo }: { ctl: ControleExames; cargo: ControlePorCargo }) {
  const { aviso: avisoDaTela } = useLoja(ctl.loja);
  const avisoDias = useLoja(cargo.loja).avisoDias;
  const [aba, setAba] = useState<Aba>("resultados");
  const [filtro, mudarFiltro] = useState<Filtro>({ situacao: "", busca: "" });
  const secao = useRef<HTMLDivElement>(null);
  const { P } = ctl;
  // Sem a permissão de saúde o servidor não manda exame nenhum: o resumo e o vencimento não aparecem (a lista diz por quê).
  const saude = P.podeVerSaude();
  const todos = saude ? ctl.exames() : [];
  const vivos = todos.filter(R.noResultado);
  // A antecedência é o parâmetro do DP (no fim desta tela); até a primeira leitura dos exames por cargo, o padrão dele (30 dias).
  const aviso = avisoDias ?? 30;
  const vencimentos = saude ? V.vencimentoPorPessoa(P.get().people, todos, hoje(), aviso) : [];
  const asoParaConferir = vivos.filter((x) => x.aso && !x.aso.checkedAt);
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
        rotulo="Resultado de Exames"
        abas={ABAS}
        atual={aba}
        aoTrocar={setAba}
        classe="exames-abas"
      />
      <PainelDaAba prefixo="exames" chave="resultados" atual={aba}>
        <p className="profiles-note exames-aviso" role="status">
          {avisoDaTela}
        </p>
        {saude && vencimentos.length ? (
          <ResumoExames lista={vencimentos} aviso={aviso} aoVer={ver} asoParaConferir={asoParaConferir} />
        ) : null}
        <SecaoLista titulo="Exames" corpo="livre" contagem={{ total: vivos.length, um: "exame", varios: "exames" }}>
          <ListaDeExames
            ctl={ctl}
            tela="resultado"
            saude={saude}
            todos={vivos}
            vazio={
              <div className="compras-vazio exames-vazio">
                <b>Nenhum exame lançado ainda.</b>
                <p>O exame aparece aqui quando a guia é salva em DES - Emissão da Guia.</p>
                <button className="btn secondary" type="button" onClick={() => site().showExams?.()}>
                  Abrir a Emissão da Guia
                </button>
              </div>
            }
          />
        </SecaoLista>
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
      <ParametrosDoDp grupos={GRUPOS_PARAMETRO} />
    </>
  );
}
