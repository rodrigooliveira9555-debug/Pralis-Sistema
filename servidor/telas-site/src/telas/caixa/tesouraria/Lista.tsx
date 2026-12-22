import type { ReactNode } from "react";
import { moeda } from "@cicluz/shared/caixa/motor.ts";
import type { Transferencia } from "@cicluz/shared/caixa/tipos.ts";
import { Secao as SecaoDoGrupo } from "../../../componentes/JanelaDoSite.tsx";
import { Nota, Secao } from "../../vendas-pdv/VendasTela.tsx";
import { CampoTexto } from "../dinheiro.tsx";
import { dialogo } from "../moldura.tsx";
import { Corpo, Formulario, Grupo, Leituras, LinhaCampo, LinhaData, Situacao, Tabela, type Par } from "../pecas.tsx";
import { caixa } from "../ponte.ts";
import { conferir } from "./Conferir.tsx";

// Caixa — Tesouraria: o painel de transferências (filtros, lista de 10 por página, lacres e detalhe). Mais recente primeiro. A situação vem
// sempre com símbolo e palavra. Mesmo HTML e mesmos textos de dist/caixa/tesouraria-lista.js. Dados fictícios, em centavos, só em memória.

const POR_PAGINA = 10;
const vazio = () => ({ status: "", de: "", ate: "", pdv: "", por: "", origem: "", destino: "", lacre: "" });
type Chave = keyof ReturnType<typeof vazio>;
const filtro = vazio();
let mais = false;
let pagina = 1;
let selecionado: string | null = null;
export function reiniciarLista() {
  Object.assign(filtro, vazio());
  mais = false;
  pagina = 1;
  selecionado = null;
}

const hoje = () => new Date().toLocaleDateString("pt-BR");
const iso = (br: string) => br.split("/").reverse().join("-");
const TIPO: Record<string, string> = {
  malote: "Malote",
  sangria: "Sangria",
  retorno_final: "Retorno final",
  sem_lacre: "Recebimento sem lacre",
  comum: "Transferência",
};
const ESTADO_LACRE: Record<string, string> = {
  disponivel: "Disponível",
  reservado: "Reservado",
  usado: "Usado",
  usada_aguardando_conferencia: "Usada, aguardando conferência",
  conferida: "Conferida",
};
const TIPO_LACRE: Record<string, string> = { abertura: "Abertura", fechamento: "Fechamento", sangria: "Sangria" };
/** A situação como a Tesouraria lê: o malote tem rótulos próprios (Disponível, Usado). */
const SITUACAO: Record<string, [string, string]> = {
  pendente: ["● Pendente", "atencao"],
  recebida: ["✓ Recebido", "positivo"],
  cancelada: ["✕ Cancelada", "neutro"],
  divergente: ["▲ Divergente", "negativo"],
};
const DO_MALOTE: Record<string, [string, string]> = {
  ...SITUACAO,
  pendente: ["● Disponível", "info"],
  recebida: ["✓ Usado", "positivo"],
  cancelada: ["✕ Cancelado", "neutro"],
};
const SituacaoDa = ({ t }: { t: Transferencia }) => {
  const [texto, tom] = (t.tipo === "malote" ? DO_MALOTE : SITUACAO)[t.situacao]!;
  return <Situacao texto={texto} tom={tom} />;
};
const nomeConta = (id: string) => caixa().conta(id).nome;
const rota = (t: Transferencia) => nomeConta(t.origem) + " → " + nomeConta(t.destino);
const lacresDe = (t: Transferencia) => caixa().estado.lacres.filter((l) => l.transferenciaId === t.id);
const contem = (texto: string, parte: string) => texto.toLowerCase().includes(parte.trim().toLowerCase());

function filtradas() {
  const C = caixa();
  const f = filtro;
  return C.estado.transferencias
    .slice()
    .reverse()
    .filter((t) => {
      const dia = iso(t.data || hoje());
      return (
        (!f.status || t.situacao === f.status) &&
        (!f.de || dia >= f.de) &&
        (!f.ate || dia <= f.ate) &&
        (!f.pdv || C.conta(t.origem).pdv === f.pdv || C.conta(t.destino).pdv === f.pdv) &&
        (!f.por || contem(t.criadoPor, f.por)) &&
        (!f.origem || t.origem === f.origem) &&
        (!f.destino || t.destino === f.destino) &&
        (!f.lacre || [t.lacre, t.lacreFechamento, ...(t.bolsas || [])].some((n) => n && contem(n, f.lacre)))
      );
    });
}

