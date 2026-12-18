import { useCallback, useEffect, useState } from "react";
import { chamarApi, ErroApi } from "../api/cliente";
import { Campo, EscolhaUnica } from "../componentes/Campos";
import { Tela } from "../moldura/Tela";
import { Secao, Select } from "./produto/Partes";

// MER - Abastecimento (P-97, entrega 6, parte 5; migração para React, entrega 8 do plano; 16/12/2026; /novo/abastecimento). A produção
// entrega na loja: com conferência, alguém confere a saída; em 2 etapas, outra pessoa confere a chegada; no fim da janela, a sobra e o
// descarte. O servidor grava o pedido e o estoque do Compras juntos (a saída baixa o saldo; a sobra volta). Era o Abastecimento de
// dist/producao/telas-mapa.js, com as mesmas listas e formulários.
type Item = {
  produtoId: string;
  nome: string;
  unidade: string;
  quantidade: number | null;
  real: number | null;
  recebido: number | null;
  sobra: number | null;
  descarte: number | null;
  conferirNaLoja: boolean;
  comEstoque: boolean;
};
type Pedido = {
  id: string;
  numero: number;
  status: string;
  dataEntrega: string;
  janelaDe: string;
  janelaAte: string;
  conferencia: "nenhuma" | "1" | "2";
  conferenciaNome: string;
  conferenteId: string | null;
  conferenteLojaId: string | null;
  fechadoEm: string | null;
  itens: Item[];
};
type Painel = { podeLancar: boolean; prontos: Pedido[]; naLoja: Pedido[]; paraFechar: Pedido[]; fechados: Pedido[] };
type Pessoa = { id: string; nome: string };
type Carga =
  | { situacao: "carregando" }
  | { situacao: "erro"; mensagem: string }
  | { situacao: "pronta"; p: Painel; pessoas: Pessoa[] };
type Modo =
  | null
  | {
      tipo: "abastecer";
      pedido: Pedido;
      valores: Record<string, string>;
      conferenteId: string;
      conferirSo: "todos" | "curva";
    }
  | { tipo: "conferir"; pedido: Pedido; valores: Record<string, string>; conferenteId: string }
  | { tipo: "fechar"; pedido: Pedido; sobras: Record<string, string>; descartes: Record<string, string> }
  | { tipo: "folha"; pedido: Pedido };

const mensagemDe = (erro: unknown) =>
  erro instanceof ErroApi || erro instanceof Error ? erro.message : "Não foi possível falar com o servidor.";
const numero = (v: number | null | undefined) =>
  v == null ? "—" : v.toLocaleString("pt-BR", { maximumFractionDigits: 3 });
const dataCurta = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
const titulo = (p: Pedido) => `Nº ${p.numero} · ${dataCurta(p.dataEntrega)} · janela ${p.janelaDe}–${p.janelaAte}`;
/** Vazio = não informado (null); senão o número (vírgula ou ponto). */
const lerQtd = (t: string | undefined) => {
  if (t == null || !t.trim()) return null;
  const n = Number(t.replace(/\./g, "").replace(",", "."));
  return Number.isFinite(n) ? n : NaN;
};
const texto = (v: number | null | undefined) => (v == null ? "" : numero(v));

async function carregar() {
  const [p, { pessoas }] = await Promise.all([
    chamarApi<Painel>("/producao/abastecimento"),
    chamarApi<{ pessoas: Pessoa[] }>("/agenda/pessoas").catch(() => ({ pessoas: [] as Pessoa[] })),
  ]);
  return { p, pessoas };
}

