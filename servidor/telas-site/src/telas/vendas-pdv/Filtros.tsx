import { useEffect, useLayoutEffect, useRef, useState, type ReactNode, type Ref } from "react";
import { site } from "../../site/globais.ts";
import {
  ATALHOS,
  atalhoDoPeriodo,
  erroDoPeriodo,
  faixasDosAtalhos,
  hojeIso,
  horaValida,
  quantosMaisFiltros,
  rotuloMaisFiltros,
} from "./regras.ts";
import type { Filtro, GrupoDeVendas, Opcoes } from "./tipos.ts";

// O quadro de Filtros. Enxuto à vista: o período (atalhos e início/fim, cada um com a data no calendário e a hora). O resto (tipo de
// pagamento, grupo de vendas, turno, situação, produto) fica em "Mais filtros". O PDV não está aqui: ele é escolhido nas abas do topo (um
// caminho só). Quem usa remonta este bloco (key) ao abrir, trocar de aba ou limpar: os campos nascem com o filtro. Cada mudança escreve no
// filtro (o mesmo objeto de window.CicluzVendasPdvDados.estado) e chama aoMudar(). Data e hora são os campos do próprio site
// (U.campoData e U.campoHora, com o calendário e a roleta), postos no lugar pelo React. Antes em dist/vendas-pdv/filtros.js.

/** "Mais filtros" aberto ou fechado continua assim entre uma montagem e outra (trocar de aba, limpar). */
let maisAberto = false;

const svg = (desenho: string) => '<svg viewBox="0 0 24 24" aria-hidden="true">' + desenho + "</svg>";

/** A linha de campo do site (U.campo): o ícone pelo nome do campo, o rótulo e o controle. */
export function Linha({
  rotulo,
  children,
  ref,
}: {
  rotulo: string;
  children?: ReactNode;
  ref?: Ref<HTMLLabelElement>;
}) {
  const desenho = site().CicluzComprasUI?.iconeDoCampo?.(rotulo) ?? "";
  return (
    <label className="compras-campo" ref={ref}>
      <span className="compras-campo-icone" aria-hidden="true" dangerouslySetInnerHTML={{ __html: svg(desenho) }} />
      <span className="compras-rotulo">{rotulo}</span>
      {children}
    </label>
  );
}
/** Linha com um controle pronto do site (a caixa da data ou da hora). */
export function LinhaDoSite({ rotulo, no }: { rotulo: string; no: HTMLElement | undefined }) {
  const linha = useRef<HTMLLabelElement>(null);
  useLayoutEffect(() => {
    if (!no || !linha.current) return;
    no.setAttribute("aria-label", rotulo);
    linha.current.append(no);
    return () => no.remove();
  }, [no, rotulo]);
  return <Linha rotulo={rotulo} ref={linha} />;
}

type Campos = {
  ini: {
    caixa: HTMLElement;
    painel: HTMLElement;
    input: HTMLInputElement;
    valor(): string;
    definir(iso: string): void;
  };
  fim: Campos["ini"];
  horaIni: { caixa: HTMLElement; painel: HTMLElement; input: HTMLInputElement };
  horaFim: Campos["horaIni"];
};
function criarCampos(f: Filtro): Campos | null {
  const U = site().CicluzComprasUI;
  if (!U?.campoData || !U.campoHora) return null;
  return {
    ini: U.campoData({ valor: f.dataInicio, rotulo: "Data inicial" }),
    fim: U.campoData({ valor: f.dataFim, rotulo: "Data final" }),
    horaIni: U.campoHora({ valor: f.horaInicio, rotulo: "Hora inicial" }),
    horaFim: U.campoHora({ valor: f.horaFim, rotulo: "Hora final" }),
  };
}