function Filtros({ atualizar }: { atualizar: () => void }) {
  const mudar = (chave: Chave, v: string) => {
    if (filtro[chave] === v) return;
    filtro[chave] = v;
    mudou();
  };
  const mudou = () => {
    pagina = 1;
    selecionado = null;
    atualizar();
  };
  const seletor = (chave: Chave, rotulo: string, opcoes: [string, string][], semEscolha: string) => (
    <LinhaCampo rotulo={rotulo}>
      <select value={filtro[chave]} onChange={(e) => mudar(chave, e.currentTarget.value)}>
        <option value="">{semEscolha}</option>
        {opcoes.map(([v, t]) => (
          <option key={v} value={v}>
            {t}
          </option>
        ))}
      </select>
    </LinhaCampo>
  );
  // Data e texto nascem de novo quando o filtro muda (também pelo chip que o remove).
  const data = (chave: Chave, rotulo: string) => (
    <LinhaData key={chave + filtro[chave]} rotulo={rotulo} valor={filtro[chave]} aoMudar={(v) => mudar(chave, v)} />
  );
  const texto = (chave: Chave, rotulo: string) => (
    <LinhaCampo rotulo={rotulo}>
      <CampoTexto key={filtro[chave]} valor={filtro[chave]} aoConfirmar={(v) => mudar(chave, v)} />
    </LinhaCampo>
  );
  const contas = caixa().estado.contas.map((c): [string, string] => [c.id, c.nome]);
  const NOMES: Record<Chave, string> = {
    status: "Status",
    de: "De",
    ate: "Até",
    pdv: "PDV",
    por: "Lançado por",
    origem: "Origem",
    destino: "Destino",
    lacre: "Lacre",
  };
  const usados = (Object.keys(filtro) as Chave[]).filter((k) => filtro[k]);
  return (
    <Formulario>
      <Grupo
        titulo="Filtros"
        linhas={
          <>
            {seletor(
              "status",
              "Status",
              [
                ["pendente", "Pendente"],
                ["recebida", "Recebido"],
                ["cancelada", "Cancelada"],
                ["divergente", "Divergente"],
              ],
              "Todos os status",
            )}
            {data("de", "Data inicial")}
            {data("ate", "Data final")}
            {seletor(
              "pdv",
              "PDV",
              caixa()
                .pdvs()
                .map((p) => [p, p]),
              "Todos os PDVs",
            )}
          </>
        }
      />
      <div className="caixa-acoes">
        <button
          key={String(mais)}
          className="btn secondary"
          type="button"
          onClick={() => {
            mais = !mais;
            atualizar();
          }}
        >
          {mais ? "Menos filtros" : "Mais filtros"}
        </button>
      </div>
      {mais ? (
        <Grupo
          titulo="Mais filtros"
          linhas={
            <>
              {texto("por", "Lançado por")}
              {seletor("origem", "Conta de origem", contas, "Todas as contas")}
              {seletor("destino", "Conta de destino", contas, "Todas as contas")}
              {texto("lacre", "Lacre")}
            </>
          }
        />
      ) : null}
      {usados.length ? (
        <div className="compras-chips">
          {usados.map((k) => {
            const rotulo = NOMES[k] + ": " + (k === "origem" || k === "destino" ? nomeConta(filtro[k]) : filtro[k]);
            return (
              <button
                key={k}
                className="compras-chip ativo"
                type="button"
                aria-label={"Remover filtro " + rotulo}
                onClick={() => mudar(k, "")}
              >
                {rotulo + " ✕"}
              </button>
            );
          })}
          <button
            className="btn secondary"
            type="button"
            onClick={() => {
              Object.assign(filtro, vazio());
              mudou();
            }}
          >
            Limpar tudo
          </button>
        </div>
      ) : null}
      {filtro.de && filtro.ate && filtro.de > filtro.ate ? (
        <p className="caixa-pendencias">Data inicial não pode ser maior que a final.</p>
      ) : null}
    </Formulario>
  );
}

const Celula = ({ forte, detalhes, num }: { forte: string; detalhes: (string | null)[]; num?: boolean }) => (
  <span className={"caixa-celula" + (num ? " caixa-num" : "")}>
    <b>{forte}</b>
    {detalhes.map((d, i) => (d === null ? null : <small key={i}>{d}</small>))}
  </span>
);

