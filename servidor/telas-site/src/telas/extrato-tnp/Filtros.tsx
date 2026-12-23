import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { site } from "../../site/globais.ts";
import { Linha, LinhaDoSite } from "../vendas-pdv/Filtros.tsx";
import {
  ATALHOS,
  atalhoDoPeriodo,
  erroDoPeriodo,
  faixasDosAtalhos,
  filtrosEmUso,
  hojeIso,
  lerValor,
  nomeCategoria,
  nomeOperacao,
  opcoes,
  type Atalho,
} from "./regras.ts";
import type { Estado, Filtro } from "./tipos.ts";

// Open Finance — Período e Filtros. Mesmo HTML da tela antiga (dist/extrato-tnp/filtros.js).
//   Período: atalhos (Hoje, Ontem, 7 dias, Este mês, Mês passado, 31 dias) e as duas datas no calendário (o campo do próprio site,
//   U.campoData, posto no lugar pelo React). Mudar o período busca de novo no coletor (máximo de 31 dias).
//   Filtros: a busca e Entradas/Saídas à vista; operação, categoria, situação e faixa de valor em "Mais filtros" (o botão mostra quantos
//   estão em uso). Filtrar não vai ao servidor: só refaz o resultado. A conta não está aqui: ela é escolhida nas abas do topo (um caminho só).
// Os campos de texto não são controlados (o site põe a máscara de dinheiro e recolhe a busca atrás da lupa): o valor é lido pela ref.

/** "Mais filtros" aberto ou fechado continua assim entre uma abertura e outra (e entre as empresas). */
let maisAberto = false;

export function Chips<T extends string>({
  opcoes: lista,
  valor,
  rotulo,
  aoEscolher,
}: {
  opcoes: [T, string][];
  valor: string;
  rotulo?: string;
  aoEscolher: (v: T) => void;
}) {
  return (
    <div className="compras-chips" role="group" aria-label={rotulo}>
      {lista.map(([v, t]) => (
        <button
          key={v}
          className={"compras-chip" + (v === valor ? " ativo" : "")}
          type="button"
          aria-pressed={v === valor}
          onClick={() => aoEscolher(v)}
        >
          {t}
        </button>
      ))}
    </div>
  );
}

