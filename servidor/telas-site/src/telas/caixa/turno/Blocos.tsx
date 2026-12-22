import { useLayoutEffect, useRef, type ReactNode } from "react";
import * as Comandas from "@cicluz/shared/caixa/comandas-regras.ts";
import { moeda, TIPOS_SAIDA, type MotorDoCaixa } from "@cicluz/shared/caixa/motor.ts";
import type { Saida, Transferencia } from "@cicluz/shared/caixa/tipos.ts";
import { Nota, Secao } from "../../vendas-pdv/VendasTela.tsx";
import { avisar } from "../moldura.tsx";
import {
  Corpo,
  Formulario,
  Grupo,
  Leituras,
  LinhaCampo,
  LinhaDaLista,
  SecaoRecolhivel,
  Situacao,
  type Par,
} from "../pecas.tsx";
import { caixa } from "../ponte.ts";
import {
  cancelarSaida,
  encerrar,
  naoRecebi,
  novaSaida,
  novaSangria,
  registrarParada,
  registrarRetorno,
  verCanceladas,
  verVendas,
  type Parada,
} from "./Janelas.tsx";
import { acoesDaLinha, plural } from "./site.ts";

// Caixa — Turno: os blocos da tela com o caixa aberto. Mesmo HTML e mesmos textos de dist/caixa/turno.js.

type Atualizar = { atualizar: () => void };
export type Resumo = NonNullable<ReturnType<MotorDoCaixa["resumo"]>>;
type Alertas = NonNullable<ReturnType<MotorDoCaixa["alertasDeComandas"]>>;
const Dinheiro = ({ children }: { children: string }) => <span className="caixa-dinheiro">{children}</span>;

/** Mensagens da Gerência que chegaram a este PDV e ainda não foram respondidas; aparecer na tela já conta como visualizada. */
export function Mensagens({ atualizar }: Atualizar) {
  const { estado } = caixa();
  const pdv = estado.abertura!.pdv;
  const pendentes = estado.mensagens
    .filter((m) => !m.encerrada)
    .flatMap((m) =>
      m.entregas
        .filter((x) => x.pdv === pdv && (x.situacao === "entregue" || x.situacao === "visualizada"))
        .map((x) => ({ m, x })),
    );
  const responder = (x: { situacao: string }, situacao: string) => () => {
    x.situacao = situacao;
    atualizar();
  };
  return (
    <>
      {pendentes.map(({ m, x }, i) => {
        x.situacao = "visualizada";
        return (
          <Secao key={String(m["id"] ?? i)} titulo="Mensagem da Gerência">
            <Corpo>
              <b>{String(m["titulo"] ?? "")}</b>
              <Nota texto={String(m["corpo"] ?? "")} />
              <div className="caixa-acoes">
                <button className="btn secondary" type="button" onClick={responder(x, "fechada_sem_confirmar")}>
                  Fechar
                </button>
                <button className="btn" type="button" onClick={responder(x, "confirmada")}>
                  Entendi
                </button>
              </div>
            </Corpo>
          </Secao>
        );
      })}
    </>
  );
}

/** Recebimentos pendentes: quem confirma é o operador. R-028: quem enviou não confirma nem recusa o próprio envio. */
export function Recebimentos({ pendentes, atualizar }: Atualizar & { pendentes: Transferencia[] }) {
  const C = caixa();
  return (
    <Secao titulo="Recebimentos pendentes" contador={pendentes.length}>
      <Corpo>
        <Nota texto="Dinheiro sem lacre enviado para este caixa. Conte e confirme; só depois ele entra no saldo. O caixa só fecha depois de resolver." />
      </Corpo>
      <div className="compras-lista">
        {pendentes.map((r) => (
          <div key={r.id} className="compras-linha">
            <span className="compras-linha-texto">
              <b>{moeda(r.valor)}</b>
              <small>{"De " + C.conta(r.origem).nome + " · enviado por " + r.criadoPor + " · " + r.criadoEm}</small>
              <small>{"Físico " + moeda(r.especie) + " · Moedas " + moeda(r.moedas)}</small>
              {r.observacao ? <small className="caixa-obs">{r.observacao}</small> : null}
            </span>
            <span className="compras-linha-direita">
              {C.estado.perfil === "gerente" && /Gerente/.test(r.criadoPor) ? (
                <Situacao texto="Quem enviou não confirma" />
              ) : (
                <>
                  <button
                    className="btn"
                    type="button"
                    onClick={() => {
                      C.resolverRecebimento(r.id, true);
                      avisar("Recebimento de " + moeda(r.valor) + " confirmado.");
                      atualizar();
                    }}
                  >
                    Confirmar recebimento
                  </button>
                  <button className="btn secondary caixa-perigo" type="button" onClick={() => naoRecebi(r, atualizar)}>
                    Não recebi
                  </button>
                </>
              )}
            </span>
          </div>
        ))}
      </div>
    </Secao>
  );
}

