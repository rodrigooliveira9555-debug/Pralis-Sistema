import { useRef, useState } from "react";
import { ehEpi, situacaoDoCa, textoDoCa } from "@cicluz/shared/dp/uniformes-epi.ts";
import { site } from "../../site/globais.ts";
import { hoje } from "../../site/formato.ts";
import { useLoja, type Loja } from "../../site/loja.ts";
import { BotaoIcone } from "../../componentes/Basicos.tsx";
import { Tabela } from "../../componentes/Campos.tsx";
import { LinhaLista, Numero } from "../../componentes/LinhaLista.tsx";
import { SecaoLista } from "../../componentes/SecaoLista.tsx";
import * as E from "./estoque-regras.ts";

// Estoque › DES - Uniformes (antes renderStock de dist/uniforms.js): o resumo em números (peças, saldo, valor em estoque a custo e a
// venda, o que falta configurar, EPI com CA a conferir), os filtros e a tabela do controle de estoque, com o custo e o valor em estoque
// por peça. A janela "Configurar" continua a do site (CicluzUniformStore.configurarPeca). O saldo é o do shared, como antes.

export type EstadoEstoque = { versao: number; aviso: string };

const NOTA =
  'Saldo = estoque inicial + compras + devoluções − vendas − entregas − descartes. Da devolução, só a peça com destino "Volta ao estoque" soma. Lançamentos e compras cancelados não entram no cálculo.';

