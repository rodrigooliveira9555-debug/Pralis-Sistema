import { ProdutoRegras } from "@cicluz/shared";
import { useState } from "react";
import { Campo, Interruptor, lerNumero } from "../../componentes/Campos";
import { lerMoeda, moeda } from "./modelo";

// Promoções do produto (etapa "Cadastro de promoção"): o mesmo editor do formulário de antes, com a repetição no modelo dos
// Lembretes (pedido do Rodrigo, 17/11/2026). A regra de quando a promoção vale é ProdutoRegras (shared), a mesma do servidor,
// que também cria os compromissos na Agenda ao salvar o produto.

type Promocao = ProdutoRegras.Promocao;
const TODOS = [true, true, true, true, true, true, true];
const DIAS_UTEIS = [true, true, true, true, true, false, false];
const FIM_DE_SEMANA = [false, false, false, false, false, true, true];
// Dias na ordem do calendário (domingo primeiro); o número é a posição em promocao.dias ([seg … dom]).
const DIAS_LISTA: readonly (readonly [number, string])[] = [
  [6, "Domingo"],
  [0, "Segunda-feira"],
  [1, "Terça-feira"],
  [2, "Quarta-feira"],
  [3, "Quinta-feira"],
  [4, "Sexta-feira"],
  [5, "Sábado"],
];
const MESES = ["jan.", "fev.", "mar.", "abr.", "mai.", "jun.", "jul.", "ago.", "set.", "out.", "nov.", "dez."];
// A lista "Repetição" são atalhos para o que é salvo em promocao.repeticao { tipo, intervalo } e promocao.dias.
const REPETICOES: readonly (readonly [string, string])[] = [
  ["nunca", "Nunca"],
  ["diaria", "Diariamente"],
  ["dias_semana", "Dias de semana"],
  ["fins_semana", "Fins de semana"],
  ["semanal", "Semanalmente"],
  ["quinzenal", "Quinzenalmente"],
  ["mensal", "Mensalmente"],
  ["tri", "A cada 3 meses"],
  ["sem", "A cada 6 meses"],
  ["anual", "Anualmente"],
  ["personalizada", "Personalizada"],
];
const FREQUENCIAS: readonly (readonly [string, string])[] = [
  ["diaria", "Diariamente"],
  ["semanal", "Semanalmente"],
  ["mensal", "Mensalmente"],
  ["anual", "Anualmente"],
];
const mesmosDias = (a: readonly boolean[], b: readonly boolean[]) => b.every((x, i) => Boolean(a[i]) === x);
const diasDe = (pr: Promocao) => (pr.dias && pr.dias.length === 7 ? pr.dias : TODOS);
const repeticaoDe = (pr: Promocao) => pr.repeticao ?? { tipo: "semanal", intervalo: 1 };

/** Qual atalho da lista corresponde ao que está salvo. */
function atalhoDe(pr: Promocao): string {
  const r = repeticaoDe(pr);
  const n = Number(r.intervalo) || 1;
  if (r.tipo === "nunca") return "nunca";
  if (r.tipo === "diaria") return n === 1 ? "diaria" : "personalizada";
  if (r.tipo === "semanal")
    return n === 2
      ? "quinzenal"
      : n !== 1
        ? "personalizada"
        : mesmosDias(diasDe(pr), DIAS_UTEIS)
          ? "dias_semana"
          : mesmosDias(diasDe(pr), FIM_DE_SEMANA)
            ? "fins_semana"
            : "semanal";
  if (r.tipo === "mensal") return n === 1 ? "mensal" : n === 3 ? "tri" : n === 6 ? "sem" : "personalizada";
  if (r.tipo === "anual") return n === 1 ? "anual" : "personalizada";
  return "personalizada";
}
function aplicarAtalho(pr: Promocao, id: string): Promocao {
  const r = { ...repeticaoDe(pr) };
  const por = (tipo: string, intervalo: number) => Object.assign(r, { tipo, intervalo });
  let dias = diasDe(pr);
  if (id === "nunca") por("nunca", 1);
  if (id === "diaria") por("diaria", 1);
  if (id === "dias_semana") {
    por("semanal", 1);
    dias = [...DIAS_UTEIS];
  }
  if (id === "fins_semana") {
    por("semanal", 1);
    dias = [...FIM_DE_SEMANA];
  }
  if (id === "semanal") por("semanal", 1);
  if (id === "quinzenal") por("semanal", 2);
  if (id === "mensal") por("mensal", 1);
  if (id === "tri") por("mensal", 3);
  if (id === "sem") por("mensal", 6);
  if (id === "anual") por("anual", 1);
  if (id === "personalizada" && r.tipo === "nunca") por("diaria", 1);
  return { ...pr, repeticao: r, dias };
}
/** Promoção antiga (sem a marca "agendada") abre ligada quando já tem dia, horário ou prazo próprios. */
export function comAgendada(pr: Promocao): Promocao {
  const dias = diasDe(pr);
  const rp = repeticaoDe(pr);
  const agendada =
    typeof pr.agendada === "boolean"
      ? pr.agendada
      : Boolean(
          pr.dataInicio ||
          pr.validaAte ||
          pr.horaInicio ||
          pr.horaFim ||
          !(rp.tipo === "diaria" || rp.tipo === "semanal") ||
          (Number(rp.intervalo) || 1) !== 1 ||
          !dias.every(Boolean),
        );
  return { ...pr, dias: [...dias], repeticao: rp, agendada };
}
const alternar = (lista: readonly number[], v: number) =>
  lista.includes(v) ? lista.filter((x) => x !== v) : [...lista, v].sort((a, b) => a - b);