/** Controle do PDV: o estado fica à vista no cabeçalho mesmo recolhido; o bloco nasce aberto se o PDV já está desligado (P-66). */
export function Pdv({ atualizar }: Atualizar) {
  const t = caixa().estado.turno!;
  const ligado = t.pdvLigado;
  const parada = t.parada as Parada | null;
  const estado = <Situacao texto={ligado ? "PDV ligado" : "PDV desligado"} tom={ligado ? "positivo" : "negativo"} />;
  return (
    <SecaoRecolhivel titulo="Controle do PDV" acoes={estado} chave="turno-pdv" aberta={!ligado}>
      <Corpo>
        <div className="caixa-pdv">
          {estado}
          <span className="caixa-pdv-texto">{ligado ? "Operação normal" : "Parado desde " + parada?.desde}</span>
          <button
            key={String(ligado)}
            className="btn secondary"
            type="button"
            onClick={() => (ligado ? registrarParada(atualizar) : registrarRetorno(atualizar))}
          >
            {ligado ? "Registrar PDV desligado" : "Computador voltou"}
          </button>
        </div>
        {!ligado && parada ? (
          <Nota
            texto={"Motivos: " + parada.motivos.join(", ") + (parada.outro ? " (" + parada.outro + ")" : "") + "."}
          />
        ) : null}
        {t.paradas.length ? (
          <Nota texto={plural(t.paradas.length, "parada registrada", "paradas registradas") + " neste turno."} />
        ) : null}
      </Corpo>
    </SecaoRecolhivel>
  );
}

/** Sangrias: o dinheiro enviado ao cofre neste turno, com o lacre de cada uma, e "Nova sangria". */
export function Sangrias({ atualizar }: Atualizar) {
  const C = caixa();
  const lista = C.sangriasDoCaixa();
  const bolsas = C.bolsasLivres();
  const situacao = (x: Transferencia) =>
    x.situacao === "pendente"
      ? "aguardando a conferência da Tesouraria"
      : x.situacao === "recebida"
        ? "conferida pela Tesouraria"
        : x.situacao;
  return (
    <SecaoRecolhivel titulo="Sangrias" contador={lista.length} chave="turno-sangrias">
      <Corpo>
        {lista.length ? (
          <div className="compras-lista">
            {lista.map((x) => (
              <LinhaDaLista
                key={x.id}
                titulo={moeda(x.valor) + " · lacre " + x.lacre}
                detalhe={x.criadoEm + " · " + situacao(x)}
              />
            ))}
          </div>
        ) : (
          <Nota texto="Nenhuma sangria realizada neste caixa." />
        )}
        <div className="caixa-acoes caixa-acoes-esq">
          <button
            className="btn secondary"
            type="button"
            disabled={C.estado.status !== "aberto" || !C.pode("operar")}
            onClick={() => novaSangria(atualizar)}
          >
            Nova sangria
          </button>
        </div>
        <Nota
          texto={
            (lista.length
              ? plural(lista.length, "sangria", "sangrias") + " · Total " + moeda(C.resumo()!.sangrias) + ". "
              : "") +
            "Lacres disponíveis: " +
            (bolsas.length ? bolsas.join(" · ") : "nenhum.")
          }
        />
      </Corpo>
    </SecaoRecolhivel>
  );
}

const ROTULO_SAIDA = Object.fromEntries(TIPOS_SAIDA);