export function Abastecimento() {
  const [carga, setCarga] = useState<Carga>({ situacao: "carregando" });
  const [modo, setModo] = useState<Modo>(null);
  const [aviso, setAviso] = useState<{ tipo: "erro" | "ok"; texto: string } | null>(null);
  const [ocupado, setOcupado] = useState(false);

  const recarregar = useCallback(async () => {
    try {
      setCarga({ situacao: "pronta", ...(await carregar()) });
    } catch (e) {
      setCarga({ situacao: "erro", mensagem: mensagemDe(e) });
    }
  }, []);
  useEffect(() => {
    void recarregar();
  }, [recarregar]);

  const pessoas = carga.situacao === "pronta" ? carga.pessoas : [];
  const nomePessoa = (id: string | null) =>
    id ? (pessoas.find((x) => x.id === id)?.nome ?? "Pessoa não encontrada") : "";

  async function executar<T>(acao: () => Promise<T>, ok: string | ((r: T) => string)) {
    setOcupado(true);
    setAviso(null);
    try {
      const r = await acao();
      await recarregar();
      setModo(null);
      setAviso({ tipo: "ok", texto: typeof ok === "string" ? ok : ok(r) });
    } catch (e) {
      setAviso({ tipo: "erro", texto: mensagemDe(e) });
      if (e instanceof ErroApi && e.status === 409) {
        setModo(null);
        await recarregar();
      }
    } finally {
      setOcupado(false);
    }
  }
  /** Os números digitados; o primeiro inválido vira o aviso. */
  function lerTodos(
    valores: Record<string, string>,
    itens: Item[],
    obrigatorio: string,
  ): Record<string, number | null> | string {
    const r: Record<string, number | null> = {};
    for (const i of itens) {
      const q = lerQtd(valores[i.produtoId]);
      if (q != null && (Number.isNaN(q) || q < 0)) return `${i.nome}: quantidade inválida.`;
      if (obrigatorio && q == null)
        return `${obrigatorio} ${i.nome}${obrigatorio.startsWith("Informe quanto foi") ? " (pode ser 0)." : "."}`;
      r[i.produtoId] = q;
    }
    return r;
  }
  function salvar() {
    if (!modo || modo.tipo === "folha") return;
    const id = encodeURIComponent(modo.pedido.id);
    if (modo.tipo === "abastecer") {
      if (modo.pedido.conferencia !== "nenhuma" && !modo.conferenteId)
        return setAviso({ tipo: "erro", texto: "Este pedido tem conferência: escolha quem conferiu." });
      const reais = lerTodos(modo.valores, modo.pedido.itens, "Informe quanto foi de");
      if (typeof reais === "string") return setAviso({ tipo: "erro", texto: reais });
      void executar(
        () =>
          chamarApi<{ status: string }>(`/producao/pedidos/${id}/abastecer`, {
            metodo: "POST",
            corpo: { reais, conferenteId: modo.conferenteId, conferirSo: modo.conferirSo },
          }),
        (r) =>
          r.status === "conferencia_loja" ? "Abastecido: falta a conferência na loja." : "Abastecimento registrado.",
      );
    } else if (modo.tipo === "conferir") {
      if (!modo.conferenteId) return setAviso({ tipo: "erro", texto: "Escolha quem conferiu na loja." });
      const aConferir = modo.pedido.itens.filter((i) => i.conferirNaLoja);
      const recebidos = lerTodos(modo.valores, aConferir, "Informe quanto chegou de");
      if (typeof recebidos === "string") return setAviso({ tipo: "erro", texto: recebidos });
      void executar(
        () =>
          chamarApi(`/producao/pedidos/${id}/conferir-loja`, {
            metodo: "POST",
            corpo: { recebidos, conferenteId: modo.conferenteId },
          }),
        "Chegada conferida.",
      );
    } else {
      const sobras = lerTodos(modo.sobras, modo.pedido.itens, "");
      if (typeof sobras === "string") return setAviso({ tipo: "erro", texto: sobras });
      const descartes = lerTodos(modo.descartes, modo.pedido.itens, "");
      if (typeof descartes === "string") return setAviso({ tipo: "erro", texto: descartes });
      const valores = Object.fromEntries(
        modo.pedido.itens.map((i) => [
          i.produtoId,
          { sobra: sobras[i.produtoId] ?? null, descarte: descartes[i.produtoId] ?? null },
        ]),
      );
      void executar(
        () => chamarApi(`/producao/pedidos/${id}/fechar`, { metodo: "POST", corpo: { valores } }),
        "Pedido fechado.",
      );
    }
  }

  const p = carga.situacao === "pronta" ? carga.p : null;
  const formAberto = modo && modo.tipo !== "folha";
  const rotuloSalvar =
    modo?.tipo === "abastecer"
      ? "Registrar abastecimento"
      : modo?.tipo === "conferir"
        ? "Confirmar chegada"
        : "Fechar pedido";
  return (
    <Tela
      origem="mercadorias"
      titulo="MER - Abastecimento"
      subtitulo="A produção entrega na loja"
      acoes={
        formAberto ? (
          <>
            <button type="button" className="botao" onClick={() => setModo(null)}>
              Voltar
            </button>
            <button type="button" className="botao botao-cheio" disabled={ocupado} onClick={salvar}>
              {ocupado ? "Salvando…" : rotuloSalvar}
            </button>
          </>
        ) : modo?.tipo === "folha" ? (
          <button type="button" className="botao botao-cheio" onClick={() => setModo(null)}>
            Fechar
          </button>
        ) : null
      }
    >
      {aviso ? (
        <p
          className={aviso.tipo === "erro" ? "aviso aviso-erro" : "aviso aviso-ok"}
          role={aviso.tipo === "erro" ? "alert" : "status"}
        >
          {aviso.texto}
        </p>
      ) : null}
      {carga.situacao === "carregando" ? (
        <p className="texto-suave" role="status">
          Carregando…
        </p>
      ) : carga.situacao === "erro" ? (
        <p className="aviso aviso-erro" role="alert">
          {carga.mensagem}
        </p>
      ) : modo?.tipo === "abastecer" ? (
        <Secao titulo="Abastecer a loja" sub={titulo(modo.pedido)}>
          {modo.pedido.conferencia !== "nenhuma" ? (
            <>
              <QuemConferiu
                rotulo="Conferido por (saída)"
                dica={modo.pedido.conferenciaNome + "."}
                pessoas={pessoas}
                valor={modo.conferenteId}
                aoMudar={(conferenteId) => setModo({ ...modo, conferenteId })}
              />
              <EscolhaUnica
                rotulo="Conferir"
                opcoes={[
                  { valor: "todos", titulo: "Todos os produtos" },
                  {
                    valor: "curva",
                    titulo: "Só a curva A",
                    detalhe:
                      "Os 20% que mais vendem nos últimos 3 meses (a bolinha verde do Compras), até o S2 ter as vendas.",
                  },
                ]}
                valor={modo.conferirSo}
                aoEscolher={(conferirSo) => setModo({ ...modo, conferirSo })}
              />
            </>
          ) : null}
          <Valores
            itens={modo.pedido.itens}
            colunas={[
              {
                rotulo: "Real (foi para a loja)",
                valores: modo.valores,
                aoMudar: (valores) => setModo({ ...modo, valores }),
              },
            ]}
          />
          <p className="texto-suave">Produto com estoque: o que foi para a loja sai do saldo do Compras.</p>
        </Secao>
      ) : modo?.tipo === "conferir" ? (
        <Secao titulo="Conferir chegada na loja" sub={titulo(modo.pedido)}>
          <QuemConferiu
            rotulo="Conferido na loja por"
            dica={`Outra pessoa, não quem conferiu a saída (${nomePessoa(modo.pedido.conferenteId) || "—"}).`}
            pessoas={pessoas}
            valor={modo.conferenteId}
            aoMudar={(conferenteId) => setModo({ ...modo, conferenteId })}
          />
          <Valores
            itens={modo.pedido.itens.filter((i) => i.conferirNaLoja)}
            colunas={[{ rotulo: "Chegou", valores: modo.valores, aoMudar: (valores) => setModo({ ...modo, valores }) }]}
          />
        </Secao>
      ) : modo?.tipo === "fechar" ? (
        <Secao titulo="Fechar: sobra e descarte" sub={titulo(modo.pedido)}>
          <Valores
            itens={modo.pedido.itens}
            colunas={[
              { rotulo: "Sobra", valores: modo.sobras, aoMudar: (sobras) => setModo({ ...modo, sobras }) },
              { rotulo: "Descarte", valores: modo.descartes, aoMudar: (descartes) => setModo({ ...modo, descartes }) },
            ]}
          />
          <p className="texto-suave">
            A sobra de produto com estoque volta para o saldo do Compras; o descarte só fica registrado. Sobra e
            descarte não passam do que chegou.
          </p>
        </Secao>
      ) : modo?.tipo === "folha" ? (
        <Folha pedido={modo.pedido} nomePessoa={nomePessoa} />
      ) : p ? (
        <>
          <p className="texto-suave">
            A produção entrega na loja. Com conferência, alguém confere a saída; em 2 etapas, outra pessoa confere a
            chegada. No fim da janela, registre sobra e descarte: a sobra de produto com estoque volta para o saldo.
          </p>
          <Lista
            titulo="Prontos para abastecer"
            lista={p.prontos}
            vazio="Nada pronto agora. Os pedidos aparecem aqui quando todas as etapas são concluídas no mapa."
            acao={
              p.podeLancar
                ? {
                    rotulo: "Abastecer",
                    fazer: (x) => {
                      setAviso(null);
                      setModo({
                        tipo: "abastecer",
                        pedido: x,
                        valores: Object.fromEntries(x.itens.map((i) => [i.produtoId, texto(i.quantidade)])),
                        conferenteId: "",
                        conferirSo: "todos",
                      });
                    },
                  }
                : null
            }
          />
          <Lista
            titulo="Conferir na loja"
            lista={p.naLoja}
            vazio="Nenhum pedido esperando conferência na loja."
            acao={
              p.podeLancar
                ? {
                    rotulo: "Conferir chegada",
                    fazer: (x) => {
                      setAviso(null);
                      setModo({ tipo: "conferir", pedido: x, valores: {}, conferenteId: "" });
                    },
                  }
                : null
            }
          />
          <Lista
            titulo="Fechar: sobra e descarte"
            lista={p.paraFechar}
            vazio="Nada para fechar."
            acao={
              p.podeLancar
                ? {
                    rotulo: "Fechar",
                    fazer: (x) => {
                      setAviso(null);
                      setModo({ tipo: "fechar", pedido: x, sobras: {}, descartes: {} });
                    },
                  }
                : null
            }
          />
          <Lista
            titulo="Fechados"
            lista={p.fechados}
            vazio="Nenhum pedido fechado ainda."
            acao={{
              rotulo: "Ver folha",
              fazer: (x) => {
                setAviso(null);
                setModo({ tipo: "folha", pedido: x });
              },
            }}
          />
        </>
      ) : null}
    </Tela>
  );
}

