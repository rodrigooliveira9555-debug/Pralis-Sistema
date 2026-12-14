import { useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { BotaoAdicionarItem } from "../../componentes/AcoesDaLista.tsx";
import { valorInicial } from "../../componentes/JanelaDoSite.tsx";
import { Interruptor, Linha, LinhaDe, Quadro, Secao } from "./pecas.tsx";
import type * as R from "./regras.ts";
import type { Escolha } from "./site.ts";
import type { Controle } from "./tela.tsx";

// VND - Grupos de Vendas › subgrupo (antes no edit() de dist/groups.js): o horário de funcionamento (P-64 E1), o equipamento do
// patrimônio com o nome da máquina e o nome histórico (P-64 E2) e o fechamento às cegas. O computerId antigo continua gravado como
// estava (nada se perde) até a E4.

/** O que o salvar lê do subgrupo de vendas. */
export type LeituraDeVendas = {
  horario: () => string;
  equip: () => string;
  nomeMaq: () => HTMLInputElement;
  nomeHistorico: () => string;
  aCegas: () => boolean;
};

type Props = { ctl: Controle; item: R.No | null; registrar: (l: LeituraDeVendas) => void };

const NOTA_HORARIO =
  "Este horário vale para a Abertura de Caixa. Os caixas PDV nascem com as faixas de Seg a Sex, Sáb e Feriado copiadas de " +
  "Horários Empresa; para mudar, edite o horário aqui. Sem horário escolhido, vale o de Configurações › Empresa › Horários Empresa " +
  "para o dia da semana.";

export function VendasDoSubgrupo({ ctl, item, registrar }: Props) {
  const { p, cfg } = ctl;
  const faixas = useRef<HTMLDivElement>(null);
  const nomeMaq = useRef<HTMLInputElement | null>(null);
  const [cego, setCego] = useState(item ? item.aCegas !== false : true);
  const cegoAgora = useRef(cego);
  cegoAgora.current = cego;
  // As escolhas que abrem na linha são do site; o horário e o bem mudam pelo "change" delas.
  const [nos] = useState(() => {
    const UX = p.ux()!;
    const HF = p.horarios();
    const SV = p.patrimonio();
    const resumoH = (h: { faixas?: { dias: string[]; abre: string; fecha: string }[] }) =>
      (h.faixas || []).map((f) => HF!.textoDaFaixa(f)).join(" · ");
    const horario = UX.escolhaNaLinha({
      rotulo: "Horário de funcionamento",
      modelo: "transferencia",
      valor: item?.horarioId || "",
      textoVazio: "Selecione o horário",
      rotuloBusca: "Buscar horário",
      vazio: "Nenhum horário cadastrado em VND - Horário de Funcionamento.",
      itens: () =>
        (HF ? HF.itens() : [])
          .filter((h) => h.ativo !== false || h.id === item?.horarioId)
          .map((h) => ({
            id: h.id,
            nome: h.nome,
            detalhe: (h.ativo === false ? "Inativo · " : "") + resumoH(h),
            html: HF!.selo(h),
            cor: cfg.color,
          })),
    });
    UX.notaNaLinha(
      horario,
      Object.assign(document.createElement("small"), { className: "profiles-note", textContent: NOTA_HORARIO }),
    );
    const equip = UX.escolhaNaLinha({
      rotulo: "Equipamento (patrimônio)",
      modelo: "transferencia",
      valor: item?.patrimonioId || "",
      textoVazio: "Selecione o bem",
      rotuloBusca: "Buscar bem",
      vazio: "Nenhum bem cadastrado em RET - Patrimônios.",
      itens: () =>
        (SV ? SV.bensParaEquipamento(item?.patrimonioId) : []).map((b) => ({
          id: b.id,
          nome: b.nome,
          detalhe: [b.ativo ? "" : "Inativo", b.tipo, b.nomeMaquina || "Sem nome da máquina"]
            .filter(Boolean)
            .join(" · "),
          sigla: "RET",
          cor: "#2563eb",
        })),
    });
    const VD = p.vendasPdv();
    const nomesDaApi = () =>
      [
        ...new Map(
          ((VD && VD.estado && VD.estado.opcoes && VD.estado.opcoes.pdvs) || []).map((x) => [
            String(x.nome || "").trim(),
            x,
          ]),
        ).entries(),
      ]
        .filter(([n]) => n)
        .sort((a, c) => a[0].localeCompare(c[0], "pt-BR"));
    const nomeHist = UX.escolhaNaLinha({
      rotulo: "Nome histórico da máquina",
      modelo: "transferencia",
      valor: item?.nomeHistorico || "",
      textoVazio: "Igual ao nome atual",
      rotuloBusca: "Buscar nome",
      vazio: "A API de vendas ainda não trouxe nomes de máquina.",
      itens: () => {
        const base = [{ id: "--", nome: "Igual ao nome atual", detalhe: "Sem nome histórico" }];
        const nomes = nomesDaApi();
        const atualH = item?.nomeHistorico || "";
        if (atualH && !nomes.some(([n]) => n === atualH))
          base.push({ id: atualH, nome: atualH, detalhe: "Não aparece nas vendas lidas" });
        return base.concat(
          nomes.map(([n, x]) => ({
            id: n,
            nome: n,
            detalhe: x && x.ativo === false ? "Inativo nas vendas" : "Aparece nas vendas",
          })),
        );
      },
    });
    if (VD && VD.carregarOpcoes && !((VD.estado?.opcoes?.pdvs || []) as unknown[]).length)
      VD.carregarOpcoes().catch(() => {});
    return { horario, equip, nomeHist };
  });
  const [horarioId, setHorarioId] = useState<string>(nos.horario.value);
  const [bem, setBem] = useState<string>(nos.equip.value);
  registrar({
    horario: () => nos.horario.value,
    equip: () => nos.equip.value,
    nomeMaq: () => nomeMaq.current!,
    nomeHistorico: () => nos.nomeHist.value,
    aCegas: () => cegoAgora.current,
  });

  useLayoutEffect(() => {
    const aoHorario = () => flushSync(() => setHorarioId(nos.horario.value));
    const aoBem = () => {
      const SV = p.patrimonio();
      nomeMaq.current!.value = SV ? SV.nomeDaMaquina(nos.equip.value) : "";
      nomeMaq.current!.setCustomValidity("");
      flushSync(() => setBem(nos.equip.value));
    };
    nos.horario.addEventListener("change", aoHorario);
    nos.equip.addEventListener("change", aoBem);
    return () => {
      nos.horario.removeEventListener("change", aoHorario);
      nos.equip.removeEventListener("change", aoBem);
    };
  }, [nos, p]);
  // As faixas do horário escolhido, em cartões (Washington, 01/12/2026), e a linha do nome histórico, que só aparece com um bem.
  // Os cartões são uma raiz React própria (flushSync), que não desenha dentro do desenho desta: entram logo depois dele.
  useLayoutEffect(() => {
    let valendo = true;
    queueMicrotask(() => {
      if (!valendo || !faixas.current) return;
      const HF = p.horarios();
      const hx = HF ? HF.itens().find((x) => x.id === horarioId) : null;
      faixas.current.replaceChildren(...(hx && HF!.cartoesDasFaixas ? [HF!.cartoesDasFaixas(hx)] : []));
    });
    return () => {
      valendo = false;
    };
  }, [horarioId, p]);
  useLayoutEffect(() => {
    nos.nomeHist.hidden = !bem;
  }, [bem, nos]);

  const HF = p.horarios();
  const novoBem = () => {
    const aba = window.open("/novo/patrimonios/novo?janela=1", "_blank");
    const UI = p.ux();
    if (!aba) {
      if (UI && UI.avisar)
        UI.avisar("O navegador bloqueou a aba do cadastro do bem. Permita abrir janelas e tente de novo.");
      return;
    }
    // 09/12/2026 (Patrimônio, parte 6): ao salvar, a aba avisa esta janela (postMessage, mesma origem) e fecha; aqui os bens são relidos
    // e o novo já fica escolhido, sem perder o que está sendo preenchido.
    const aoMsg = async (e: MessageEvent) => {
      if (e.origin !== location.origin || !e.data || e.data.tipo !== "cicluz-bem-salvo") return;
      window.removeEventListener("message", aoMsg);
      try {
        const api = p.patrimonioApi();
        if (api) await api.atualizar();
      } catch {
        /* segue com o que tem */
      }
      (nos.equip as Escolha).value = e.data.id as never;
      if (UI && UI.avisar) UI.avisar("Bem cadastrado e escolhido.");
    };
    window.addEventListener("message", aoMsg);
  };
  return (
    <>
      <Secao
        titulo="Horário de funcionamento"
        pecas={[
          <Quadro
            key="q"
            pecas={[
              HF && HF.novo ? (
                <div key="novo" className="compras-form-rodape compras-item-acoes">
                  <BotaoAdicionarItem
                    rotulo="Novo horário"
                    aoAdicionar={() =>
                      HF.novo!((h) => {
                        if (h) (nos.horario as Escolha).value = h.id as never;
                      })
                    }
                  />
                </div>
              ) : null,
              nos.horario,
            ]}
          />,
          <div key="faixas" ref={faixas} />,
        ]}
      />
      <Secao
        titulo="Dados do equipamento"
        pecas={[
          <Quadro
            key="q"
            pecas={[
              nos.equip,
              <div key="novo" className="compras-form-rodape compras-item-acoes">
                <BotaoAdicionarItem rotulo="Novo bem" aoAdicionar={novoBem} />
              </div>,
              <LinhaDe key="maq" rotulo="Nome da máquina" hidden={!bem}>
                <input
                  type="text"
                  maxLength={60}
                  placeholder="Ex.: TNP-PC-CXPDV-1"
                  data-texto-livre="1"
                  disabled={!bem}
                  ref={(n) => {
                    nomeMaq.current = n;
                    const SV = p.patrimonio();
                    valorInicial(SV && item?.patrimonioId ? SV.nomeDaMaquina(item.patrimonioId) : "")(n);
                  }}
                  onInput={(e) => e.currentTarget.setCustomValidity("")}
                />
              </LinhaDe>,
              nos.nomeHist,
            ]}
          />,
        ]}
      />
      <Secao
        titulo="Fechamento do caixa"
        pecas={[
          <Quadro
            key="q"
            pecas={[
              <Linha key="cego" rotulo="Fechamento às cegas?">
                <Interruptor
                  rotulo="Fechamento às cegas"
                  ligado={cego}
                  textos={["Às cegas", "Normal"]}
                  title="Às cegas: o operador não vê o saldo esperado nem a DRE do caixa até o fechamento. Normal: o operador vê todas as informações do caixa."
                  aoTocar={() => setCego(!cego)}
                />
              </Linha>,
            ]}
          />,
        ]}
      />
    </>
  );
}