/** Um lançamento do turno; com mexe, a setinha dos cadastros revela Editar e Excluir (peça do site, posta na linha). */
function LinhaDaSaida({ x, mexe, atualizar }: Atualizar & { x: Saida; mexe: boolean }) {
  const linha = useRef<HTMLDivElement>(null);
  const acoes = useRef<{ arrow: HTMLElement; actions: HTMLElement } | null>(null);
  const editar = () => novaSaida(x.tipo, atualizar, x);
  const rotulo = ROTULO_SAIDA[x.tipo] + " " + moeda(x.valor);
  useLayoutEffect(() => {
    const criar = acoesDaLinha();
    const lista = linha.current?.parentElement;
    if (!mexe || !criar || !linha.current || !lista) return;
    const a = criar({
      label: rotulo,
      container: lista,
      onEdit: editar,
      onDelete: () => cancelarSaida(x, atualizar),
    });
    acoes.current = a;
    linha.current.append(a.arrow, a.actions);
    return () => {
      a.arrow.remove();
      a.actions.remove();
      acoes.current = null;
    };
    // O lançamento é sempre o mesmo objeto; o nome da seta muda com o tipo e o valor.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mexe, rotulo]);
  const c = x.correcoes?.[x.correcoes.length - 1];
  return (
    <div
      ref={linha}
      className={"compras-linha" + (mexe ? " com-acoes account-list-row" : "")}
      tabIndex={mexe ? 0 : undefined}
      onClick={
        mexe
          ? (e) => {
              if ((e.target as HTMLElement).closest("button")) return;
              const a = acoes.current;
              if (a && !a.actions.hidden) {
                a.actions.hidden = true;
                a.arrow.setAttribute("aria-expanded", "false");
                return;
              }
              editar();
            }
          : undefined
      }
      onKeyDown={
        mexe
          ? (e) => {
              if (e.target !== e.currentTarget || e.key !== "Enter") return;
              e.preventDefault();
              editar();
            }
          : undefined
      }
    >
      <span className="compras-linha-texto">
        <b>{ROTULO_SAIDA[x.tipo] + " · " + x.descricao + (x.cancelada ? " (cancelado)" : "")}</b>
        <small>
          {x.hora +
            " · " +
            (x.forma === "dinheiro" ? "Dinheiro do caixa" : "Outra forma (fora do caixa)") +
            " · " +
            x.por +
            (x.cancelada
              ? " · cancelado por " + x.cancelada.por + " às " + x.cancelada.em
              : c
                ? " · corrigido por " + c.por + " às " + c.em
                : "")}
        </small>
      </span>
      <span className="compras-linha-direita">
        <Dinheiro>{moeda(x.valor)}</Dinheiro>
      </span>
    </div>
  );
}

/** Despesas, mercadorias e retiradas: só o que é pago com dinheiro do caixa desconta do saldo. Só o administrador corrige ou cancela. */
export function Saidas({ atualizar }: Atualizar) {
  const C = caixa();
  const { saidas } = C.estado.turno!;
  const aberto = C.estado.status === "aberto";
  const mexe = C.ehAdministrador() && aberto;
  return (
    <SecaoRecolhivel titulo="Despesas, Mercadorias e Retiradas" contador={saidas.length} chave="turno-saidas">
      <Corpo>
        {saidas.length ? (
          <div className="compras-lista">
            {saidas.map((x) => (
              <LinhaDaSaida key={x.id} x={x} mexe={mexe && !x.cancelada} atualizar={atualizar} />
            ))}
          </div>
        ) : (
          <Nota texto="Nenhum lançamento neste turno." />
        )}
        <div className="caixa-acoes caixa-acoes-esq">
          {TIPOS_SAIDA.map(([k, nome]) => (
            <button
              key={k}
              className="btn secondary"
              type="button"
              disabled={!aberto || !C.pode("operar")}
              onClick={() => novaSaida(k, atualizar)}
            >
              {"Nova " + nome.toLowerCase()}
            </button>
          ))}
        </div>
        <Nota
          texto={
            "Pago com o dinheiro do caixa: " +
            moeda(C.resumo()!.saidasDinheiro) +
            ". Só esse valor desconta do saldo do turno."
          }
        />
      </Corpo>
    </SecaoRecolhivel>
  );
}

const minutos = (m: number) => (Math.round(m * 10) / 10).toLocaleString("pt-BR", { maximumFractionDigits: 1 }) + " min";

/** Comandas deste caixa acima do tempo médio (P-66, item 4.5). */
export function ComandasDoCaixa({ info }: { info: Alertas }) {
  const n = info.desteCaixa.length;
  const agora = caixa().comandasAgora;
  return (
    <SecaoRecolhivel titulo="Comandas" chave="turno-comandas">
      <Corpo>
        <p className={n ? "caixa-alerta" : "caixa-diferenca bateu"} role="status">
          {n ? "▼ " + Comandas.textoResumo(n) : "✓ Nenhuma comanda com tempo excedido"}
        </p>
        <Formulario>
          <Grupo
            titulo=""
            linhas={
              <Leituras
                pares={[
                  ["Tempo médio das comandas", info.media == null ? "Sem comanda paga ainda" : minutos(info.media)],
                  ...info.desteCaixa.map((c): Par => [
                    "Comanda " + c.numero,
                    minutos(Comandas.minutosDe(c, agora)) + (c.fim == null ? " · ainda aberta" : " · paga"),
                  ]),
                ]}
              />
            }
          />
        </Formulario>
        <Nota texto="Tempo da comanda: do primeiro produto lançado até o pagamento. Acima da média gera alerta." />
      </Corpo>
    </SecaoRecolhivel>
  );
}

/** Só no Caixa 1: os alertas de todos os caixas e o histórico (cada comanda entra uma vez). */
export function AlertasDeComandas({ info }: { info: Alertas }) {
  const historico = info.historico as {
    chave: string;
    texto: string;
    pdv: string;
    minutos: number;
    media: number;
    em: string;
  }[];
  return (
    <SecaoRecolhivel
      titulo="Alertas de comandas · todos os caixas"
      contador={historico.length}
      chave="turno-alertas-comandas"
    >
      <Corpo>
        {historico.length ? (
          <div className="compras-lista">
            {historico.map((x) => (
              <LinhaDaLista
                key={x.chave}
                titulo={x.texto}
                detalhe={x.pdv + " · " + minutos(x.minutos) + " (média " + minutos(x.media) + ") · visto às " + x.em}
              />
            ))}
          </div>
        ) : (
          <Nota texto="Nenhum alerta de comanda até agora." />
        )}
      </Corpo>
    </SecaoRecolhivel>
  );
}

/** DRE do caixa (P-66, item 4.4): entradas em dinheiro − saídas = saldo. Só para quem vê o saldo. */
function Dre({ r }: { r: Resumo }) {
  const C = caixa();
  const a = C.estado.abertura!;
  const vendas = C.vendasDinheiro();
  const entradas = r.saldo + r.sangrias + r.saidasDinheiro;
  const outras = entradas - a.valorInicial - r.recebido - vendas;
  const diferenca = C.estado.fechamento?.contagem.registrada?.diferenca;
  return (
    <>
      <h4 className="caixa-subtitulo">DRE do caixa</h4>
      <Corpo>
        <Formulario>
          <Grupo
            titulo=""
            linhas={
              <Leituras
                pares={[
                  ["Valor inicial (malote)", moeda(a.valorInicial)],
                  ["Recebimentos sem lacre", moeda(r.recebido)],
                  ["Vendas em dinheiro", moeda(vendas)],
                  ...(outras ? ([["Outras entradas", moeda(outras)]] as Par[]) : []),
                  ["Entradas em dinheiro", moeda(entradas)],
                  ["Saídas (sangrias)", moeda(r.sangrias)],
                  ["Saídas (despesas, mercadorias e retiradas)", moeda(r.saidasDinheiro)],
                  ["Saldo (entradas − saídas)", moeda(r.saldo)],
                  [
                    "Diferença da contagem",
                    diferenca === undefined
                      ? "Depois da contagem do fechamento"
                      : (diferenca > 0 ? "+" : "") + moeda(diferenca),
                  ],
                ]}
              />
            }
          />
        </Formulario>
      </Corpo>
    </>
  );
}

/** Resumo da operação; nasce expandido. Às cegas, o operador não vê o cartão do saldo (nem aviso no lugar). */
export function ResumoDaOperacao({ r }: { r: Resumo }) {
  const C = caixa();
  const t = C.estado.turno!;
  const a = C.estado.abertura!;
  const veSaldo = C.estado.perfil === "gerente" || !C.aCegas();
  const Subtitulo = ({ children }: { children: ReactNode }) => <h4 className="caixa-subtitulo">{children}</h4>;
  return (
    <SecaoRecolhivel titulo="Resumo da operação" chave="turno-resumo-operacao" aberta>
      <Corpo>
        <div className="caixa-cartoes">
          {veSaldo ? (
            <div className="caixa-cartao ancora">
              <small>Saldo do caixa</small>
              <strong>{moeda(r.saldo)}</strong>
              <small>Saldo físico do turno</small>
            </div>
          ) : null}
          <button
            className="caixa-cartao"
            type="button"
            aria-label={"Consultar vendas nas Entradas: " + moeda(r.entradas)}
            onClick={verVendas}
          >
            <small>Entradas</small>
            <strong>{moeda(r.entradas)}</strong>
            <small>
              {"Vendas do PDV neste turno · " +
                plural(t.vendas.length, "venda", "vendas") +
                (a.pelaPrimeiraVenda ? " · desde " + a.abertoEm + " (primeira venda do PDV)" : "")}
            </small>
          </button>
        </div>
      </Corpo>
      {veSaldo ? <Dre r={r} /> : null}
      <Subtitulo>Movimentações</Subtitulo>
      <div className="compras-lista">
        <LinhaDaLista
          titulo="Transferências recebidas"
          detalhe={r.recebido ? "Recebimentos confirmados neste turno" : "Nenhum recebimento confirmado"}
          direita={<Dinheiro>{moeda(r.recebido)}</Dinheiro>}
        />
        <button className="compras-linha" type="button" onClick={verCanceladas}>
          <span className="compras-linha-texto">
            <b>Vendas canceladas</b>
            <small>{plural(t.canceladas.length, "venda cancelada", "vendas canceladas")}</small>
          </span>
          <span className="compras-linha-direita">
            <Dinheiro>{String(t.canceladas.length)}</Dinheiro>
          </span>
        </button>
      </div>
      <Subtitulo>Vendas por forma de pagamento</Subtitulo>
      <div className="compras-lista">
        {r.porForma.map(([forma, valor, qtd]) => (
          <LinhaDaLista
            key={forma}
            titulo={forma}
            detalhe={plural(qtd, "venda", "vendas")}
            direita={<Dinheiro>{moeda(valor)}</Dinheiro>}
          />
        ))}
      </div>
    </SecaoRecolhivel>
  );
}

/**
 * Encerrar turno. A lembrança do último lançamento (Washington, 01/12/2026): "Fechar caixa" só libera com "Não" em "Há mais algum valor a
 * lançar?", e a resposta só vale para os lançamentos que existem agora: lançamento novo, correção ou cancelamento faz a pergunta voltar.
 */
export function EncerrarTurno({ r, atualizar }: Atualizar & { r: Resumo }) {
  const C = caixa();
  const t = C.estado.turno!;
  const travado = r.pendentes.length > 0;
  const assinatura =
    C.sangriasDoCaixa().length +
    "|" +
    t.saidas.map((x) => x.id + ":" + (x.correcoes ? x.correcoes.length : 0) + (x.cancelada ? "c" : "")).join(",") +
    "|" +
    r.recebido;
  if (t["maisValorAssinatura"] !== assinatura) {
    t["maisValor"] = "";
    t["maisValorAssinatura"] = assinatura;
  }
  const resposta = String(t["maisValor"] || "");
  return (
    <Secao titulo="Encerrar turno">
      <Corpo>
        <Formulario>
          <Grupo
            titulo=""
            linhas={
              <LinhaCampo rotulo="Há mais algum valor a lançar?" obrigatorio>
                <select
                  required
                  value={resposta}
                  onChange={(e: { currentTarget: HTMLSelectElement }) => {
                    t["maisValor"] = e.currentTarget.value;
                    atualizar();
                  }}
                >
                  <option value="">Escolha…</option>
                  <option value="Não">Não</option>
                  <option value="Sim">Sim</option>
                </select>
              </LinhaCampo>
            }
          />
        </Formulario>
        <p className="profiles-note" hidden={resposta !== "Sim"}>
          Lance o que falta (sangria, recebimento ou despesa) nos blocos desta tela e responda de novo.
        </p>
        <Nota
          texto={
            travado
              ? "Fechamento travado: há dinheiro sem lacre aguardando sua confirmação em Recebimentos pendentes."
              : "Confira os valores e lance tudo antes de continuar: ao fechar o caixa, as vendas e a sangria ficam bloqueadas e você segue direto para o Fechamento."
          }
        />
        <div className="caixa-acoes">
          <button
            className="btn"
            type="button"
            disabled={travado || resposta !== "Não"}
            title={
              travado
                ? "Resolva os recebimentos pendentes para fechar."
                : resposta === "Sim"
                  ? "Lance o que falta antes de fechar o caixa."
                  : resposta !== "Não"
                    ? "Responda se há mais algum valor a lançar."
                    : ""
            }
            onClick={encerrar}
          >
            Fechar caixa
          </button>
        </div>
      </Corpo>
    </Secao>
  );
}