function Lista(props: {
  titulo: string;
  lista: Pedido[];
  vazio: string;
  acao: { rotulo: string; fazer: (p: Pedido) => void } | null;
}) {
  return (
    <Secao titulo={`${props.titulo} (${props.lista.length})`}>
      {!props.lista.length ? (
        <p className="texto-suave">{props.vazio}</p>
      ) : (
        <ul className="lista" aria-label={props.titulo}>
          {props.lista.map((x) => (
            <li key={x.id} className="item">
              <div className="item-principal">
                <strong>{titulo(x)}</strong>
                <small>
                  {x.itens.length} produto(s) · {x.conferenciaNome}
                </small>
              </div>
              {props.acao ? (
                <div className="item-acoes">
                  <button
                    type="button"
                    className="botao"
                    aria-label={`${props.acao.rotulo} o pedido nº ${x.numero}`}
                    onClick={() => props.acao?.fazer(x)}
                  >
                    {props.acao.rotulo}
                  </button>
                </div>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </Secao>
  );
}

function QuemConferiu(props: {
  rotulo: string;
  dica: string;
  pessoas: Pessoa[];
  valor: string;
  aoMudar: (v: string) => void;
}) {
  return (
    <Campo rotulo={props.rotulo} dica={props.dica}>
      {(a) => (
        <Select
          id={a.id}
          valor={props.valor}
          vazio="Escolha"
          opcoes={props.pessoas.map((x) => [x.id, x.nome] as const)}
          aoMudar={props.aoMudar}
        />
      )}
    </Campo>
  );
}

/** A tabela do pedido com uma ou duas colunas de números (real, chegou; sobra e descarte). */
function Valores(props: {
  itens: Item[];
  colunas: { rotulo: string; valores: Record<string, string>; aoMudar: (v: Record<string, string>) => void }[];
}) {
  if (!props.itens.length) return <p className="texto-suave">Nenhum produto da curva A neste pedido.</p>;
  return (
    <div className="tabela-rolagem">
      <table className="tabela" aria-label="Produtos do pedido">
        <thead>
          <tr>
            <th scope="col">Produto</th>
            <th scope="col" className="numero">
              Pedido
            </th>
            {props.colunas.map((c) => (
              <th key={c.rotulo} scope="col">
                {c.rotulo}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {props.itens.map((i) => (
            <tr key={i.produtoId}>
              <td>
                {i.nome}
                {i.real != null ? (
                  <>
                    <br />
                    <small className="texto-suave">Saiu {numero(i.recebido ?? i.real)}</small>
                  </>
                ) : null}
              </td>
              <td className="numero">
                {numero(i.quantidade)} {i.unidade}
              </td>
              {props.colunas.map((c) => (
                <td key={c.rotulo}>
                  <input
                    className="campo-qtd"
                    inputMode="decimal"
                    aria-label={`${c.rotulo} de ${i.nome}`}
                    placeholder="—"
                    value={c.valores[i.produtoId] ?? ""}
                    onChange={(e) => c.aoMudar({ ...c.valores, [i.produtoId]: e.target.value })}
                  />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Folha(props: { pedido: Pedido; nomePessoa: (id: string | null) => string }) {
  const x = props.pedido;
  const quem = [
    x.conferenteId ? "Saída conferida por " + props.nomePessoa(x.conferenteId) : "",
    x.conferenteLojaId ? "chegada por " + props.nomePessoa(x.conferenteLojaId) : "",
  ]
    .filter(Boolean)
    .join(" · ");
  return (
    <Secao titulo={`Folha do pedido nº ${x.numero}`} sub={titulo(x)}>
      <div className="tabela-rolagem">
        <table className="tabela" aria-label="Folha do pedido">
          <thead>
            <tr>
              <th scope="col">Produto</th>
              <th scope="col" className="numero">
                Pedido
              </th>
              <th scope="col" className="numero">
                Real
              </th>
              <th scope="col" className="numero">
                Sobra
              </th>
              <th scope="col" className="numero">
                Descarte
              </th>
            </tr>
          </thead>
          <tbody>
            {x.itens.map((i) => (
              <tr key={i.produtoId}>
                <td>{i.nome}</td>
                <td className="numero">{numero(i.quantidade)}</td>
                <td className="numero">{numero(i.recebido ?? i.real)}</td>
                <td className="numero">{numero(i.sobra)}</td>
                <td className="numero">{numero(i.descarte)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {quem ? <p className="texto-suave">{quem}.</p> : null}
    </Secao>
  );
}