/** O período. aoMudar() busca de novo; aoInvalido(sim) esmaece (ou não) o resultado antigo. */
export function Periodo({
  estado,
  aoMudar,
  aoInvalido,
}: {
  estado: Estado;
  aoMudar: () => void;
  aoInvalido: (sim: boolean) => void;
}) {
  const [campos] = useState(() => {
    const U = site().CicluzComprasUI;
    if (!U?.campoData) return null;
    return {
      ini: U.campoData({ valor: estado.desde, rotulo: "Data inicial" }),
      fim: U.campoData({ valor: estado.ate, rotulo: "Data final" }),
    };
  });
  const [aviso, setAviso] = useState("");
  const [, setVez] = useState(0);
  const secao = useRef<HTMLElement>(null);
  const hoje = useState(() => hojeIso())[0];
  const faixas = faixasDosAtalhos(hoje);
  const funcoes = useRef({ aoMudar, aoInvalido });
  funcoes.current = { aoMudar, aoInvalido };

  // Os painéis do calendário ficam na seção, depois do corpo (como na tela antiga); data mudada à mão lê de novo, se o período vale.
  useLayoutEffect(() => {
    if (!campos || !secao.current) return;
    const { ini, fim } = campos;
    secao.current.append(ini.painel, fim.painel);
    const mudarData = () => {
      const [di, df] = [ini.valor(), fim.valor()];
      if (!di || !df) return;
      const erro = erroDoPeriodo(di, df);
      setAviso(erro ? erro + " Os números abaixo ainda são do período anterior." : "");
      if (erro) return funcoes.current.aoInvalido(true);
      estado.desde = di;
      estado.ate = df;
      setVez((n) => n + 1);
      funcoes.current.aoInvalido(false);
      funcoes.current.aoMudar();
    };
    [ini.input, fim.input].forEach((i) => i.addEventListener("change", mudarData));
    return () => {
      [ini.input, fim.input].forEach((i) => i.removeEventListener("change", mudarData));
      [ini.painel, fim.painel].forEach((p) => p.remove());
    };
    // Só na montagem: o período nasce com o estado a cada abertura.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function escolher(k: Atalho) {
    [estado.desde, estado.ate] = faixas[k];
    campos?.ini.definir(estado.desde);
    campos?.fim.definir(estado.ate);
    setAviso("");
    setVez((n) => n + 1);
    aoInvalido(false);
    aoMudar();
  }
  return (
    <section className="compras-secao" ref={secao}>
      <div className="compras-secao-cab">
        <h3>Período</h3>
      </div>
      <div className="compras-corpo">
        <div className="extrato-tnp-periodo">
          <Chips opcoes={ATALHOS} valor={atalhoDoPeriodo(estado.desde, estado.ate, hoje)} aoEscolher={escolher} />
          <LinhaDoSite rotulo="Data inicial" no={campos?.ini.caixa} />
          <LinhaDoSite rotulo="Data final" no={campos?.fim.caixa} />
        </div>
        <p className="profiles-error extrato-tnp-aviso-periodo" role="alert" hidden={!aviso}>
          {aviso}
        </p>
      </div>
    </section>
  );
}

function Seletor({
  rotulo,
  valor,
  lista,
  aoMudar,
}: {
  rotulo: string;
  valor: string;
  lista: [string, string][];
  aoMudar: (v: string) => void;
}) {
  return (
    <Linha rotulo={rotulo}>
      <select aria-label={rotulo} value={valor} onChange={(e) => aoMudar(e.currentTarget.value)}>
        <option value="">Todas</option>
        {lista.map(([v, t]) => (
          <option key={v} value={v}>
            {t}
          </option>
        ))}
      </select>
    </Linha>
  );
}

/** Os filtros, com as opções que existem no período carregado. aoFiltrar() só refaz o resultado; aoLimpar() depois de recomeçar o filtro. */
export function Filtros({
  estado,
  limpeza,
  aoFiltrar,
  aoLimpar,
}: {
  estado: Estado;
  /** Muda a cada Limpar: os campos de texto voltam a ficar vazios. */
  limpeza: number;
  aoFiltrar: () => void;
  aoLimpar: () => void;
}) {
  const f: Filtro = estado.filtro;
  const d = estado.dados;
  const [aberto, setAberto] = useState(maisAberto);
  const [avisoValor, setAvisoValor] = useState("");
  const busca = useRef<HTMLInputElement>(null);
  const valorMin = useRef<HTMLInputElement>(null);
  const valorMax = useRef<HTMLInputElement>(null);
  const esperaBusca = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const esperaValor = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(
    () => () => {
      clearTimeout(esperaBusca.current);
      clearTimeout(esperaValor.current);
    },
    [],
  );
  // Limpar: os campos de texto voltam ao filtro (vazio), a não ser a busca enquanto a pessoa digita nela.
  useLayoutEffect(() => {
    if (busca.current && document.activeElement !== busca.current) busca.current.value = f.busca;
    if (valorMin.current) valorMin.current.value = f.valorMin;
    if (valorMax.current) valorMax.current.value = f.valorMax;
    setAvisoValor("");
    // Só quando a limpeza muda.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [limpeza]);

  const escolher = (chave: "operacao" | "categoria" | "situacao") => (v: string) => {
    f[chave] = v;
    aoFiltrar();
  };
  const mudarValor = () => {
    clearTimeout(esperaValor.current);
    esperaValor.current = setTimeout(() => {
      const [a, b] = [valorMin.current?.value ?? "", valorMax.current?.value ?? ""];
      const ruim = [a, b].some((v) => v.trim() && lerValor(v) === null);
      setAvisoValor(ruim ? "Valor inválido: use só números, como 150 ou 1.234,56." : "");
      if (ruim) return;
      f.valorMin = a;
      f.valorMax = b;
      aoFiltrar();
    }, 400);
  };
  const n = filtrosEmUso(f);
  return (
    <section className="compras-secao">
      <div className="compras-secao-cab">
        <h3>Filtros</h3>
      </div>
      <div className="compras-corpo">
        <div className="extrato-tnp-filtro-linha">
          {/* A busca espera o fim da digitação. O site a recolhe atrás da lupa (revisao-de-layout.ts). */}
          <input
            ref={busca}
            type="search"
            placeholder="Descrição, quem pagou ou recebeu, CNPJ, categoria…"
            aria-label="Descrição, quem pagou ou recebeu, CNPJ, categoria…"
            className="compras-busca"
            onInput={(e) => {
              const campo = e.currentTarget;
              clearTimeout(esperaBusca.current);
              esperaBusca.current = setTimeout(() => {
                f.busca = campo.value;
                aoFiltrar();
              }, 180);
            }}
          />
          <Chips
            opcoes={[
              ["", "Tudo"],
              ["entrada", "Entradas"],
              ["saida", "Saídas"],
            ]}
            valor={f.tipo}
            rotulo="Entradas ou saídas"
            aoEscolher={(v) => {
              f.tipo = v;
              aoFiltrar();
            }}
          />
        </div>
        <div className="vendas-pdv-acoes">
          <button
            className="btn secondary vendas-pdv-mais-botao"
            type="button"
            aria-controls="extrato-tnp-mais-filtros"
            aria-expanded={aberto}
            onClick={() => {
              maisAberto = !aberto;
              setAberto(maisAberto);
            }}
          >
            {(aberto ? "Menos filtros" : "Mais filtros") + (n ? " (" + n + ")" : "")}
          </button>
          <button className="btn ghost" type="button" onClick={aoLimpar}>
            Limpar filtros
          </button>
        </div>
        <div className="vendas-pdv-mais" id="extrato-tnp-mais-filtros" hidden={!aberto}>
          <div className="vendas-pdv-campos">
            <Seletor
              rotulo="Operação"
              valor={f.operacao}
              lista={opcoes(d, "operacao", nomeOperacao)}
              aoMudar={escolher("operacao")}
            />
            <Seletor
              rotulo="Categoria"
              valor={f.categoria}
              lista={opcoes(d, "categoria", nomeCategoria)}
              aoMudar={escolher("categoria")}
            />
            <Seletor
              rotulo="Situação"
              valor={f.situacao}
              lista={[
                ["POSTED", "Lançados"],
                ["PENDING", "Pendentes"],
              ]}
              aoMudar={escolher("situacao")}
            />
            <Linha rotulo="Valor a partir de (R$)">
              <input
                ref={valorMin}
                type="text"
                inputMode="decimal"
                placeholder="0,00"
                autoComplete="off"
                aria-label="Valor a partir de (R$)"
                onInput={mudarValor}
              />
            </Linha>
            <Linha rotulo="Valor até (R$)">
              <input
                ref={valorMax}
                type="text"
                inputMode="decimal"
                placeholder="sem limite"
                autoComplete="off"
                aria-label="Valor até (R$)"
                onInput={mudarValor}
              />
            </Linha>
          </div>
          <p className="profiles-error extrato-tnp-aviso-periodo" role="alert" hidden={!avisoValor}>
            {avisoValor}
          </p>
        </div>
      </div>
    </section>
  );
}
