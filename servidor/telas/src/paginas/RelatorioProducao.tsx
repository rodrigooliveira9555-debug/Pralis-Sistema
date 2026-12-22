import { ProducaoDominio as D, QuemExecuta } from "@cicluz/shared";
import { useCallback, useEffect, useMemo, useState } from "react";
import { chamarApi, ErroApi } from "../api/cliente";
import { Campo, EscolhaUnica } from "../componentes/Campos";
import { Tela } from "../moldura/Tela";
import { Secao } from "./produto/Partes";

// MER - Produção, os relatórios da produção (P-97, entrega 7; 17/12/2026; /novo/relatorio-producao). Por produto (o relatório de antes),
// por dia (o que ficou pronto, o tempo gasto e o custo), por profissional (as etapas que cada pessoa fez no Mapa) e as estimativas (o que
// as ordens abertas vão pedir de tempo, de pessoas e de ingredientes). Tudo calculado no servidor; o custo é a conta da Ficha Técnica na
// quantidade de cada ordem. Era dist/producao/telas-relatorios.js (só o "por produto").
type Custo = { ingredientes: number; maoDeObra: number; energia: number; materiais: number; total: number };
type Relatorio = {
  de: string;
  ate: string;
  hoje: string;
  comCusto: boolean;
  nomes: Record<string, { nome: string; unidade: string }>;
  processos: Record<string, string>;
  porProduto: {
    produtoId: string;
    pedido: number;
    produzido: number;
    real: number;
    sobra: number;
    descarte: number;
    desperdicio: number;
    vendas: number;
  }[];
  porDia: {
    dia: string;
    ordens: number;
    produtos: { produtoId: string; quantidade: number }[];
    tempoGastoMin: number;
    tempoPrevistoMin: number;
    tempoEquipeMin: number;
    custo: Custo | null;
    semCusto: number;
  }[];
  porProfissional: {
    pessoaId: string;
    etapas: {
      ordemNumero: number;
      produtoId: string;
      quantidade: number;
      etapa: number;
      processo: string;
      dia: string;
      gastoMin: number | null;
      previstoMin: number;
      custo: Custo | null;
    }[];
    tempoGastoMin: number;
    tempoPrevistoMin: number;
    custo: Custo | null;
    semCusto: number;
  }[];
  estimativas: {
    dia: string;
    ordens: number;
    tempoProducaoMin: number;
    tempoEquipeMin: number;
    porNivel: { nivel: string; minutos: number }[];
    ingredientes: { produtoId: string; unidade: string; quantidade: number }[];
    custo: Custo | null;
    semCusto: number;
  }[];
};
type Pessoa = { id: string; nome: string };
type Vista = "produto" | "dia" | "profissional" | "estimativas";
type Ordem = "produzido" | "vendas" | "descarte";

const mensagemDe = (erro: unknown) =>
  erro instanceof ErroApi || erro instanceof Error ? erro.message : "Não foi possível falar com o servidor.";
const numero = (v: number | null | undefined, casas = 3) =>
  v == null ? "—" : v.toLocaleString("pt-BR", { maximumFractionDigits: casas });