function UmaPromocao(props: { pr: Promocao; i: number; mudar: (p: Promocao) => void; remover: () => void }) {
  const { pr, i } = props;
  const rp = repeticaoDe(pr);
  const dias = diasDe(pr);
  const [escolhido, setEscolhido] = useState<string | null>(null);
  // O atalho escolhido nesta visita (ex.: "Personalizada") vale enquanto ainda combinar com o que está salvo.
  const atalho =
    escolhido === "personalizada" && rp.tipo !== "nunca"
      ? "personalizada"
      : escolhido === "semanal" && rp.tipo === "semanal" && (Number(rp.intervalo) || 1) === 1
        ? "semanal"
        : atalhoDe(pr);
  // O que estava preenchido quando a pessoa desligou "Agendar" volta se religar na mesma visita.
  const [guardado, setGuardado] = useState<Partial<Promocao> | null>(null);
  const [valorTexto, setValorTexto] = useState(pr.valor != null ? moeda(pr.valor) : "");
  const muda = (x: Partial<Promocao>) => props.mudar({ ...pr, ...x });
  const notaAgenda = !pr.dataInicio
    ? "Informe a data de início para esta promoção aparecer na Agenda."
    : ProdutoRegras.compromissosDaPromocao(pr).length
      ? "Ao salvar o produto, esta promoção entra na Agenda (lista Promoções)."
      : "Esta promoção já terminou: não entra na Agenda.";
  const rotulo = (t: string) => `Promoção ${i + 1}: ${t}`;
  return (
    <div className="bloco promocao">
      <div className="promocao-topo">
        <strong>Promoção {i + 1}</strong>
        <button
          type="button"
          className="botao-icone botao-perigo"
          aria-label={`Remover promoção ${i + 1}`}
          onClick={props.remover}
        >
          <span aria-hidden="true">×</span>
        </button>
      </div>
      <div className="campo-linha">
        <Campo rotulo="Tipo">
          {(p) => (
            <select
              {...p}
              aria-label={rotulo("tipo")}
              value={pr.tipo ?? "valor"}
              onChange={(e) =>
                muda({
                  tipo: e.target.value,
                  valor: e.target.value === "valor" ? (pr.valor ?? null) : null,
                  descontoFracao: e.target.value === "desconto" ? (pr.descontoFracao ?? null) : null,
                })
              }
            >
              <option value="valor">Valor fixo</option>
              <option value="desconto">Desconto %</option>
            </select>
          )}
        </Campo>
        {(pr.tipo ?? "valor") === "valor" ? (
          <Campo rotulo="Valor promo">
            {(p) => (
              <input
                {...p}
                aria-label={rotulo("valor promocional")}
                inputMode="decimal"
                placeholder="R$ 0,00"
                value={valorTexto}
                onChange={(e) => {
                  setValorTexto(e.target.value);
                  muda({ valor: lerMoeda(e.target.value) });
                }}
              />
            )}
          </Campo>
        ) : (
          <Campo rotulo="Desconto %">
            {(p) => (
              <input
                {...p}
                aria-label={rotulo("desconto %")}
                inputMode="decimal"
                defaultValue={
                  pr.descontoFracao != null ? String(Math.round(pr.descontoFracao * 10000) / 100).replace(".", ",") : ""
                }
                onChange={(e) => {
                  const n = lerNumero(e.target.value);
                  muda({ descontoFracao: n == null ? null : n / 100 });
                }}
              />
            )}
          </Campo>
        )}
      </div>
      <Interruptor
        rotulo={rotulo("agendar promoção")}
        ligado={Boolean(pr.agendada)}
        aoMudar={(sim) => {
          if (sim) muda({ agendada: true, ...(guardado ?? { repeticao: { tipo: "semanal", intervalo: 1 } }) });
          else {
            setGuardado({
              dataInicio: pr.dataInicio ?? "",
              horaInicio: pr.horaInicio ?? "",
              horaFim: pr.horaFim ?? "",
              validaAte: pr.validaAte ?? "",
              dias: [...dias],
              repeticao: { ...rp },
            });
            muda({
              agendada: false,
              dataInicio: "",
              horaInicio: "",
              horaFim: "",
              validaAte: "",
              dias: [...TODOS],
              repeticao: { tipo: "diaria", intervalo: 1 },
            });
          }
        }}
      />
      <small className="campo-dica">
        Ligado: escolha quando a promoção vale. Com a data de início, ela entra na Agenda ao salvar o produto.
      </small>
      {pr.agendada ? (
        <div className="promocao-quando">
          <div className="campo-linha">
            <Campo rotulo="Data de início" dica="Vazio = já está valendo.">
              {(p) => (
                <input
                  {...p}
                  type="date"
                  aria-label={rotulo("data de início")}
                  value={pr.dataInicio ?? ""}
                  onChange={(e) => muda({ dataInicio: e.target.value })}
                />
              )}
            </Campo>
            <Campo rotulo="Início">
              {(p) => (
                <input
                  {...p}
                  type="time"
                  aria-label={rotulo("hora de início")}
                  value={pr.horaInicio ?? ""}
                  onChange={(e) => muda({ horaInicio: e.target.value })}
                />
              )}
            </Campo>
            <Campo rotulo="Término">
              {(p) => (
                <input
                  {...p}
                  type="time"
                  aria-label={rotulo("hora de término")}
                  value={pr.horaFim ?? ""}
                  onChange={(e) => muda({ horaFim: e.target.value })}
                />
              )}
            </Campo>
          </div>
          <div className="campo-linha">
            <Campo rotulo="Repetição">
              {(p) => (
                <select
                  {...p}
                  aria-label={rotulo("repetição")}
                  value={atalho}
                  onChange={(e) => {
                    setEscolhido(e.target.value);
                    props.mudar(aplicarAtalho(pr, e.target.value));
                  }}
                >
                  {REPETICOES.map(([v, t]) => (
                    <option key={v} value={v}>
                      {t}
                    </option>
                  ))}
                </select>
              )}
            </Campo>
            {atalho === "personalizada" ? (
              <>
                <Campo rotulo="Frequência">
                  {(p) => (
                    <select
                      {...p}
                      aria-label={rotulo("frequência")}
                      value={rp.tipo === "nunca" ? "diaria" : rp.tipo}
                      onChange={(e) => muda({ repeticao: { ...rp, tipo: e.target.value } })}
                    >
                      {FREQUENCIAS.map(([v, t]) => (
                        <option key={v} value={v}>
                          {t}
                        </option>
                      ))}
                    </select>
                  )}
                </Campo>
                <Campo rotulo="A cada">
                  {(p) => (
                    <input
                      {...p}
                      type="number"
                      min={1}
                      max={99}
                      aria-label={rotulo("a cada")}
                      value={rp.intervalo ?? 1}
                      onChange={(e) => {
                        const q = Math.trunc(Number(e.target.value));
                        muda({ repeticao: { ...rp, intervalo: q >= 1 ? Math.min(q, 99) : 1 } });
                      }}
                    />
                  )}
                </Campo>
              </>
            ) : null}
            <Campo rotulo="Terminar repetição" dica="Vazio = nunca termina.">
              {(p) => (
                <input
                  {...p}
                  type="date"
                  aria-label={rotulo("terminar repetição")}
                  value={pr.validaAte ?? ""}
                  onChange={(e) => muda({ validaAte: e.target.value })}
                />
              )}
            </Campo>
          </div>
          <p className="promocao-resumo" role="status">
            {ProdutoRegras.resumoRepeticaoPromocao(pr)}
          </p>
          {rp.tipo === "semanal" && ["semanal", "quinzenal", "personalizada"].includes(atalho) ? (
            <div className="campo" role="group" aria-label="Dias da semana">
              <span className="rotulo">Dias da semana</span>
              <div className="dias-lista">
                {DIAS_LISTA.map(([j, nome]) => (
                  <button
                    key={j}
                    type="button"
                    className="dia-linha"
                    aria-pressed={Boolean(dias[j])}
                    aria-label={rotulo(ProdutoRegras.DIAS_PROMO[j]![1])}
                    onClick={() => muda({ dias: dias.map((x, k) => (k === j ? !x : x)) })}
                  >
                    <span>{nome}</span>
                    <span aria-hidden="true">{dias[j] ? "✓" : ""}</span>
                  </button>
                ))}
              </div>
            </div>
          ) : null}
          {rp.tipo === "mensal" ? (
            <div className="campo" role="group" aria-label="Dias do mês">
              <span className="rotulo">Dias do mês</span>
              <div className="grade-escolha em-7">
                {Array.from({ length: 31 }, (_, k) => (
                  <button
                    key={k}
                    type="button"
                    className="grade-celula"
                    aria-pressed={(rp.diasMes ?? []).includes(k + 1)}
                    aria-label={rotulo("dia " + (k + 1))}
                    onClick={() => muda({ repeticao: { ...rp, diasMes: alternar(rp.diasMes ?? [], k + 1) } })}
                  >
                    {k + 1}
                  </button>
                ))}
              </div>
              <small className="campo-dica">Sem nenhum dia marcado, vale o dia da data de início.</small>
            </div>
          ) : null}
          {rp.tipo === "anual" ? (
            <div className="campo" role="group" aria-label="Meses">
              <span className="rotulo">Meses</span>
              <div className="grade-escolha em-4">
                {MESES.map((m, k) => (
                  <button
                    key={m}
                    type="button"
                    className="grade-celula"
                    aria-pressed={(rp.meses ?? []).includes(k + 1)}
                    aria-label={rotulo(m)}
                    onClick={() => muda({ repeticao: { ...rp, meses: alternar(rp.meses ?? [], k + 1) } })}
                  >
                    {m}
                  </button>
                ))}
              </div>
              <small className="campo-dica">
                Vale no dia do mês da data de início. Sem nenhum mês marcado, vale o mês da data de início.
              </small>
            </div>
          ) : null}
          <p className="campo-dica" role="status">
            {notaAgenda}
          </p>
        </div>
      ) : null}
    </div>
  );
}