export function Filtros({
  filtro: f,
  opcoes,
  grupos,
  aoMudar,
  aoLimpar,
  aoEscolherPdv,
}: {
  /** O filtro do estado: este bloco escreve nele. */
  filtro: Filtro;
  opcoes: Opcoes;
  grupos: GrupoDeVendas[];
  /** Mudou o filtro: a tela volta à página 1 e consulta. */
  aoMudar: () => void;
  aoLimpar: () => void;
  /** O grupo de vendas escolhido é o turno de um PDV: a tela troca para a aba dele. */
  aoEscolherPdv: (pdvId: string) => void;
}) {
  const [campos] = useState(() => criarCampos(f));
  const [aberto, setAberto] = useState(maisAberto);
  const [erroPeriodo, setErroPeriodo] = useState("");
  const [avisoGrupo, setAvisoGrupo] = useState("");
  const [, repintar] = useState(0);
  const secao = useRef<HTMLElement>(null);
  const espera = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const mudar = useRef(aoMudar);
  mudar.current = aoMudar;
  const hoje = useState(() => hojeIso())[0];
  const faixas = faixasDosAtalhos(hoje);

  // Os painéis do calendário e da roleta ficam na seção, depois do corpo (como na tela antiga); data ou hora mudada consulta de novo.
  useLayoutEffect(() => {
    if (!campos || !secao.current) return;
    const { ini, fim, horaIni, horaFim } = campos;
    secao.current.append(ini.painel, fim.painel, horaIni.painel, horaFim.painel);
    const aoMudarPeriodo = () => {
      const [di, df, hi, hf] = [ini.valor(), fim.valor(), horaIni.input.value, horaFim.input.value];
      if (!di || !df || !horaValida(hi) || !horaValida(hf)) return;
      const erro = erroDoPeriodo(di, df, hi, hf);
      setErroPeriodo(erro);
      if (erro) return;
      Object.assign(f, { dataInicio: di, dataFim: df, horaInicio: hi, horaFim: hf });
      mudar.current();
    };
    const entradas = [ini.input, fim.input, horaIni.input, horaFim.input];
    entradas.forEach((i) => i.addEventListener("change", aoMudarPeriodo));
    return () => {
      entradas.forEach((i) => i.removeEventListener("change", aoMudarPeriodo));
      [ini.painel, fim.painel, horaIni.painel, horaFim.painel].forEach((p) => p.remove());
    };
    // Só na montagem: o bloco é remontado (key) quando o filtro recomeça.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => () => clearTimeout(espera.current), []);

  const aplicar = () => {
    repintar((n) => n + 1);
    aoMudar();
  };
  function escolherAtalho(k: keyof typeof faixas) {
    [f.dataInicio, f.dataFim] = faixas[k];
    f.horaInicio = "";
    f.horaFim = "";
    if (campos) {
      campos.ini.definir(f.dataInicio);
      campos.fim.definir(f.dataFim);
      campos.horaIni.input.value = "";
      campos.horaFim.input.value = "";
    }
    aplicar();
  }
  function escolherGrupo(id: string) {
    const g = grupos.find((x) => x.id === id);
    f.grupoId = id;
    f.janelaInicio = ""; // a janela é calculada ao consultar (dados.ts: janelaDoGrupo), com o horário do caixa de cada dia do período
    f.janelaFim = "";
    setAvisoGrupo(
      g && !g.pdv
        ? "O computador " +
            g.computador +
            " não existe no Sistema Pralis: vale só o horário do grupo, em todos os PDVs."
        : g && !g.inicio
          ? "Este grupo não tem horário para hoje: a consulta vai sem janela de horário (o dia inteiro). Cadastre em VND - Horário de Funcionamento ou Horários Empresa."
          : "",
    );
    if (g && g.pdv) return aoEscolherPdv(g.pdv.id);
    aplicar();
  }
  const atalho = atalhoDoPeriodo(f, hoje);
  const n = quantosMaisFiltros(f);
  const turnos = opcoes.turnos.filter((t) => t.ativo);
  return (
    <section className="compras-secao" ref={secao}>
      <div className="compras-secao-cab">
        <h3>Filtros</h3>
      </div>
      <div className="compras-corpo">
        <div className="vendas-pdv-periodo">
          <div className="compras-chips" role="group">
            {ATALHOS.map(([k, rotulo]) => (
              <button
                key={k}
                className={"compras-chip" + (k === atalho ? " ativo" : "")}
                type="button"
                aria-pressed={k === atalho}
                onClick={() => escolherAtalho(k)}
              >
                {rotulo}
              </button>
            ))}
          </div>
          <div className="vendas-pdv-ponta" role="group" aria-label="Início">
            <LinhaDoSite rotulo="Início" no={campos?.ini.caixa} />
            <LinhaDoSite rotulo="Hora" no={campos?.horaIni.caixa} />
          </div>
          <div className="vendas-pdv-ponta" role="group" aria-label="Fim">
            <LinhaDoSite rotulo="Fim" no={campos?.fim.caixa} />
            <LinhaDoSite rotulo="Hora" no={campos?.horaFim.caixa} />
          </div>
        </div>
        <p className="profiles-error vendas-pdv-aviso" role="alert" hidden={!erroPeriodo}>
          {erroPeriodo}
        </p>
        <div className="vendas-pdv-acoes">
          <button
            className="btn secondary vendas-pdv-mais-botao"
            type="button"
            aria-controls="vendas-pdv-mais-filtros"
            aria-expanded={aberto}
            onClick={() => {
              maisAberto = !aberto;
              setAberto(maisAberto);
            }}
          >
            {rotuloMaisFiltros(aberto, n)}
          </button>
          <button className="btn ghost" type="button" onClick={aoLimpar}>
            Limpar filtros
          </button>
        </div>
        <div className="vendas-pdv-mais" id="vendas-pdv-mais-filtros" hidden={!aberto}>
          <div className="vendas-pdv-campos">
            <Linha rotulo="Tipo de pagamento">
              <select
                aria-label="Tipo de pagamento"
                value={f.formaPagamentoId}
                onChange={(e) => {
                  f.formaPagamentoId = e.currentTarget.value;
                  aplicar();
                }}
              >
                <option value="">Todos</option>
                {opcoes.formasPagamento.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.nome}
                  </option>
                ))}
              </select>
            </Linha>
            <Linha rotulo="Grupo de vendas">
              <select
                aria-label="Grupo de vendas"
                value={f.grupoId}
                disabled={!grupos.length}
                onChange={(e) => escolherGrupo(e.currentTarget.value)}
              >
                <option value="">{grupos.length ? "Todos" : "Sem grupos com computador"}</option>
                {grupos.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.nome + " · " + g.computador + " · " + (g.inicio ? g.inicio + "–" + g.fim : "sem horário hoje")}
                  </option>
                ))}
              </select>
            </Linha>
            <Linha rotulo="Turno">
              <select
                aria-label="Turno"
                value={f.turnoId}
                onChange={(e) => {
                  f.turnoId = e.currentTarget.value;
                  aplicar();
                }}
              >
                <option value="">Todos</option>
                {turnos.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.nome + " (" + t.horaInicio.slice(0, 5) + "–" + t.horaFim.slice(0, 5) + ")"}
                  </option>
                ))}
              </select>
            </Linha>
            <Linha rotulo="Situação">
              <select
                aria-label="Situação"
                value={f.status}
                onChange={(e) => {
                  f.status = e.currentTarget.value;
                  aplicar();
                }}
              >
                <option value="">Todas</option>
                <option value="aprovado">Aprovadas</option>
                <option value="aguardando_aprovacao">Aguardando aprovação</option>
                <option value="cancelado">Canceladas</option>
              </select>
            </Linha>
            <Linha rotulo="Produto">
              <input
                type="text"
                defaultValue={f.produto}
                placeholder="Nome do produto"
                aria-label="Produto"
                onInput={(e) => {
                  const campo = e.currentTarget;
                  clearTimeout(espera.current);
                  espera.current = setTimeout(() => {
                    f.produto = campo.value.trim();
                    aplicar();
                  }, 500);
                }}
              />
            </Linha>
          </div>
          <p className="profiles-note vendas-pdv-aviso" hidden={!avisoGrupo}>
            {avisoGrupo}
          </p>
        </div>
      </div>
    </section>
  );
}
