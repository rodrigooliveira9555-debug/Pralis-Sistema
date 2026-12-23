import { useRef, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { useNosDoSite } from "../../componentes/NoDoSite.ts";
import { hoje } from "../../site/formato.ts";
import { pecasDoSite, site } from "../../site/globais.ts";
import { criarLoja, useLoja, type Loja } from "../../site/loja.ts";
import { criarVista, type Vista } from "../../site/vista.ts";
import * as D from "./dados.ts";
import * as E from "./escala.ts";
import { Escala, type EstadoDaEscala, type MudarEscala } from "./Escala.tsx";
import { Lancamento, type EstadoDoLancamento } from "./Lancamento.tsx";
import { AvisoDeLeitura } from "./Pecas.tsx";
import { calcular, textoDaFolga, textoDoModelo, textoDosDias } from "./regras.ts";

// Horários e Escalas (22/12/2026, antes dist/schedules.js): DES - Horário / Escala (Cadastros Geral Colaboradores), DES - Lançamento de Horário / Escala e
// DES - Escala Individual (Lançamentos Colaboradores). Publica window.showJornada (o menu, a ficha, os endereços) e window.CicluzJornada (ponte.ts). O
// primeiro desenho é síncrono, como o do JavaScript antigo; os dados são lidos ao carregar e a cada abertura.

type Tela = "shifts" | "links" | "calendar";
/** Chaves antigas (cadastro de escalas e os dois lançamentos separados): atalhos e endereços salvos continuam abrindo. */
const TELA_ANTIGA: Record<string, Tela> = { scales: "shifts", "shift-links": "links", "scale-links": "links" };

export function montarHorarios() {
  const pecas = pecasDoSite();
  if (!pecas || !site().CicluzUniformUI) return;
  D.ler();

  const criar = (tela: Tela, titulo: string, grupo: string, corpo: ReactNode): Vista => {
    const vista = criarVista(pecas, { viewId: "jornada-" + tela + "-view", titulo, tituloCurto: titulo, grupo });
    flushSync(() => createRoot(vista.corpo).render(corpo));
    return vista;
  };

  const cadastro = criarLoja<EstadoDoLancamento>({ versao: 0 });
  const desenharCadastro = () => {
    D.ler();
    cadastro.mudar({ versao: cadastro.ler().versao + 1 });
  };
  const lancamento = criarLoja<EstadoDoLancamento>({ versao: 0 });
  const desenharLancamento = () => lancamento.mudar({ versao: lancamento.ler().versao + 1 });
  const escala = criarLoja<EstadoDaEscala>({ geracao: 0, visao: "week", dia: hoje(), pessoaId: "", recado: "" });
  const mudarEscala: MudarEscala = (parcial) => {
    D.ler();
    escala.mudar({ recado: "", ...parcial, geracao: escala.ler().geracao + 1 });
  };

  const telas: Record<Tela, { vista: Vista; desenhar: (pessoaId?: string) => void }> = {
    shifts: {
      vista: criar(
        "shifts",
        "DES - Horário / Escala",
        "Cadastros Geral Colaboradores",
        <Cadastro loja={cadastro} desenhar={desenharCadastro} />,
      ),
      desenhar: desenharCadastro,
    },
    links: {
      vista: criar(
        "links",
        "DES - Lançamento de Horário / Escala",
        "Lançamentos Colaboradores",
        <Lancamento loja={lancamento} desenhar={desenharLancamento} />,
      ),
      desenhar: desenharLancamento,
    },
    calendar: {
      vista: criar(
        "calendar",
        "DES - Escala Individual",
        "Lançamentos Colaboradores",
        <Escala loja={escala} mudar={mudarEscala} />,
      ),
      desenhar: (pessoaId) => mudarEscala(pessoaId ? { pessoaId } : {}),
    },
  };

  site().showJornada = (chave, opcoes) => {
    const tela = telas[TELA_ANTIGA[chave] ?? (chave as Tela)];
    if (!tela) return;
    D.ler();
    pecas.pessoas.load();
    tela.vista.mostrar();
    flushSync(() => tela.desenhar(opcoes?.personId));
    pecas.normalizeHeaderActions(tela.vista.view);
  };
  site().CicluzJornada = {
    load: D.ler,
    get: D.emMemoria,
    vinculados: (id) => E.quantosVinculados(D.emMemoria(), "jornada", id, hoje()),
    vincularHorario: D.vincularHorario,
    current: (pid, tipo, dia = hoje()) => E.vinculoNoDia(D.emMemoria(), pid, tipo, dia),
    effective: (pid, dia = hoje()) => E.vigente(D.emMemoria(), pid, dia),
    dayInfo: (pid, dia) => E.infoDoDia(D.emMemoria(), pid, dia),
    shiftFor: (pid, dia, vaga) => E.horarioDaVaga(D.emMemoria(), pid, dia, vaga),
    calc: calcular,
    daysText: textoDosDias,
    offText: textoDaFolga,
    jornadaText: textoDoModelo,
    adotarHorarioNovo: D.adotarHorarioNovo,
    salvarModelo: D.salvarModelo,
    alternarAtivo: D.alternarAtivo,
    feriadosParaMigrar: D.feriadosParaMigrar,
    retirarFeriados: D.retirarFeriados,
  };
}

/** DES - Horário / Escala é um atalho (Rodrigo, 28/11/2026): a lista e a janela são as do Organograma Multifuncional, um nó do site. */
function Cadastro({ loja, desenhar }: { loja: Loja<EstadoDoLancamento>; desenhar: () => void }) {
  const { versao } = useLoja(loja);
  return (
    <>
      <p className="profiles-note">
        O vínculo com o colaborador é feito em Saídas · Despesas › Lançamentos Colaboradores → DES - Lançamento de
        Horário / Escala.
      </p>
      {versao ? <ListaDoOrganograma key={versao} desenhar={desenhar} /> : <div />}
    </>
  );
}
function ListaDoOrganograma({ desenhar }: { desenhar: () => void }) {
  const caixa = useRef<HTMLDivElement>(null);
  useNosDoSite(
    // O fragmento se esvazia ao entrar na página: quem precisa sair depois são os filhos dele.
    () => [...(site().CicluzOrganogramaMultifuncional?.listaDeHorarios?.(desenhar).children ?? [])] as HTMLElement[],
    (nos) => caixa.current?.append(...nos),
  );
  return (
    <div ref={caixa}>
      <AvisoDeLeitura />
    </div>
  );
}
