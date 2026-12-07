import { textoDoSaldo, type EstoqueNoDia, type PainelDoDia, type ProdutoDoEstoqueNoDia } from "@cicluz/shared";
import { useCallback, useEffect, useState } from "react";
import { chamarApi, ErroApi } from "../api/cliente";
import { Campo, escreverNumero, lerNumero } from "../componentes/Campos";
import { Tela } from "../moldura/Tela";
import { SOBRAS } from "./EstoquesHorario";

// MER - Estoque de Horário do Dia (P-76, itens 3 e 4 da P-74; dados em tabela, 0045). Feita para o celular do setor:
// - na janela de agora, a loja vê só o que tem saldo e puxa pelo utensílio padrão da Ficha (ex.: 1 ASSADEIRA = 30 un);
// - quando a janela acaba, alguém conta a sobra (como a coluna SOBRA da planilha) e o sistema aplica a regra do estoque.
// A entrada vem da Produção, quando o pedido do estoque é abastecido.

type Estado =
  { situacao: "carregando" } | { situacao: "pronta"; painel: PainelDoDia } | { situacao: "erro"; mensagem: string };
const mensagemDe = (erro: unknown) =>
  erro instanceof ErroApi || erro instanceof Error ? erro.message : "Não foi possível falar com o servidor.";