export function Promocoes(props: { promocoes: Promocao[]; aoMudar: (p: Promocao[]) => void; precoVenda: number }) {
  const { promocoes } = props;
  const comPromo = ProdutoRegras.calcularPrecoVendaComPromocao({ precoVenda: props.precoVenda, promocoes });
  // Chave estável de cada cartão (a promoção não tem id): remover uma não troca o que está sendo digitado nas outras.
  const [chaves, setChaves] = useState(() => promocoes.map((_, i) => i));
  const [proxima, setProxima] = useState(promocoes.length);
  return (
    <div className="bloco">
      <h2 className="secao-titulo">Promoção</h2>
      <p className="texto-suave">Condições e período de oferta</p>
      {promocoes.length ? null : <p className="texto-suave">Sem promoção.</p>}
      {promocoes.map((pr, i) => (
        <UmaPromocao
          key={chaves[i] ?? "p" + i}
          pr={pr}
          i={i}
          mudar={(x) => props.aoMudar(promocoes.map((y, k) => (k === i ? x : y)))}
          remover={() => {
            setChaves(chaves.filter((_, k) => k !== i));
            props.aoMudar(promocoes.filter((_, k) => k !== i));
          }}
        />
      ))}
      <button
        type="button"
        className="botao"
        onClick={() => {
          setChaves([...chaves, proxima]);
          setProxima(proxima + 1);
          props.aoMudar([
            ...promocoes,
            {
              tipo: "valor",
              valor: null,
              descontoFracao: null,
              agendada: false,
              dataInicio: "",
              horaInicio: "",
              horaFim: "",
              dias: [...TODOS],
              validaAte: "",
              repeticao: { tipo: "diaria", intervalo: 1 },
            },
          ]);
        }}
      >
        + Adicionar promoção
      </button>
      {promocoes.length ? (
        <p className="texto-suave" role="status">
          Preço agora: {moeda(comPromo)}{" "}
          {comPromo < props.precoVenda ? "(com promoção)" : "(sem promoção valendo agora)"}
        </p>
      ) : null}
    </div>
  );
}
