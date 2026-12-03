import { Conplus } from "@cicluz/shared";
import { useCallback, useEffect, useMemo, useState } from "react";
import { chamarApi } from "../../api/cliente";
import { Janela } from "../../componentes/Arvore";
import { Campo } from "../../componentes/Campos";
import { Conferencia, Previa } from "./Conferencia";
import { useConplus } from "./contexto";
import { baixarTxt, carimbo, conferirCom } from "./dados";

// Aba Eventos do mês (registro E): cada lançamento ganha o SEQ no servidor, na hora em que é guardado, e o número nunca
// volta. O arquivo do período é montado dos lançamentos guardados: reenviar gera as mesmas linhas com o mesmo SEQ, e o
// Questor ignora o que já gravou. A coluna 2 é o código da empresa no Questor (resposta da ConPlus de 03/12/2026).

const digitos = (v: string) => v.replace(/\D/g, "");
const NOVO = { contrato: "", evento: "", referencia: "", valor: "" };

export function AbaEventos() {
  const { empresas, tabelas, carregarTabelas, contratos } = useConplus();
  const [cnpj, setCnpj] = useState(Conplus.CNPJ_HOMOLOGACAO);
  const [periodo, setPeriodo] = useState("");
  const [novo, setNovo] = useState(NOVO);
  const [lista, setLista] = useState<Conplus.LancamentoConplus[]>([]);
  const [erro, setErro] = useState("");
  const [aviso, setAviso] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [removendo, setRemovendo] = useState<Conplus.LancamentoConplus | null>(null);

  useEffect(() => {
    void carregarTabelas(["periodos_calculo", "eventos"]);
  }, [carregarTabelas]);

  const empresa = empresas.find((e) => e.cnpj === cnpj) ?? empresas[0];
  const cnpjDig = digitos(empresa?.cnpj ?? "");
  const periodos = useMemo(
    () =>
      (tabelas.periodos_calculo ?? [])
        .filter((x) => x.cnpj === cnpjDig)
        .sort((a, b) => Number(b.codigo) - Number(a.codigo)),
    [tabelas.periodos_calculo, cnpjDig],
  );
  const eventosDaEmpresa = useMemo(() => {
    const t = (tabelas.eventos ?? []).filter((x) => x.cnpj === cnpjDig);
    return t.length ? t : null;
  }, [tabelas.eventos, cnpjDig]);
  const contratosDaEmpresa = useMemo(() => contratos.filter((x) => x.cnpj === cnpjDig), [contratos, cnpjDig]);

  const carregar = useCallback(async () => {
    if (!/^\d+$/.test(periodo) || cnpjDig.length !== 14) {
      setLista([]);
      return;
    }
    try {
      setLista(await chamarApi<Conplus.LancamentoConplus[]>(`/conplus/eventos?cnpj=${cnpjDig}&periodo=${periodo}`));
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Não foi possível carregar os lançamentos.");
    }
  }, [periodo, cnpjDig]);
  useEffect(() => {
    void carregar();
  }, [carregar]);

  const avisos = novo.evento
    ? Conplus.avisosDoLancamento(
        { evento: Number(novo.evento), referencia: novo.referencia || "0", valor: novo.valor || "0" },
        eventosDaEmpresa,
      )
    : [];

  async function guardar() {
    const r = Conplus.lancamentoNovoSchema.safeParse({
      cnpj: cnpjDig,
      periodo,
      ...novo,
      referencia: novo.referencia || "0,00",
      valor: novo.valor || "0,00",
    });
    if (!r.success) {
      setErro(r.error.issues[0]?.message ?? "Confira os campos.");
      return;
    }
    setOcupado(true);
    setErro("");
    try {
      const feito = await chamarApi<Conplus.LancamentoConplus>("/conplus/eventos", { metodo: "POST", corpo: r.data });
      setAviso(`Lançamento guardado com SEQ ${feito.seq}${avisos.length ? ", com aviso de unidade: confira." : "."}`);
      setNovo((x) => ({ ...NOVO, contrato: x.contrato }));
      await carregar();
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Não foi possível guardar. Tente de novo.");
    } finally {
      setOcupado(false);
    }
  }

  async function remover(x: Conplus.LancamentoConplus) {
    setOcupado(true);
    try {
      await chamarApi(`/conplus/eventos/${x.id}`, { metodo: "DELETE" });
      setRemovendo(null);
      await carregar();
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Não foi possível remover.");
    } finally {
      setOcupado(false);
    }
  }

  const arquivo = useMemo(() => {
    if (!empresa || !lista.length) return null;
    const linhas = Conplus.montarEventos(
      lista.map((x) => ({
        periodo: String(x.periodo),
        seq: String(x.seq),
        contrato: String(x.contrato),
        evento: String(x.evento),
        referencia: x.referencia,
        valor: x.valor,
      })),
      empresa,
    );
    const texto = Conplus.juntar(linhas);
    return { linhas, texto, conferencia: Conplus.validar(texto, { conferir: conferirCom(tabelas, empresa.cnpj) }) };
  }, [lista, empresa, tabelas]);

  if (!empresa) return null;
  const nomeContrato = (n: number) => contratosDaEmpresa.find((c) => c.contrato === n)?.nome ?? "";

  return (
    <div className="bloco">
      <p className="texto-suave">
        A linha E identifica o empregado pelo código do contrato no Questor (CODIGOFUNCCONTR), não pelo CPF. Os
        contratos importados na aba Colaboradores aparecem como sugestão.
      </p>
      <div className="conplus-linha-campos">
        <Campo rotulo="Empresa" dica={`Código no Questor: ${empresa.codigo}`}>
          {(p) => (
            <select
              {...p}
              value={empresa.cnpj}
              onChange={(e) => {
                setCnpj(e.target.value);
                setPeriodo("");
              }}
            >
              {empresas.map((e) => (
                <option key={e.cnpj} value={e.cnpj}>
                  {e.nome}
                </option>
              ))}
            </select>
          )}
        </Campo>
        <Campo
          rotulo="Período de cálculo *"
          dica={
            periodos.length
              ? "Da tabela Períodos de cálculo"
              : "Importe a tabela Períodos de cálculo (aba Códigos) ou digite o código"
          }
        >
          {(p) =>
            periodos.length ? (
              <select {...p} value={periodo} onChange={(e) => setPeriodo(e.target.value)}>
                <option value="">Escolha</option>
                {periodos.map((x) => (
                  <option key={x.codigo} value={x.codigo}>
                    {x.codigo} · {x.descricao}
                  </option>
                ))}
              </select>
            ) : (
              <input
                {...p}
                inputMode="numeric"
                value={periodo}
                onChange={(e) => setPeriodo(e.target.value.replace(/\D/g, ""))}
              />
            )
          }
        </Campo>
      </div>

      <section aria-labelledby="conplus-ev-novo" className="conplus-cartao">
        <h2 id="conplus-ev-novo" className="secao-titulo">
          Novo lançamento
        </h2>
        <div className="conplus-linha-campos">
          <Campo rotulo="Contrato *" dica="CODIGOFUNCCONTR">
            {(p) => (
              <>
                <input
                  {...p}
                  inputMode="numeric"
                  list="conplus-ev-contratos"
                  value={novo.contrato}
                  onChange={(e) => setNovo({ ...novo, contrato: e.target.value })}
                />
                <datalist id="conplus-ev-contratos">
                  {contratosDaEmpresa.map((c) => (
                    <option key={c.id} value={c.contrato} label={c.nome} />
                  ))}
                </datalist>
              </>
            )}
          </Campo>
          <Campo
            rotulo="Evento *"
            dica={
              eventosDaEmpresa ? "Da tabela de eventos da empresa" : "Tabela de eventos não importada: sem conferência"
            }
          >
            {(p) => (
              <>
                <input
                  {...p}
                  inputMode="numeric"
                  list="conplus-ev-eventos"
                  value={novo.evento}
                  onChange={(e) => setNovo({ ...novo, evento: e.target.value })}
                />
                <datalist id="conplus-ev-eventos">
                  {(eventosDaEmpresa ?? []).map((x) => (
                    <option key={x.codigo} value={x.codigo} label={`${x.descricao} · ${x.dados["TIPOHRV"] ?? ""}`} />
                  ))}
                </datalist>
              </>
            )}
          </Campo>
          <Campo rotulo="Referência *" dica="Horas ou dias, com vírgula (0,00 se não usar)">
            {(p) => (
              <input
                {...p}
                inputMode="decimal"
                placeholder="0,00"
                value={novo.referencia}
                onChange={(e) => setNovo({ ...novo, referencia: e.target.value })}
              />
            )}
          </Campo>
          <Campo rotulo="Valor *" dica="Em reais, com vírgula (0,00 se não usar)">
            {(p) => (
              <input
                {...p}
                inputMode="decimal"
                placeholder="0,00"
                value={novo.valor}
                onChange={(e) => setNovo({ ...novo, valor: e.target.value })}
              />
            )}
          </Campo>
        </div>
        {avisos.length ? (
          <ul className="conplus-apontamentos conplus-apontamentos-alerta" aria-live="polite">
            {avisos.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        ) : null}
        {erro ? (
          <p className="aviso aviso-erro" role="alert">
            {erro}
          </p>
        ) : null}
        {aviso ? (
          <p className="aviso aviso-ok" role="status">
            {aviso}
          </p>
        ) : null}
        <div className="botoes">
          <button
            type="button"
            className="botao botao-cheio"
            disabled={ocupado || !periodo}
            onClick={() => void guardar()}
          >
            Guardar lançamento (gera o SEQ)
          </button>
        </div>
      </section>

      <section aria-labelledby="conplus-ev-lista">
        <h2 id="conplus-ev-lista" className="secao-titulo">
          Lançamentos do período {periodo || "—"} · {lista.length}
        </h2>
        {lista.length ? (
          <ul className="lista">
            {lista.map((x) => (
              <li key={x.id} className="item">
                <div className="item-principal">
                  <strong>
                    Contrato {x.contrato} · SEQ {x.seq} · evento {x.evento}
                  </strong>
                  <small>
                    {nomeContrato(x.contrato) || "contrato sem nome na aba Colaboradores"} · referência {x.referencia} ·
                    valor {x.valor}
                  </small>
                </div>
                <div className="item-acoes">
                  <button
                    type="button"
                    className="botao botao-perigo"
                    onClick={() => setRemovendo(x)}
                    aria-label={`Remover SEQ ${x.seq} do contrato ${x.contrato}`}
                  >
                    Remover
                  </button>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="texto-suave">
            {periodo ? "Nenhum lançamento neste período." : "Escolha o período de cálculo."}
          </p>
        )}
      </section>

      {arquivo ? (
        <section aria-labelledby="conplus-ev-arquivo">
          <h2 id="conplus-ev-arquivo" className="secao-titulo">
            Arquivo do período
          </h2>
          <Conferencia conferencia={arquivo.conferencia} />
          <Previa linhas={arquivo.linhas} />
          <div className="botoes">
            <button
              type="button"
              className="botao botao-cheio"
              disabled={arquivo.conferencia.erros.length > 0}
              onClick={() => {
                const p = baixarTxt(
                  `Eventos ${empresa.homologacao ? "homologacao" : empresa.codigo} ${periodo} ${carimbo()}.txt`,
                  arquivo.texto,
                );
                setAviso(p || "Arquivo baixado. Reenviar o mesmo arquivo não grava em dobro: o SEQ é o mesmo.");
              }}
            >
              Baixar .txt do período {periodo}
            </button>
          </div>
        </section>
      ) : null}

      {removendo ? (
        <Janela
          titulo="Remover o lançamento"
          aberta
          aoFechar={() => setRemovendo(null)}
          rodape={
            <div className="botoes">
              <button type="button" className="botao" onClick={() => setRemovendo(null)}>
                Cancelar
              </button>
              <button
                type="button"
                className="botao botao-perigo"
                disabled={ocupado}
                onClick={() => void remover(removendo)}
              >
                Remover
              </button>
            </div>
          }
        >
          <p>
            Remover o lançamento SEQ {removendo.seq} do contrato {removendo.contrato} (período {removendo.periodo})? O
            número SEQ não volta a ser usado. Se o arquivo já foi para a ConPlus, o lançamento continua no Questor: a
            correção é com a ConPlus.
          </p>
        </Janela>
      ) : null}
    </div>
  );
}