const reais = (v: number | null | undefined) =>
  v == null ? "—" : v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const dataLonga = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(2, 4)}`;
const minutos = (m: number | null | undefined) => (m == null ? "—" : D.minutos(m));
const nomeDoNivel = (n: string) =>
  (QuemExecuta.NOMES_NIVEL_PROFISSIONAL as Record<string, string>)[n] ?? "Sem nível na ficha";
const somarDias = (dia: string, n: number) => {
  const d = new Date(dia + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

export function RelatorioProducao() {
  const [periodo, setPeriodo] = useState<{ de: string; ate: string } | null>(null);
  const [r, setR] = useState<Relatorio | null>(null);
  const [erro, setErro] = useState("");
  const [carregando, setCarregando] = useState(true);
  const [pessoas, setPessoas] = useState<Pessoa[]>([]);
  const [vista, setVista] = useState<Vista>("produto");
  const [ordem, setOrdem] = useState<Ordem>("produzido");

  const carregar = useCallback(async (p: { de: string; ate: string } | null) => {
    setCarregando(true);
    setErro("");
    try {
      const q = p ? `?de=${encodeURIComponent(p.de)}&ate=${encodeURIComponent(p.ate)}` : "";
      const dados = await chamarApi<Relatorio>("/producao/relatorio" + q);
      setR(dados);
      if (!p) setPeriodo({ de: dados.de, ate: dados.ate });
    } catch (e) {
      setErro(mensagemDe(e));
    } finally {
      setCarregando(false);
    }
  }, []);
  useEffect(() => {
    void carregar(null);
    chamarApi<{ pessoas: Pessoa[] }>("/agenda/pessoas")
      .then((x) => setPessoas(x.pessoas))
      .catch(() => setPessoas([]));
  }, [carregar]);
  function mudarPeriodo(p: { de: string; ate: string }) {
    setPeriodo(p);
    if (p.de && p.ate) void carregar(p);
  }

  const nome = (id: string) => r?.nomes[id]?.nome ?? "Produto não encontrado";
  const unidade = (id: string) => r?.nomes[id]?.unidade ?? "un";
  const nomePessoa = (id: string) =>
    id ? (pessoas.find((x) => x.id === id)?.nome ?? "Pessoa não encontrada") : "Sem responsável marcado";

  return (
    <Tela origem="mercadorias" titulo="MER - Produção" subtitulo="Relatórios da produção">
      <div className="bloco">
        {periodo ? (
          <>
            <Campo rotulo="De">
              {(a) => (
                <input
                  {...a}
                  type="date"
                  value={periodo.de}
                  max={periodo.ate}
                  onChange={(e) => mudarPeriodo({ ...periodo, de: e.target.value })}
                />
              )}
            </Campo>
            <Campo rotulo="Até">
              {(a) => (
                <input
                  {...a}
                  type="date"
                  value={periodo.ate}
                  min={periodo.de}
                  onChange={(e) => mudarPeriodo({ ...periodo, ate: e.target.value })}
                />
              )}
            </Campo>
          </>
        ) : null}
        <EscolhaUnica
          rotulo="Ver"
          opcoes={[
            { valor: "produto", titulo: "Por produto", detalhe: "Pedido, produzido, abastecido, sobra e descarte" },
            { valor: "dia", titulo: "Por dia", detalhe: "O que ficou pronto, o tempo gasto e o custo" },
            { valor: "profissional", titulo: "Por profissional", detalhe: "As etapas que cada pessoa fez no Mapa" },
            { valor: "estimativas", titulo: "Estimativas", detalhe: "O que as ordens abertas vão pedir" },
          ]}
          valor={vista}
          aoEscolher={setVista}
        />
      </div>
      {erro ? (
        <p className="aviso aviso-erro" role="alert">
          {erro}
        </p>
      ) : null}
      {carregando && !r ? (
        <p className="texto-suave" role="status">
          Carregando…
        </p>
      ) : r ? (
        vista === "produto" ? (
          <PorProduto r={r} nome={nome} ordem={ordem} aoOrdenar={setOrdem} />
        ) : vista === "dia" ? (
          <PorDia r={r} nome={nome} unidade={unidade} />
        ) : vista === "profissional" ? (
          <PorProfissional r={r} nome={nome} nomePessoa={nomePessoa} />
        ) : (
          <Estimativas r={r} nome={nome} />
        )
      ) : null}
    </Tela>
  );
}

function TabelaCusto({ custo, semCusto, titulo }: { custo: Custo | null; semCusto: number; titulo: string }) {
  if (!custo)
    return (
      <p className="texto-suave">
        Sem custo: {semCusto ? "a ficha técnica da ordem não foi encontrada." : "nada no período."}
      </p>
    );
  return (
    <div className="tabela-rolagem">
      <table className="tabela" aria-label={titulo}>
        <thead>
          <tr>
            <th scope="col" className="numero">
              Ingredientes
            </th>
            <th scope="col" className="numero">
              Mão de obra
            </th>
            <th scope="col" className="numero">
              Energia
            </th>
            <th scope="col" className="numero">
              Embalagem e limpeza
            </th>
            <th scope="col" className="numero">
              Total
            </th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td className="numero">{reais(custo.ingredientes)}</td>
            <td className="numero">{reais(custo.maoDeObra)}</td>
            <td className="numero">{reais(custo.energia)}</td>
            <td className="numero">{reais(custo.materiais)}</td>
            <td className="numero">
              <b>{reais(custo.total)}</b>
            </td>
          </tr>
        </tbody>
      </table>
      {semCusto ? <small className="texto-suave">{semCusto} sem custo (ordem sem ficha técnica).</small> : null}
    </div>
  );
}

function PorProduto(props: {
  r: Relatorio;
  nome: (id: string) => string;
  ordem: Ordem;
  aoOrdenar: (o: Ordem) => void;
}) {
  const linhas = useMemo(
    () =>
      [...props.r.porProduto].sort(
        (a, b) =>
          b[props.ordem] - a[props.ordem] || props.nome(a.produtoId).localeCompare(props.nome(b.produtoId), "pt-BR"),
      ),
    [props],
  );
  const tot = linhas.reduce(
    (t, l) => ({
      produzido: t.produzido + l.produzido,
      real: t.real + l.real,
      sobra: t.sobra + l.sobra,
      descarte: t.descarte + l.descarte,
    }),
    { produzido: 0, real: 0, sobra: 0, descarte: 0 },
  );
  return (
    <Secao titulo="Por produto" sub={`${dataLonga(props.r.de)} a ${dataLonga(props.r.ate)}`}>
      <EscolhaUnica
        rotulo="Ordenar"
        opcoes={[
          { valor: "produzido", titulo: "Mais produzidos" },
          { valor: "vendas", titulo: "Mais vendidos" },
          { valor: "descarte", titulo: "Mais descarte" },
        ]}
        valor={props.ordem}
        aoEscolher={props.aoOrdenar}
      />
      <p className="texto-suave">
        No período: produzido {numero(tot.produzido)} · abastecido {numero(tot.real)} · sobra {numero(tot.sobra)} ·
        descarte {numero(tot.descarte)}
        {tot.real ? ` (${numero((tot.descarte / tot.real) * 100, 1)}% do abastecido)` : ""}. &quot;Vendas 3 meses&quot;
        vem do cadastro de produtos do Compras, não da venda real do caixa. Desperdício = descarte ÷ abastecido.
      </p>
      {!linhas.length ? (
        <p className="texto-suave">Nenhum produto ligado à produção.</p>
      ) : (
        <div className="tabela-rolagem">
          <table className="tabela" aria-label="Relatório por produto">
            <thead>
              <tr>
                <th scope="col">Produto</th>
                {["Pedido", "Produzido", "Abastecido", "Sobra", "Descarte", "Desperdício", "Vendas 3 meses"].map(
                  (t) => (
                    <th key={t} scope="col" className="numero">
                      {t}
                    </th>
                  ),
                )}
              </tr>
            </thead>
            <tbody>
              {linhas.map((l) => (
                <tr key={l.produtoId}>
                  <td>{props.nome(l.produtoId)}</td>
                  <td className="numero">{numero(l.pedido)}</td>
                  <td className="numero">{numero(l.produzido)}</td>
                  <td className="numero">{numero(l.real)}</td>
                  <td className="numero">{numero(l.sobra)}</td>
                  <td className="numero">{numero(l.descarte)}</td>
                  <td className="numero">{l.real ? numero(l.desperdicio * 100, 1) + "%" : "—"}</td>
                  <td className="numero">{numero(l.vendas)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Secao>
  );
}

function PorDia(props: { r: Relatorio; nome: (id: string) => string; unidade: (id: string) => string }) {
  if (!props.r.porDia.length)
    return (
      <Secao titulo="Por dia">
        <p className="texto-suave">
          Nada ficou pronto no período. A ordem fica pronta quando a última etapa é concluída no Mapa.
        </p>
      </Secao>
    );
  return (
    <>
      {props.r.porDia.map((d) => (
        <Secao key={d.dia} titulo={dataLonga(d.dia)} sub={`${d.ordens} ordem(ns) pronta(s)`}>
          <ul className="lista-simples" aria-label={`Produzido em ${dataLonga(d.dia)}`}>
            {d.produtos.map((p) => (
              <li key={p.produtoId}>
                {props.nome(p.produtoId)} — {numero(p.quantidade)} {props.unidade(p.produtoId)}
              </li>
            ))}
          </ul>
          <p className="texto-suave">
            Tempo gasto {minutos(d.tempoGastoMin)} (pela ficha: produção {minutos(d.tempoPrevistoMin)}, equipe{" "}
            {minutos(d.tempoEquipeMin)}).
          </p>
          <TabelaCusto custo={d.custo} semCusto={d.semCusto} titulo={`Custo de ${dataLonga(d.dia)}`} />
        </Secao>
      ))}
    </>
  );
}

function PorProfissional(props: { r: Relatorio; nome: (id: string) => string; nomePessoa: (id: string) => string }) {
  if (!props.r.porProfissional.length)
    return (
      <Secao titulo="Por profissional">
        <p className="texto-suave">
          Nenhuma etapa concluída no período. No Mapa de Produção, quem toca Iniciar ou Concluir fica como responsável
          da etapa.
        </p>
      </Secao>
    );
  return (
    <>
      {props.r.porProfissional.map((p) => (
        <Secao
          key={p.pessoaId || "sem"}
          titulo={props.nomePessoa(p.pessoaId)}
          sub={`${p.etapas.length} etapa(s) · tempo gasto ${minutos(p.tempoGastoMin)} (pela ficha ${minutos(p.tempoPrevistoMin)})`}
        >
          <div className="tabela-rolagem">
            <table className="tabela" aria-label={`Etapas de ${props.nomePessoa(p.pessoaId)}`}>
              <thead>
                <tr>
                  <th scope="col">Dia</th>
                  <th scope="col">Produto</th>
                  <th scope="col">Etapa</th>
                  <th scope="col" className="numero">
                    Gasto
                  </th>
                  <th scope="col" className="numero">
                    Pela ficha
                  </th>
                  <th scope="col" className="numero">
                    Custo
                  </th>
                </tr>
              </thead>
              <tbody>
                {p.etapas.map((e) => (
                  <tr key={`${e.ordemNumero}-${e.etapa}`}>
                    <td>{dataLonga(e.dia)}</td>
                    <td>
                      {props.nome(e.produtoId)}
                      <br />
                      <small className="texto-suave">
                        Ordem nº {e.ordemNumero} · {numero(e.quantidade)}
                      </small>
                    </td>
                    <td>
                      {e.etapa}ª{e.processo ? " · " + (props.r.processos[e.processo] ?? e.processo) : ""}
                    </td>
                    <td className="numero">{minutos(e.gastoMin)}</td>
                    <td className="numero">{minutos(e.previstoMin)}</td>
                    <td className="numero">{reais(e.custo?.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <TabelaCusto
            custo={p.custo}
            semCusto={p.semCusto}
            titulo={`Custo das etapas de ${props.nomePessoa(p.pessoaId)}`}
          />
        </Secao>
      ))}
    </>
  );
}

function Estimativas(props: { r: Relatorio; nome: (id: string) => string }) {
  if (!props.r.estimativas.length)
    return (
      <Secao titulo="Estimativas">
        <p className="texto-suave">
          Nenhuma ordem aberta de hoje em diante. As ordens nascem quando a loja envia um pedido (MER - Pedidos de
          Produção).
        </p>
      </Secao>
    );
  return (
    <>
      {props.r.estimativas.map((d) => (
        <Secao
          key={d.dia}
          titulo={`${dataLonga(d.dia)}${d.dia === props.r.hoje ? " (hoje)" : d.dia === somarDias(props.r.hoje, 1) ? " (amanhã)" : ""}`}
          sub={`${d.ordens} ordem(ns) aberta(s) · produção ${minutos(d.tempoProducaoMin)} · equipe ${minutos(d.tempoEquipeMin)}`}
        >
          {d.porNivel.length ? (
            <ul className="lista-simples" aria-label={`Tempo por tipo de profissional em ${dataLonga(d.dia)}`}>
              {d.porNivel.map((n) => (
                <li key={n.nivel}>
                  {nomeDoNivel(n.nivel)}: {minutos(n.minutos)}
                </li>
              ))}
            </ul>
          ) : null}
          {d.ingredientes.length ? (
            <div className="tabela-rolagem">
              <table className="tabela" aria-label={`Ingredientes de ${dataLonga(d.dia)}`}>
                <thead>
                  <tr>
                    <th scope="col">Ingrediente</th>
                    <th scope="col" className="numero">
                      Quantidade
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {d.ingredientes.map((i) => (
                    <tr key={i.produtoId + i.unidade}>
                      <td>{props.nome(i.produtoId)}</td>
                      <td className="numero">
                        {numero(i.quantidade)} {i.unidade.toLowerCase()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="texto-suave">As etapas abertas não pedem ingrediente.</p>
          )}
          <TabelaCusto custo={d.custo} semCusto={d.semCusto} titulo={`Custo estimado de ${dataLonga(d.dia)}`} />
        </Secao>
      ))}
    </>
  );
}