export function Estoque({ loja }: { loja: Loja<EstadoEstoque> }) {
  const e = useLoja(loja);
  const [f, mudarFiltro] = useState<E.FiltroDoEstoque>({ busca: "", grupo: "", mostrar: "" });
  const busca = useRef<HTMLInputElement>(null);
  const mostrar = useRef<HTMLSelectElement>(null);
  const tabela = useRef<HTMLDivElement>(null);
  const w = site();
  const st = w.CicluzUniformStore;
  const D = w.CicluzUniformData;
  if (!st || !D) return null;
  const dados = st.get();
  const dia = dados.hoje || hoje();
  const U = w.CicluzUniformUI!;
  const linhas = E.linhasDoEstoque(D.uniforms, dados, dia);
  const r = E.resumoDoEstoque(linhas);
  const lista = E.filtrarEstoque(linhas, f);
  const mudar = (p: Partial<E.FiltroDoEstoque>) => mudarFiltro((a) => ({ ...a, ...p }));
  const ver = (m: E.Mostrar) => {
    if (busca.current) busca.current.value = "";
    mudarFiltro({ busca: "", grupo: "", mostrar: m });
    tabela.current?.scrollIntoView({
      block: "start",
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
    });
    mostrar.current?.focus({ preventScroll: true });
  };
  const limpar = () => {
    if (busca.current) busca.current.value = "";
    mudarFiltro({ busca: "", grupo: "", mostrar: "" });
    mostrar.current?.focus();
  };
  const nomes = (l: E.LinhaDoEstoque[]) =>
    l
      .slice(0, 3)
      .map((x) => x.peca.name)
      .join(", ") + (l.length > 3 ? " e mais " + (l.length - 3) : "");
  const botaoVer = (m: E.Mostrar, n: number, rotulo: string) =>
    n ? (
      <button className="btn ghost" type="button" aria-label={"Ver " + rotulo} onClick={() => ver(m)}>
        Ver
      </button>
    ) : null;
  const carregado = st.carregado();
  return (
    <>
      {carregado ? (
        <SecaoLista titulo="Resumo">
          <LinhaLista
            icone="camisa"
            titulo="Tipos de peça"
            texto={r.configuradas + " com estoque inicial configurado · tipos em DES - Tipos de Uniforme"}
            direita={
              <>
                <Numero valor={r.pecas} />
                <button className="btn ghost" type="button" onClick={() => w.showUniformTypes?.()}>
                  Abrir tipos
                </button>
              </>
            }
          />
          <LinhaLista
            icone="caixa"
            titulo="Peças em estoque"
            texto="Soma do saldo atual de todas as peças."
            direita={<Numero valor={r.saldo} />}
          />
          <LinhaLista
            icone="dinheiro"
            titulo="Valor em estoque (custo)"
            texto={
              "Saldo × custo unitário de cada peça." +
              (r.saldoSemCusto ? " " + r.saldoSemCusto + " peça(s) com saldo e sem custo ficam fora da conta." : "")
            }
            direita={<Numero valor={U.money(r.valorCusto)} />}
          />
          <LinhaLista
            icone="dinheiro"
            titulo="Valor em estoque (venda)"
            texto={
              "Saldo × valor unitário de venda (a base do desconto)." +
              (r.saldoSemVenda
                ? " " + r.saldoSemVenda + " peça(s) com saldo e sem valor de venda ficam fora da conta."
                : "")
            }
            direita={<Numero valor={U.money(r.valorVenda)} />}
          />
          <LinhaLista
            icone="caixa"
            titulo="Estoque baixo"
            texto={
              r.estoqueBaixo.length
                ? "No estoque mínimo ou abaixo: " + nomes(r.estoqueBaixo) + "."
                : r.comMinimo
                  ? "Nenhuma peça chegou no estoque mínimo."
                  : "Nenhuma peça tem estoque mínimo. Informe em Configurar para o aviso aparecer."
            }
            direita={
              <>
                <Numero valor={r.estoqueBaixo.length} alerta={r.estoqueBaixo.length > 0} />
                {botaoVer("baixo", r.estoqueBaixo.length, "as peças com estoque baixo")}
              </>
            }
          />
          <LinhaLista
            icone="alerta"
            titulo="Sem saldo"
            texto={r.semSaldo.length ? nomes(r.semSaldo) : "Toda peça com estoque inicial configurado tem saldo."}
            direita={
              <>
                <Numero valor={r.semSaldo.length} alerta={r.semSaldo.length > 0} />
                {botaoVer("sem_saldo", r.semSaldo.length, "as peças sem saldo")}
              </>
            }
          />
          <LinhaLista
            icone="alerta"
            titulo="Sem custo unitário"
            texto={
              r.semCusto.length
                ? "Sem o custo, a peça fica fora do valor em estoque. " + nomes(r.semCusto)
                : "Todas as peças em uso (com estoque inicial ou saldo) têm custo."
            }
            direita={
              <>
                <Numero valor={r.semCusto.length} alerta={r.semCusto.length > 0} />
                {botaoVer("sem_custo", r.semCusto.length, "as peças sem custo")}
              </>
            }
          />
          <LinhaLista
            icone="alerta"
            titulo="Sem valor de venda"
            texto={
              r.semVenda.length
                ? "Sem o valor, não há base para venda nem desconto. " + nomes(r.semVenda)
                : "Todas as peças em uso (com estoque inicial ou saldo) têm valor de venda."
            }
            direita={
              <>
                <Numero valor={r.semVenda.length} alerta={r.semVenda.length > 0} />
                {botaoVer("sem_venda", r.semVenda.length, "as peças sem valor de venda")}
              </>
            }
          />
          {r.caAConferir.length ? (
            <LinhaLista
              icone="termo"
              titulo="EPI com CA a conferir"
              texto={"Sem CA, CA vencido ou vencendo: " + nomes(r.caAConferir) + "."}
              direita={
                <>
                  <Numero valor={r.caAConferir.length} alerta />
                  {botaoVer("ca", r.caAConferir.length, "os EPI com CA a conferir")}
                </>
              }
            />
          ) : null}
        </SecaoLista>
      ) : null}
      <div ref={tabela} className="dp-foco" tabIndex={-1}>
        <SecaoLista
          titulo="Controle de estoque"
          corpo="livre"
          contagem={{ total: linhas.length, um: "peça", varios: "peças" }}
        >
          <p className="profiles-note">{NOTA}</p>
          <div className="form-fields uniforms-selector dp-filtros">
            <label>
              Buscar uniforme
              <input
                ref={busca}
                type="search"
                placeholder="Nome do uniforme…"
                aria-label="Buscar uniforme"
                onInput={(ev) => mudar({ busca: ev.currentTarget.value })}
              />
            </label>
            <label>
              Grupo
              <select
                aria-label="Grupo de uniforme"
                value={f.grupo}
                onChange={(ev) => mudar({ grupo: ev.currentTarget.value })}
              >
                <option value="">Todos os grupos</option>
                {E.gruposDasPecas(D.uniforms).map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Mostrar
              <select
                ref={mostrar}
                aria-label="Mostrar"
                value={f.mostrar}
                onChange={(ev) => mudar({ mostrar: ev.currentTarget.value as E.Mostrar })}
              >
                {E.MOSTRAR.map(([v, t]) => (
                  <option key={v} value={v}>
                    {t}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <p className="profiles-note" role="status">
            {(e.aviso ? e.aviso + " " : "") +
              lista.length +
              " de " +
              linhas.length +
              " uniformes · " +
              r.configuradas +
              " com estoque inicial configurado · saldo total " +
              r.saldo +
              " peça(s)."}
          </p>
          {lista.length ? (
            <div className="uniforms-table-wrap">
              <Tabela
                cabecalho={[
                  "Uniforme",
                  "Categoria",
                  "Estoque inicial",
                  "Comprados",
                  "Vendidos",
                  "Entregues",
                  "Devolvidos",
                  "Descartados",
                  "Saldo atual",
                  "Custo unitário",
                  "Valor de venda",
                  "Valor em estoque (custo)",
                  "Ações",
                ]}
              >
                {lista.map((l) => (
                  <Linha key={l.peca.id} l={l} dia={dia} ca={dados.stock[l.peca.id]?.ca ?? null} />
                ))}
              </Tabela>
            </div>
          ) : (
            <div className="compras-vazio dp-vazio">
              <b>Nenhum uniforme com estes filtros.</b>
              <button className="btn secondary" type="button" onClick={limpar}>
                Limpar os filtros
              </button>
            </div>
          )}
        </SecaoLista>
      </div>
    </>
  );
}

const Nao = () => <span className="uniforms-unset">Não configurado</span>;

function Linha({ l, dia, ca }: { l: E.LinhaDoEstoque; dia: string; ca: E.EstoqueDaPeca["ca"] }) {
  const w = site();
  const U = w.CicluzUniformUI!;
  const { peca, t } = l;
  const epi = ehEpi(peca.category);
  return (
    <tr className={peca.active === false ? "is-cancelled" : undefined}>
      <td>{peca.name + (peca.active === false ? " (inativo)" : "")}</td>
      <td>
        {peca.category}
        {epi ? (
          <small
            className={
              "uniforms-ref-note uniformes-epi-ca" + (situacaoDoCa(ca, dia) === "valido" ? "" : " tom-atencao")
            }
          >
            {textoDoCa(ca, dia)}
          </small>
        ) : null}
      </td>
      <td className="uniforms-num">{t.configured ? String(t.initial) : <Nao />}</td>
      <td className="uniforms-num">{String(t.COMPRADO)}</td>
      <td className="uniforms-num">{String(t.VENDIDO)}</td>
      <td className="uniforms-num">{String(t.ENTREGUE)}</td>
      <td className="uniforms-num">{String(t.DEVOLVIDO)}</td>
      <td className="uniforms-num">{String(t.DESCARTADO)}</td>
      <td className={"uniforms-num uniforms-balance" + (t.balance <= 0 ? " is-empty" : "")}>
        {String(t.balance)}
        {l.minimo !== null ? (
          <small className={"uniforms-ref-note uniformes-minimo" + (l.baixo ? " tom-atencao" : "")}>
            {(l.baixo ? "Estoque baixo · " : "") + "mín. " + l.minimo}
          </small>
        ) : null}
      </td>
      <td className="uniforms-num">{l.custo !== null ? U.money(l.custo) : <Nao />}</td>
      <td className="uniforms-num">{l.venda !== null ? U.money(l.venda) : <Nao />}</td>
      <td className="uniforms-num">{l.valorCusto !== null ? U.money(l.valorCusto) : "—"}</td>
      <td className="uniforms-row-actions">
        <BotaoIcone
          rotulo={"Configurar " + peca.name}
          icone="editar"
          destaque
          onClick={() => w.CicluzUniformStore?.configurarPeca?.(peca.id)}
        />
      </td>
    </tr>
  );
}