export function Lista({ atualizar }: { atualizar: () => void }) {
  const todas = filtradas();
  const paginas = Math.max(1, Math.ceil(todas.length / POR_PAGINA));
  if (pagina > paginas) pagina = paginas;
  const ir = (n: number) => () => {
    pagina += n;
    atualizar();
  };
  const escolhida = selecionado ? caixa().transferencia(selecionado) : null;
  return (
    <>
      <Secao titulo="Transferências" contador={todas.length}>
        <Corpo>
          <Nota
            texto={
              "Acompanhe o dinheiro em trânsito entre cofre, caixas e banco. " +
              todas.length +
              (todas.length === 1 ? " registro encontrado." : " registros encontrados.")
            }
          />
          <Filtros atualizar={atualizar} />
        </Corpo>
        <Tabela
          colunas={[
            [
              "Lançamento",
              (t) => <Celula forte={(t.data || hoje()) + " " + t.criadoEm} detalhes={["por " + t.criadoPor]} />,
            ],
            ["Movimento / rota", (t) => <Celula forte={TIPO[t.tipo]!} detalhes={[rota(t)]} />],
            [
              "Valor total",
              (t) => (
                <Celula
                  num
                  forte={moeda(t.valor)}
                  detalhes={[
                    t.tipo === "malote" ? "Dinheiro " + moeda(t.especie) + " · Moedas " + moeda(t.moedas) : null,
                    t.valorRecebido != null ? "Contado " + moeda(t.valorRecebido) : null,
                  ]}
                />
              ),
              "caixa-num",
            ],
            [
              "Lacres",
              (t) => {
                const n = lacresDe(t).length || (t.lacre ? 1 : 0);
                return n ? (
                  <button key={n} className="btn secondary" type="button" onClick={() => mostrarLacres(t)}>
                    {"Lacres (" + n + ")"}
                  </button>
                ) : (
                  <small>Sem lacre</small>
                );
              },
            ],
            ["Situação", (t) => <SituacaoDa t={t} />],
            [
              "Ações",
              (t) => (
                <span className="caixa-acoes caixa-acoes-esq">
                  {t.situacao === "pendente" && ["sangria", "retorno_final", "comum"].includes(t.tipo) ? (
                    <button className="btn" type="button" onClick={() => conferir(t, atualizar)}>
                      Conferir
                    </button>
                  ) : null}
                </span>
              ),
            ],
          ]}
          linhas={todas.slice((pagina - 1) * POR_PAGINA, pagina * POR_PAGINA)}
          chave={(t) => t.id}
          aoClicar={(t) => {
            selecionado = selecionado === t.id ? null : t.id;
            atualizar();
          }}
          vazio={'Nenhuma transferência encontrada. Altere os filtros ou registre uma em "Nova transferência".'}
          selecionada={(t) => t.id === selecionado}
        />
        {todas.length > POR_PAGINA ? (
          <Corpo>
            <div className="caixa-acoes">
              <small>{"Página " + pagina + " de " + paginas}</small>
              <button className="btn secondary" type="button" disabled={pagina <= 1} onClick={ir(-1)}>
                Anterior
              </button>
              <button className="btn secondary" type="button" disabled={pagina >= paginas} onClick={ir(1)}>
                Próxima
              </button>
            </div>
          </Corpo>
        ) : null}
      </Secao>
      {escolhida ? <Detalhe t={escolhida} /> : null}
    </>
  );
}