const doisDigitos = (n: number) => String(n).padStart(2, "0");
const isoDoDia = (d: Date) => `${d.getFullYear()}-${doisDigitos(d.getMonth() + 1)}-${doisDigitos(d.getDate())}`;
const diaCurto = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(2, 4)}`;
const somarDias = (iso: string, n: number) => {
  const d = new Date(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, Number(iso.slice(8, 10)));
  d.setDate(d.getDate() + n);
  return isoDoDia(d);
};
const horaAgora = () => {
  const d = new Date();
  return `${doisDigitos(d.getHours())}:${doisDigitos(d.getMinutes())}`;
};

type Momento = "agora" | "encerrada" | "fechada" | "antes";
function momentoDe(e: EstoqueNoDia, data: string, hoje: string, agora: string): Momento {
  if (e.fechado) return "fechada";
  if (data < hoje || (data === hoje && agora >= e.janelaFim)) return "encerrada";
  if (data === hoje && agora >= e.janelaInicio) return "agora";
  return "antes";
}
const ROTULO_MOMENTO: Record<Momento, string> = {
  agora: "Agora",
  encerrada: "Janela encerrada: lance a sobra",
  fechada: "Sobra lançada",
  antes: "Ainda não começou",
};

export function EstoqueHorarioDia() {
  const hoje = isoDoDia(new Date());
  const [data, setData] = useState(hoje);
  const [estado, setEstado] = useState<Estado>({ situacao: "carregando" });
  const [aviso, setAviso] = useState<{ tipo: "erro" | "ok"; texto: string } | null>(null);
  const [agora, setAgora] = useState(horaAgora);

  const carregar = useCallback(async (dia: string) => {
    try {
      setEstado({ situacao: "pronta", painel: await chamarApi<PainelDoDia>(`/estoques-horario/dia?data=${dia}`) });
    } catch (erro) {
      setEstado({ situacao: "erro", mensagem: mensagemDe(erro) });
    }
  }, []);
  // Outro dia: o aviso do que foi feito no dia anterior sai junto.
  useEffect(() => {
    setEstado({ situacao: "carregando" });
    setAviso(null);
    void carregar(data);
  }, [carregar, data]);
  // A janela de agora muda com o relógio.
  useEffect(() => {
    const t = window.setInterval(() => setAgora(horaAgora()), 30000);
    return () => window.clearInterval(t);
  }, []);

  const aoGravar = (painel: PainelDoDia, texto: string) => {
    setEstado({ situacao: "pronta", painel });
    setAviso({ tipo: "ok", texto });
  };
  const aoErrar = (erro: unknown) => setAviso({ tipo: "erro", texto: mensagemDe(erro) });

  return (
    <Tela
      origem="mercadorias"
      titulo="MER - Estoque de Horário do Dia"
      subtitulo={`Dia ${diaCurto(data)} · agora ${agora}`}
    >
      <div className="botoes">
        <button type="button" className="botao" onClick={() => setData(somarDias(data, -1))}>
          Dia anterior
        </button>
        {data !== hoje ? (
          <button type="button" className="botao" onClick={() => setData(hoje)}>
            Hoje
          </button>
        ) : null}
        {data < hoje ? (
          <button type="button" className="botao" onClick={() => setData(somarDias(data, 1))}>
            Próximo dia
          </button>
        ) : null}
      </div>
      {aviso ? (
        <p
          className={aviso.tipo === "erro" ? "aviso aviso-erro" : "aviso aviso-ok"}
          role={aviso.tipo === "erro" ? "alert" : "status"}
        >
          {aviso.texto}
        </p>
      ) : null}
      {estado.situacao === "carregando" ? (
        <p className="texto-suave" role="status">
          Carregando…
        </p>
      ) : estado.situacao === "erro" ? (
        <p className="aviso aviso-erro" role="alert">
          {estado.mensagem}
        </p>
      ) : estado.painel.estoques.length === 0 ? (
        <p className="texto-suave">Nenhum estoque de horário cadastrado (MER - Estoques de Horário).</p>
      ) : (
        estado.painel.estoques.map((e) => {
          const momento = momentoDe(e, data, hoje, agora);
          return (
            <section key={e.estoqueId} className="bloco" aria-label={`${e.nome}, ${e.janelaInicio} às ${e.janelaFim}`}>
              <h2 className="secao-titulo">
                {e.nome} · {e.janelaInicio}–{e.janelaFim}
              </h2>
              <p className="texto-suave">
                <span className="etiqueta">{ROTULO_MOMENTO[momento]}</span> Sobra: {SOBRAS[e.regraSobra]}.
              </p>
              {momento === "agora" ? (
                <Puxar data={data} estoque={e} aoGravar={aoGravar} aoErrar={aoErrar} />
              ) : momento === "encerrada" ? (
                <LancarSobra data={data} estoque={e} aoGravar={aoGravar} aoErrar={aoErrar} />
              ) : (
                <Resumo estoque={e} />
              )}
            </section>
          );
        })
      )}
    </Tela>
  );
}

type AcoesProps = {
  data: string;
  estoque: EstoqueNoDia;
  aoGravar: (p: PainelDoDia, texto: string) => void;
  aoErrar: (e: unknown) => void;
};

/** Janela de agora: só o que tem saldo, puxado pelo utensílio padrão (ou em unidades, sem utensílio). */
function Puxar({ data, estoque, aoGravar, aoErrar }: AcoesProps) {
  const comSaldo = estoque.produtos.filter((p) => p.saldo > 0);
  if (!comSaldo.length) return <p className="texto-suave">Nada com saldo nesta janela.</p>;
  return (
    <ul className="lista" aria-label={`Produtos com saldo em ${estoque.nome}`}>
      {comSaldo.map((p) => (
        <LinhaPuxar key={p.produtoId} data={data} estoque={estoque} produto={p} aoGravar={aoGravar} aoErrar={aoErrar} />
      ))}
    </ul>
  );
}

function LinhaPuxar({ data, estoque, produto: p, aoGravar, aoErrar }: AcoesProps & { produto: ProdutoDoEstoqueNoDia }) {
  const [quantos, setQuantos] = useState("1");
  const [gravando, setGravando] = useState(false);
  const porUtensilio = p.utensilio && p.utensilio.quantidade > 0 ? p.utensilio.quantidade : null;
  const n = lerNumero(quantos) ?? 0;
  const quantidade = porUtensilio ? n * porUtensilio : n;
  async function puxar() {
    setGravando(true);
    try {
      const painel = await chamarApi<PainelDoDia>("/estoques-horario/dia/puxar", {
        metodo: "POST",
        corpo: { data, estoqueId: estoque.estoqueId, produtoId: p.produtoId, quantidade },
      });
      aoGravar(painel, `Puxado: ${escreverNumero(quantidade)} ${p.unidade} de ${p.nome}.`);
      setQuantos("1");
    } catch (erro) {
      aoErrar(erro);
    } finally {
      setGravando(false);
    }
  }
  return (
    <li className="item">
      <div className="item-principal">
        <strong>{p.nome}</strong>
        <small>Saldo {textoDoSaldo(p.saldo, p.unidade, p.utensilio)}</small>
      </div>
      <div className="item-acoes">
        <Campo rotulo={porUtensilio ? `Quantas ${p.utensilio!.nome}?` : `Quanto? (${p.unidade})`}>
          {(props) => (
            <input {...props} inputMode="decimal" value={quantos} onChange={(ev) => setQuantos(ev.target.value)} />
          )}
        </Campo>
        <button
          type="button"
          className="botao botao-cheio"
          disabled={gravando || !(quantidade > 0)}
          onClick={() => void puxar()}
          aria-label={`Puxar ${p.nome}`}
        >
          {gravando ? "Puxando…" : `Puxar ${escreverNumero(quantidade)} ${p.unidade}`}
        </button>
      </div>
    </li>
  );
}

/** Fim da janela: a sobra contada de cada produto (vem o saldo do sistema; vale o que for contado). */
function LancarSobra({ data, estoque, aoGravar, aoErrar }: AcoesProps) {
  const [contado, setContado] = useState<Record<string, string>>(() =>
    Object.fromEntries(estoque.produtos.map((p) => [p.produtoId, escreverNumero(Math.max(0, p.saldo))])),
  );
  const [semProximo, setSemProximo] = useState<Record<string, "reaproveitamento" | "perda" | "">>({});
  const [gravando, setGravando] = useState(false);
  if (!estoque.produtos.length) return <p className="texto-suave">Nenhum produto neste estoque.</p>;
  async function fechar() {
    setGravando(true);
    try {
      const sobras = estoque.produtos.map((p) => ({
        produtoId: p.produtoId,
        contado: lerNumero(contado[p.produtoId] ?? "") ?? 0,
        semProximo: semProximo[p.produtoId] || null,
      }));
      const painel = await chamarApi<PainelDoDia>("/estoques-horario/dia/fechar", {
        metodo: "POST",
        corpo: { data, estoqueId: estoque.estoqueId, sobras },
      });
      aoGravar(painel, `Sobra de ${estoque.nome} lançada.`);
    } catch (erro) {
      aoErrar(erro);
    } finally {
      setGravando(false);
    }
  }
  return (
    <>
      <ul className="lista" aria-label={`Sobra de ${estoque.nome}`}>
        {estoque.produtos.map((p) => {
          const destino =
            estoque.regraSobra === "proximo"
              ? p.proximo
                ? `vai para ${p.proximo.nome}`
                : "não há próximo estoque hoje"
              : SOBRAS[estoque.regraSobra].toLowerCase();
          return (
            <li key={p.produtoId} className="item">
              <div className="item-principal">
                <strong>{p.nome}</strong>
                <small>
                  Sistema: {textoDoSaldo(p.saldo, p.unidade, p.utensilio)} · {destino}
                </small>
              </div>
              <div className="item-acoes">
                <Campo rotulo={`Sobra contada de ${p.nome} (${p.unidade})`}>
                  {(props) => (
                    <input
                      {...props}
                      inputMode="decimal"
                      value={contado[p.produtoId] ?? ""}
                      onChange={(ev) => setContado((c) => ({ ...c, [p.produtoId]: ev.target.value }))}
                    />
                  )}
                </Campo>
                {estoque.regraSobra === "proximo" && !p.proximo ? (
                  <Campo rotulo={`Sem próximo estoque: para onde vai a sobra de ${p.nome}?`}>
                    {(props) => (
                      <select
                        {...props}
                        value={semProximo[p.produtoId] ?? ""}
                        onChange={(ev) =>
                          setSemProximo((s) => ({
                            ...s,
                            [p.produtoId]: ev.target.value as "reaproveitamento" | "perda" | "",
                          }))
                        }
                      >
                        <option value="">Escolha</option>
                        <option value="reaproveitamento">Reaproveitamento</option>
                        <option value="perda">Perda</option>
                      </select>
                    )}
                  </Campo>
                ) : null}
              </div>
            </li>
          );
        })}
      </ul>
      <div className="botoes">
        <button type="button" className="botao botao-cheio" disabled={gravando} onClick={() => void fechar()}>
          {gravando ? "Lançando…" : `Lançar a sobra e fechar ${estoque.nome}`}
        </button>
      </div>
    </>
  );
}

function Resumo({ estoque }: { estoque: EstoqueNoDia }) {
  if (!estoque.produtos.length) return <p className="texto-suave">Nenhum produto neste estoque.</p>;
  return (
    <ul className="lista" aria-label={`Resumo de ${estoque.nome}`}>
      {estoque.produtos.map((p) => (
        <li key={p.produtoId} className="item">
          <div className="item-principal">
            <strong>{p.nome}</strong>
            <small>
              Entrou {escreverNumero(p.entrou)} · puxado {escreverNumero(p.puxado)} · saldo{" "}
              {textoDoSaldo(p.saldo, p.unidade, p.utensilio)}
            </small>
          </div>
        </li>
      ))}
    </ul>
  );
}
