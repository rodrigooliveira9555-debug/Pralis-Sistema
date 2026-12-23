import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { site } from "../../site/globais.ts";
import { Linha, LinhaDoSite } from "../vendas-pdv/Filtros.tsx";
import {
  ATALHOS,
  atalhoDoPeriodo,
  comQuantos,
  erroDoPeriodo,
  faixasDosAtalhos,
  filtrosEmUso,
  hojeIso,
  opcoes as opcoesDoPeriodo,
  rotuloMaisFiltros,
} from "./regras.ts";
import type { Estado, Filtro, Opcao } from "./tipos.ts";

// VND - API Cartões — o quadro de Filtros. À vista: o período (atalhos e as duas datas no calendário) e a busca (NSU, autorização ou
// valor). Em "Mais filtros": forma de pagamento, bandeira e situação, com a quantidade de cada uma no período. A maquininha não está aqui:
// é escolhida nas abas do topo (um caminho só). Mudar o período busca de novo; o resto só refaz a tela. Quem usa remonta este bloco (key)
// ao abrir, ao mudar o período e ao limpar: os campos nascem com o estado. As datas são o campo do próprio site (U.campoData, com o
// calendário), postas no lugar pelo React. Antes em dist/cartao-api/filtros.js.

/** "Mais filtros" aberto ou fechado continua assim entre uma montagem e outra (e entre os negócios). */
let maisAberto = false;

function Seletor({
  rotulo,
  valor,
  lista,
  aoMudar,
}: {
  rotulo: string;
  valor: string;
  lista: Opcao[];
  aoMudar: (v: string) => void;
}) {
  return (
    <Linha rotulo={rotulo}>
      <select aria-label={rotulo} value={valor} onChange={(e) => aoMudar(e.currentTarget.value)}>
        <option value="">Todas</option>
        {lista.map((o) => (
          <option key={o.id} value={o.id}>
            {comQuantos(o)}
          </option>
        ))}
      </select>
    </Linha>
  );
}

export function Filtros({
  estado,
  aoMudarPeriodo,
  aoFiltrar,
  aoLimpar,
}: {
  /** O estado de dados.ts: este bloco escreve no período e no filtro. */
  estado: Estado;
  /** O período mudou: a tela lê de novo. */
  aoMudarPeriodo: () => void;
  /** Um filtro mudou: a tela só se refaz. */
  aoFiltrar: () => void;
  aoLimpar: () => void;
}) {
  const f: Filtro = estado.filtro;
  const [campos] = useState(() => {
    const U = site().CicluzComprasUI;
    if (!U?.campoData) return null;
    return {
      ini: U.campoData({ valor: estado.desde, rotulo: "Data inicial" }),
      fim: U.campoData({ valor: estado.ate, rotulo: "Data final" }),
    };
  });
  const [aberto, setAberto] = useState(maisAberto);
  const [aviso, setAviso] = useState("");
  const secao = useRef<HTMLElement>(null);
  const espera = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const periodo = useRef(aoMudarPeriodo);
  periodo.current = aoMudarPeriodo;
  const hoje = useState(() => hojeIso())[0];
  const faixas = faixasDosAtalhos(hoje);

  // Os painéis do calendário ficam na seção, depois do corpo (como na tela antiga); data mudada à mão lê de novo, se o período vale.
  useLayoutEffect(() => {
    if (!campos || !secao.current) return;
    const { ini, fim } = campos;
    secao.current.append(ini.painel, fim.painel);
    const mudarDatas = () => {
      const [a, b] = [ini.valor(), fim.valor()];
      if (!a || !b) return;
      const erro = erroDoPeriodo(a, b);
      setAviso(erro);
      if (erro) return;
      estado.desde = a;
      estado.ate = b;
      periodo.current();
    };
    [ini.input, fim.input].forEach((i) => i.addEventListener("change", mudarDatas));
    return () => {
      [ini.input, fim.input].forEach((i) => i.removeEventListener("change", mudarDatas));
      [ini.painel, fim.painel].forEach((p) => p.remove());
    };
    // Só na montagem: o bloco é remontado (key) quando o período ou o filtro recomeça.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => () => clearTimeout(espera.current), []);

  function escolherAtalho(k: keyof typeof faixas) {
    [estado.desde, estado.ate] = faixas[k];
    campos?.ini.definir(estado.desde);
    campos?.fim.definir(estado.ate);
    setAviso("");
    aoMudarPeriodo();
  }
  const escolher = (chave: "forma" | "bandeira" | "situacao") => (v: string) => {
    f[chave] = v;
    estado.pagina = 1;
    aoFiltrar();
  };
  const atalho = atalhoDoPeriodo(estado.desde, estado.ate, hoje);
  const o = opcoesDoPeriodo(estado.dados ? estado.dados.vendas : []);
  const idMais = "cartao-api-mais-filtros-" + estado.fonte;
  return (
    <section className="compras-secao" ref={secao}>
      <div className="compras-secao-cab">
        <h3>Filtros</h3>
      </div>
      <div className="compras-corpo">
        <div className="cartao-api-periodo">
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
          <LinhaDoSite rotulo="Início" no={campos?.ini.caixa} />
          <LinhaDoSite rotulo="Fim" no={campos?.fim.caixa} />
        </div>
        <p className="profiles-error vendas-pdv-aviso" role="alert" hidden={!aviso}>
          {aviso}
        </p>
        <div className="cartao-api-acoes">
          <Linha rotulo="Buscar">
            {/* Busca: NSU, autorização, valor ou bandeira (espera o fim da digitação). O site a recolhe atrás da lupa (revisao-de-layout.ts). */}
            <input
              type="search"
              defaultValue={f.busca}
              placeholder="NSU, autorização ou valor"
              aria-label="Buscar"
              onInput={(e) => {
                const campo = e.currentTarget;
                clearTimeout(espera.current);
                espera.current = setTimeout(() => {
                  f.busca = campo.value;
                  estado.pagina = 1;
                  aoFiltrar();
                }, 300);
              }}
            />
          </Linha>
          <button
            className="btn secondary vendas-pdv-mais-botao"
            type="button"
            aria-controls={idMais}
            aria-expanded={aberto}
            onClick={() => {
              maisAberto = !aberto;
              setAberto(maisAberto);
            }}
          >
            {rotuloMaisFiltros(aberto, filtrosEmUso(f))}
          </button>
          <button className="btn ghost" type="button" onClick={aoLimpar}>
            Limpar filtros
          </button>
        </div>
        <div className="vendas-pdv-mais" id={idMais} hidden={!aberto}>
          <div className="vendas-pdv-campos">
            <Seletor rotulo="Forma de pagamento" valor={f.forma} lista={o.formas} aoMudar={escolher("forma")} />
            <Seletor rotulo="Bandeira" valor={f.bandeira} lista={o.bandeiras} aoMudar={escolher("bandeira")} />
            <Seletor rotulo="Situação" valor={f.situacao} lista={o.situacoes} aoMudar={escolher("situacao")} />
          </div>
        </div>
      </div>
    </section>
  );
}