/** O detalhe da transferência escolhida (só leitura). */
function Detalhe({ t }: { t: Transferencia }) {
  const C = caixa();
  const malote = t.tipo === "malote";
  const semUso = !malote
    ? ""
    : t.situacao === "pendente"
      ? "Ninguém abriu caixa com este malote ainda."
      : t.situacao === "cancelada"
        ? "Cancelado: não foi usado."
        : t.caixaRotulo
          ? ""
          : "Sem caixa vinculado.";
  const posto = [t.origem, t.destino].map((id) => C.conta(id)).find((c) => c.tipo === "caixa");
  const usou = malote ? t.caixaRotulo : posto && posto.pdv + " · " + posto.turno;
  const tituloQuem = malote ? "Quem usou o malote" : "Caixa de origem";
  const lacres = lacresDe(t);
  return (
    <Secao titulo={"Detalhe · " + TIPO[t.tipo] + " · " + rota(t)}>
      <Corpo>
        <Formulario>
          {semUso ? (
            <SecaoDoGrupo titulo={tituloQuem}>
              <Nota texto={semUso} />
            </SecaoDoGrupo>
          ) : (
            <Grupo
              titulo={tituloQuem}
              linhas={
                <Leituras
                  pares={[
                    ["PDV · Turno", usou || "—"],
                    ["Caixa", t.caixaId || "—"],
                  ]}
                />
              }
            />
          )}
          {lacres.length ? (
            <Grupo
              titulo="Lacres"
              linhas={
                <Leituras
                  pares={lacres.map((l): Par => [TIPO_LACRE[l.tipo] + " " + l.numero, ESTADO_LACRE[l.situacao] ?? ""])}
                />
              }
            />
          ) : (
            <SecaoDoGrupo titulo="Lacres">
              <Nota
                texto={
                  t.lacre
                    ? "Lacre " + t.lacre + " (" + (ESTADO_LACRE[C.lacre(t.lacre)?.situacao ?? ""] || "em uso") + ")"
                    : "Sem lacre registrado."
                }
              />
            </SecaoDoGrupo>
          )}
          <Grupo
            titulo="Conferência e observação"
            linhas={
              <Leituras
                pares={[
                  ["Criada em", (t.data || hoje()) + " " + t.criadoEm],
                  [
                    "Contado × declarado",
                    (t.valorRecebido == null ? "Contado — " : "Contado " + moeda(t.valorRecebido)) +
                      " · Declarado " +
                      moeda(t.valor),
                  ],
                ]}
              />
            }
          >
            {(t.recusas || []).map((r, i) => (
              <Nota
                key={i}
                texto={
                  "Conferência recusada por " +
                  r.por +
                  " às " +
                  r.em +
                  ": contado " +
                  moeda(r.contado) +
                  " · " +
                  r.motivo +
                  (r.encerrou ? " (divergência encerrada)" : " (continua pendente)")
                }
              />
            ))}
            <Nota texto={t.observacao || "Sem observação."} />
          </Grupo>
        </Formulario>
      </Corpo>
    </Secao>
  );
}

function mostrarLacres(t: Transferencia) {
  const lacres = lacresDe(t);
  const bolsas = lacres.filter((l) => l.tipo === "sangria");
  const quantas = (situacao: string) => bolsas.filter((l) => l.situacao === situacao).length;
  const unico = caixa().lacre(t.lacre);
  let corpo: ReactNode;
  if (t.tipo === "malote")
    corpo = (
      <>
        {(
          [
            ["abertura", "Não informado"],
            ["fechamento", "Não informado"],
            ["sangria", "Sem bolsas"],
          ] as const
        ).map(([tipo, nenhum]) => {
          const itens = lacres.filter((l) => l.tipo === tipo);
          return itens.length ? (
            <Grupo
              key={tipo}
              titulo={TIPO_LACRE[tipo]!}
              linhas={<Leituras pares={itens.map((l): Par => [l.numero, ESTADO_LACRE[l.situacao] ?? ""])} />}
            />
          ) : (
            <SecaoDoGrupo key={tipo} titulo={TIPO_LACRE[tipo]!}>
              <Nota texto={nenhum} />
            </SecaoDoGrupo>
          );
        })}
        {bolsas.length ? (
          <Nota
            texto={
              bolsas.length +
              (bolsas.length === 1 ? " bolsa" : " bolsas") +
              " · " +
              quantas("conferida") +
              " conferida · " +
              quantas("usada_aguardando_conferencia") +
              " aguardando · " +
              quantas("disponivel") +
              " disponível"
            }
          />
        ) : null}
      </>
    );
  else
    corpo = (
      <Grupo
        titulo="Lacre"
        linhas={<Leituras pares={[[t.lacre || "—", unico ? (ESTADO_LACRE[unico.situacao] ?? "") : ""]]} />}
      >
        <Nota
          texto={
            t.tipo === "sangria"
              ? "Bolsa de sangria consumida por este movimento."
              : "Lacre de fechamento: sai do caixa fechado com este número."
          }
        />
      </Grupo>
    );
  dialogo({
    titulo: "Lacres da transferência",
    subtitulo: TIPO[t.tipo] + " · " + rota(t),
    padrao: true,
    corpo: <Formulario>{corpo}</Formulario>,
  });
}
